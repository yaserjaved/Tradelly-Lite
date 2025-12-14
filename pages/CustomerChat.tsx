import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { Job, JobMessage } from '../types';
import { Send, Lock, Paperclip, Reply, Image } from 'lucide-react';
import clsx from 'clsx';
import { format } from 'date-fns';

export const CustomerChat: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [pin, setPin] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [messages, setMessages] = useState<JobMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [error, setError] = useState('');
  const [replyTo, setReplyTo] = useState<JobMessage | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAuthenticated && job) {
       const subscription = api.subscribeToMessages(job.id, setMessages);
       return () => { api.unsubscribe(subscription); };
    }
  }, [isAuthenticated, job]);

  useEffect(() => { if (isAuthenticated) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length, isAuthenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (token && pin.length === 4) {
      try {
          const foundJob = await api.getJobByToken(token, pin);
          if (foundJob) {
            setJob(foundJob);
            setMessages(await api.getMessages(foundJob.id));
            setIsAuthenticated(true);
          } else {
            setError('Invalid PIN. Please try again.');
          }
      } catch (err) {
          setError('Connection error. Try again.');
      }
    } else {
        setError('Please enter a 4-digit PIN.');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !job) return;
    const msg = await api.addMessage({
      job_id: job.id,
      team_id: job.team_id,
      user_id: null,
      guest_name: 'Customer',
      type: 'TEXT',
      text: newMessage,
      reply_to_id: replyTo?.id
    });
    if (msg) setMessages(prev => [...prev, msg]);
    setNewMessage('');
    setReplyTo(null);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && job) {
          const reader = new FileReader();
          reader.onloadend = async () => {
              const base64String = reader.result as string;
              const msg = await api.addMessage({
                  job_id: job.id,
                  team_id: job.team_id,
                  user_id: null,
                  guest_name: 'Customer',
                  type: 'PHOTO',
                  file_url: base64String,
                  text: file.name
              });
              if (msg) setMessages(prev => [...prev, msg]);
          };
          reader.readAsDataURL(file);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-100 dark:bg-slate-900 flex items-center justify-center p-4">
        <div className="glass-card w-full max-w-sm rounded-3xl p-8 text-center shadow-xl bg-white dark:bg-slate-800 border border-white/20">
           <div className="w-16 h-16 bg-blue-500 rounded-2xl mx-auto mb-4 flex items-center justify-center text-white shadow-lg shadow-blue-500/30"><Lock /></div>
           <h2 className="text-xl font-bold mb-2 text-gray-900 dark:text-white">Secure Access</h2>
           <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">Enter the 4-digit PIN to view this job.</p>
           <form onSubmit={handleLogin} className="space-y-4">
             <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={pin}
                onChange={e => setPin(e.target.value)}
                className="w-full text-center text-3xl font-mono tracking-[1em] py-3 rounded-xl border-none ring-1 ring-gray-200 dark:ring-slate-700 focus:ring-2 ring-blue-500 outline-none bg-gray-50 dark:bg-slate-900 text-gray-900 dark:text-white transition-all"
                placeholder="****"
                autoFocus
             />
             {error && <p className="text-red-500 text-xs bg-red-50 dark:bg-red-900/20 py-2 rounded-lg">{error}</p>}
             <button className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20">View Job Thread</button>
           </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] bg-gray-100 dark:bg-slate-900 flex flex-col max-w-md mx-auto shadow-2xl overflow-hidden relative border-x border-gray-200 dark:border-white/10">
      <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-md border-b border-gray-200 dark:border-white/10 p-4 sticky top-0 z-10 text-center shadow-sm">
         <h2 className="font-bold text-gray-900 dark:text-white line-clamp-1">{job?.title}</h2>
         <p className="text-xs text-green-500 font-medium flex items-center justify-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> Support Online</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#e5e5ea] dark:bg-[#0B1120]">
        {messages.map((msg) => {
          const isMe = !msg.user_id;
          const parent = messages.find(m => m.id === msg.reply_to_id);

          return (
             <div key={msg.id} className={clsx("flex flex-col animate-in slide-in-from-bottom-1", isMe ? "items-end" : "items-start")}>
                <div className={clsx("max-w-[85%] rounded-2xl px-4 py-2 text-[15px] leading-snug shadow-sm relative group break-words", isMe ? "bg-[#007aff] text-white rounded-br-none" : "bg-white dark:bg-slate-800 text-black dark:text-white rounded-bl-none")}>
                   <button onClick={() => setReplyTo(msg)} className="absolute -top-6 bg-gray-200 dark:bg-slate-700 text-gray-600 dark:text-gray-300 p-1 rounded-full hidden group-hover:block"><Reply size={12}/></button>

                   {parent && (
                      <div className="text-[10px] mb-1 opacity-70 border-l-2 border-white/50 pl-2 py-0.5 truncate bg-black/5 dark:bg-white/5 rounded-sm">
                          Reply to: {parent.text?.substring(0, 20)}...
                      </div>
                   )}
                   {msg.type === 'PHOTO' && msg.file_url && (
                      <div className="mb-2">
                          <img src={msg.file_url} className="rounded-lg max-h-48 object-cover border border-white/20" alt="" />
                      </div>
                   )}
                   <p className="whitespace-pre-wrap">{msg.text}</p>
                   <p className={clsx("text-[9px] mt-1 opacity-70 text-right font-mono", isMe ? "text-blue-100" : "text-gray-400")}>{format(new Date(msg.created_at), 'h:mm a')}</p>
                </div>
             </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="absolute bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-800/90 backdrop-blur-md p-3 pb-6 safe-area-pb border-t border-gray-200 dark:border-white/10">
         {replyTo && (
             <div className="flex items-center justify-between bg-gray-100 dark:bg-slate-700 p-2 rounded-lg mb-2 text-xs text-gray-500 dark:text-gray-300">
                 <span>Replying to: {replyTo.text?.substring(0,20)}...</span>
                 <button onClick={() => setReplyTo(null)}>x</button>
             </div>
         )}
         <form onSubmit={handleSendMessage} className="flex gap-2 items-end">
           <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileSelect} />
           <button type="button" onClick={() => fileInputRef.current?.click()} className="p-3 text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-slate-900 rounded-full hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"><Image size={20}/></button>
           <input value={newMessage} onChange={e => setNewMessage(e.target.value)} className="flex-1 bg-gray-100 dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-2xl px-4 py-3 text-base focus:border-blue-500 outline-none focus:ring-2 focus:ring-blue-500/20 dark:text-white" placeholder="Message..." />
           <button type="submit" disabled={!newMessage.trim()} className="bg-[#007aff] text-white p-3 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-50"><Send size={20} /></button>
         </form>
      </div>
    </div>
  );
};
