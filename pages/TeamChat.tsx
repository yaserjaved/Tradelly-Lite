import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import { JobMessage, User } from '../types';
import { useAuth } from '../context/AuthContext';
import { Send, Paperclip, Reply, Trash2, Pin, Download, X, Settings } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const REACTION_EMOJIS = ['👍', '❤️', '😂'];

export const TeamChat: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<JobMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [replyTo, setReplyTo] = useState<JobMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<JobMessage | null>(null);
  const [contextMenu, setContextMenu] = useState<{ messageId: string; x: number; y: number } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isTeamOwner = user?.team_role === 'OWNER';
  const isTeamLeader = user?.team_role === 'LEADER';
  const canAccessSettings = isTeamOwner || isTeamLeader;

  useEffect(() => {
    if (user?.team_id) {
      loadMessages();
      const subscription = api.subscribeToTeamMessages(user.team_id, setMessages);
      return () => { api.unsubscribe(subscription); };
    }
  }, [user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const loadMessages = async () => {
    if (user?.team_id) {
      const msgs = await api.getTeamMessages(user.team_id);
      setMessages(msgs);
    }
  };

  const isEditable = (msg: JobMessage) => {
    if (msg.user_id !== user?.id) return false;
    return (Date.now() - new Date(msg.created_at).getTime()) < 30 * 60 * 1000;
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user?.team_id) return;

    if (editingMsg) {
      const updated = { ...editingMsg, text: newMessage, is_edited: true };
      await api.updateMessage(updated);
      setMessages(prev => prev.map(m => m.id === updated.id ? updated : m));
      setEditingMsg(null);
      setNewMessage('');
    } else {
      const tempMsg: JobMessage = {
        id: `temp-${Date.now()}`,
        job_id: null,
        team_id: user.team_id,
        user_id: user.id,
        text: newMessage.trim(),
        reply_to: replyTo?.id || null,
        created_at: new Date().toISOString(),
        is_pinned: false,
        is_edited: false
      };

      setMessages(prev => [...prev, tempMsg]);
      setNewMessage('');
      setReplyTo(null);

      await api.sendTeamMessage(user.team_id, user.id, newMessage.trim(), replyTo?.id || null);
    }
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    if (!user) return;
    await api.addReaction(messageId, emoji, user.id);
  };

  const handlePin = async (messageId: string, isPinned: boolean) => {
    await api.toggleMessagePin(messageId, !isPinned);
    setContextMenu(null);
  };

  const handleDelete = async (messageId: string) => {
    await api.deleteMessage(messageId);
    setContextMenu(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const pinnedMessages = messages.filter(m => m.is_pinned);
  const regularMessages = messages.filter(m => !m.is_pinned);

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-200px)] lg:h-[calc(100vh-120px)]">
      <div className="glass-card rounded-2xl flex-1 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Team Chat</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">General team discussion</p>
          </div>
          {canAccessSettings && (
            <button
              onClick={() => navigate('/team-settings')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              title="Team Settings"
            >
              <Settings size={20} className="text-gray-600 dark:text-gray-400" />
            </button>
          )}
        </div>

        {pinnedMessages.length > 0 && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border-b border-yellow-200 dark:border-yellow-800 p-3">
            <div className="flex items-center gap-2 text-sm text-yellow-900 dark:text-yellow-200">
              <Pin size={16} className="fill-current" />
              <span className="font-semibold">{pinnedMessages.length} Pinned message{pinnedMessages.length !== 1 ? 's' : ''}</span>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <AnimatePresence>
            {regularMessages.map(msg => {
              const isMe = msg.user_id === user?.id;
              const replyToMsg = msg.reply_to ? messages.find(m => m.id === msg.reply_to) : null;

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  <div className="max-w-[85%] sm:max-w-[70%] group relative">
                    <div
                      className={clsx(
                        'rounded-2xl px-3 sm:px-4 py-2',
                        isMe
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-200 dark:bg-slate-700 text-gray-900 dark:text-white'
                      )}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ messageId: msg.id, x: e.clientX, y: e.clientY });
                      }}
                    >
                      {replyToMsg && (
                        <div className={`text-xs mb-2 p-2 rounded ${isMe ? 'bg-blue-500' : 'bg-gray-300 dark:bg-slate-600'} border-l-2 border-white dark:border-gray-400`}>
                          <div className="font-semibold">Replying to</div>
                          <div className="truncate">{replyToMsg.text}</div>
                        </div>
                      )}

                      <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>

                      {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {Object.entries(msg.reactions).map(([emoji, userIds]) => (
                            <button
                              key={emoji}
                              onClick={() => handleReaction(msg.id, emoji)}
                              className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${
                                userIds.includes(user?.id || '') ? 'bg-blue-100 dark:bg-blue-800' : 'bg-white/20'
                              }`}
                            >
                              <span>{emoji}</span>
                              <span>{userIds.length}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-1">
                        <p className={`text-xs ${isMe ? 'text-blue-200' : 'text-gray-500 dark:text-gray-400'}`}>
                          {format(new Date(msg.created_at), 'HH:mm')}
                          {msg.is_edited && ' (edited)'}
                        </p>
                      </div>
                    </div>

                    <div className="hidden group-hover:flex absolute -top-3 right-0 bg-white dark:bg-slate-800 shadow-lg rounded-full p-1 gap-1">
                      {REACTION_EMOJIS.map(emoji => (
                        <button
                          key={emoji}
                          onClick={() => handleReaction(msg.id, emoji)}
                          className="hover:scale-125 transition-transform text-sm p-1"
                        >
                          {emoji}
                        </button>
                      ))}
                      <button
                        onClick={() => setReplyTo(msg)}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-slate-700 rounded"
                      >
                        <Reply size={14} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>

        {replyTo && (
          <div className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-t border-blue-200 dark:border-blue-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Reply size={16} className="text-blue-600 dark:text-blue-400" />
              <div className="text-sm">
                <div className="font-semibold text-blue-900 dark:text-blue-200">Replying to</div>
                <div className="text-blue-700 dark:text-blue-300 truncate max-w-xs">{replyTo.text}</div>
              </div>
            </div>
            <button onClick={() => setReplyTo(null)} className="p-1 hover:bg-blue-100 dark:hover:bg-blue-800 rounded">
              <X size={18} />
            </button>
          </div>
        )}

        {selectedFile && (
          <div className="px-4 py-2 bg-purple-50 dark:bg-purple-900/20 border-t border-purple-200 dark:border-purple-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Paperclip size={16} className="text-purple-600 dark:text-purple-400" />
              <span className="text-sm text-purple-900 dark:text-purple-200">{selectedFile.name}</span>
            </div>
            <button onClick={() => setSelectedFile(null)} className="p-1 hover:bg-purple-100 dark:hover:bg-purple-800 rounded">
              <X size={18} />
            </button>
          </div>
        )}

        <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-200 dark:border-white/10">
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Paperclip size={20} className="text-gray-600 dark:text-gray-400" />
            </button>
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2 bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <button
              type="submit"
              disabled={!newMessage.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-xl flex items-center gap-2 transition-colors"
            >
              <Send size={18} />
            </button>
          </div>
        </form>
      </div>

      {contextMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setContextMenu(null)} />
          <div
            className="fixed z-50 bg-white dark:bg-slate-800 shadow-xl rounded-lg py-2 min-w-[180px] border border-gray-200 dark:border-white/10"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <button
              onClick={() => {
                const msg = messages.find(m => m.id === contextMenu.messageId);
                if (msg) handlePin(msg.id, msg.is_pinned || false);
              }}
              className="w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
            >
              <Pin size={16} />
              <span>Pin message</span>
            </button>
            <button
              onClick={() => {
                const msg = messages.find(m => m.id === contextMenu.messageId);
                if (msg) setReplyTo(msg);
                setContextMenu(null);
              }}
              className="w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
            >
              <Reply size={16} />
              <span>Reply</span>
            </button>
            <button
              onClick={() => handleDelete(contextMenu.messageId)}
              className="w-full px-4 py-2 text-left hover:bg-red-100 dark:hover:bg-red-900/20 flex items-center gap-2 text-red-600"
            >
              <Trash2 size={16} />
              <span>Delete</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
