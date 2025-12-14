import { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from '@google/genai';
import { mockApi } from '../services/mockDb';
import { JobPriority, User } from '../types';

// Audio Utils
const createBlob = (data: Float32Array): { data: string; mimeType: string } => {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return {
    data: btoa(binary),
    mimeType: 'audio/pcm;rate=16000',
  };
};

const decodeAudioData = async (
  base64: string,
  ctx: AudioContext,
  sampleRate: number
): Promise<AudioBuffer> => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const dataInt16 = new Int16Array(bytes.buffer);
  const frameCount = dataInt16.length;
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
};

// Tool Definitions
const createJobTool: FunctionDeclaration = {
  name: 'createJob',
  description: 'Create a new job ticket in the system.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'The short title of the job' },
      description: { type: Type.STRING, description: 'Detailed description of the issue' },
      priority: { type: Type.STRING, description: 'Priority level: LOW, MED, or HIGH' },
    },
    required: ['title', 'description'],
  },
};

const listJobsTool: FunctionDeclaration = {
  name: 'listJobs',
  description: 'List the current jobs that are in TODO or IN_PROGRESS status.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

export const useLiveAssistant = (user: User | null) => {
  const [connected, setConnected] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [volume, setVolume] = useState(0);

  // Refs for cleanup
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);

  const connect = useCallback(async () => {
    if (!user) return;
    
    // 1. API Key Check
    const hasKey = await window.aistudio.hasSelectedApiKey();
    if (!hasKey) {
      await window.aistudio.openSelectKey();
    }

    // 2. Init Audio Contexts
    const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    audioContextRef.current = outputCtx;
    inputContextRef.current = inputCtx;
    nextStartTimeRef.current = 0;

    // 3. Init GenAI Client
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // 4. Start Session
    try {
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: {
              parts: [{
                  text: `You are 'Tradelly AI', a helpful assistant for a trade team platform. You are talking to ${user.name} (${user.role}). Keep responses concise and professional. You can create jobs and list jobs.`
              }]
          },
          tools: [{ functionDeclarations: [createJobTool, listJobsTool] }],
        },
        callbacks: {
          onopen: async () => {
            console.log('Gemini Live Connected');
            setConnected(true);
            
            // Start Mic Stream
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;
            
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Simple volume meter logic
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
              const rms = Math.sqrt(sum / inputData.length);
              setVolume(Math.min(rms * 5, 1)); // Scale for UI

              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            // Handle Audio Output
            const audioData = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData) {
              setIsTalking(true);
              const buffer = await decodeAudioData(audioData, outputCtx, 24000);
              
              const source = outputCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outputCtx.destination);
              
              // Schedule
              const now = outputCtx.currentTime;
              const start = Math.max(nextStartTimeRef.current, now);
              source.start(start);
              nextStartTimeRef.current = start + buffer.duration;
              
              sourcesRef.current.add(source);
              source.onended = () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setIsTalking(false);
              };
            }

            // Handle Interruptions
            if (msg.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsTalking(false);
            }

            // Handle Tool Calls
            if (msg.toolCall) {
                const session = await sessionPromise;
                for (const fc of msg.toolCall.functionCalls) {
                    let result: any = { error: 'Unknown tool' };
                    
                    if (fc.name === 'createJob') {
                        if (!user.team_id) {
                           result = { error: 'User not in a team' };
                        } else {
                            const { title, description, priority } = fc.args as any;
                            // Mock creating a job
                            const customers = await mockApi.getCustomers(user.team_id);
                            const defaultCustomer = customers[0]?.id || 'c1'; // Fallback
                            
                            await mockApi.createJob({
                                id: Math.random().toString(36).substr(2,9),
                                team_id: user.team_id,
                                title,
                                description,
                                priority: (priority || 'MED') as JobPriority,
                                status: 'TODO',
                                customer_id: defaultCustomer,
                                created_by_user_id: user.id,
                                assigned_user_id: null,
                                tags: ['AI-Created'],
                                created_at: new Date().toISOString(),
                                updated_at: new Date().toISOString(),
                                archived: false
                            });
                            result = { success: true, message: `Job "${title}" created.` };
                        }
                    } else if (fc.name === 'listJobs') {
                        if (!user.team_id) {
                           result = { error: 'User not in a team' };
                        } else {
                            const jobs = await mockApi.getJobs(user.team_id);
                            const active = jobs.filter(j => j.status !== 'DONE').map(j => `${j.title} (${j.status})`).join(', ');
                            result = { jobs: active || 'No active jobs.' };
                        }
                    }

                    // Send Response
                    session.sendToolResponse({
                        functionResponses: [{
                            id: fc.id,
                            name: fc.name,
                            response: { result }
                        }]
                    });
                }
            }
          },
          onclose: () => {
            console.log('Gemini Live Closed');
            setConnected(false);
            setIsTalking(false);
          },
          onerror: (err) => {
            console.error('Gemini Live Error', err);
            setConnected(false);
            // Re-prompt auth on specific error if needed
            if (err.message?.includes('403') || err.message?.includes('not found')) {
               window.aistudio.openSelectKey();
            }
          }
        }
      });
      sessionPromiseRef.current = sessionPromise;

    } catch (e) {
      console.error(e);
      setConnected(false);
    }
  }, [user]);

  const disconnect = useCallback(() => {
    if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(s => s.close());
    }
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
    }
    if (audioContextRef.current) audioContextRef.current.close();
    if (inputContextRef.current) inputContextRef.current.close();
    
    setConnected(false);
    setIsTalking(false);
  }, []);

  return { connect, disconnect, connected, isTalking, volume };
};