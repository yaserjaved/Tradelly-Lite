import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import { DirectMessage, User, JobMessage } from '../types';
import { useAuth } from '../context/AuthContext';
import { Send, ArrowLeft, Paperclip, MoreVertical, Pin, Edit3, Trash2, Reply, X, Download, Briefcase } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';

const REACTION_EMOJIS = ['👍', '❤️', '😂'];

type ChatType = 'user' | 'job';

interface SelectedChat {
  type: ChatType;
  user?: User;
  job?: any;
}

export const DirectMessages: React.FC = () => {
  const { user } = useAuth();
  const [teamMembers, setTeamMembers] = useState<User[]>([]);
  const [jobChats, setJobChats] = useState<any[]>([]);
  const [selectedChat, setSelectedChat] = useState<SelectedChat | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [editingMessage, setEditingMessage] = useState<any | null>(null);
  const [contextMenu, setContextMenu] = useState<{ messageId: string; x: number; y: number } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user?.team_id) return;
    loadTeamMembers();
    loadJobChats();
  }, [user?.team_id]);

  useEffect(() => {
    if (!user || !selectedChat) return;

    if (selectedChat.type === 'user' && selectedChat.user) {
      loadUserMessages();
      api.markDirectMessagesAsRead(user.id, selectedChat.user.id);

      const subscription = api.subscribeToDirectMessages(user.id, selectedChat.user.id, (newMessages) => {
        setMessages(newMessages);
        api.markDirectMessagesAsRead(user.id, selectedChat.user.id);
      });

      return () => {
        api.unsubscribe(subscription);
      };
    } else if (selectedChat.type === 'job' && selectedChat.job) {
      loadJobMessages();

      const subscription = api.subscribeToMessages(selectedChat.job.id, (newMessages) => {
        setMessages(newMessages);
      });

      return () => {
        api.unsubscribe(subscription);
      };
    }
  }, [user?.id, selectedChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadTeamMembers = async () => {
    if (!user?.team_id) return;
    const members = await api.getUsers(user.team_id);
    const otherMembers = members.filter(m => m.id !== user.id && m.status === 'ACTIVE');
    setTeamMembers(otherMembers);

    const counts: Record<string, number> = {};
    for (const member of otherMembers) {
      counts[member.id] = await api.getUnreadMessageCountByUser(user.id, member.id);
    }
    setUnreadCounts(counts);
  };

  const loadJobChats = async () => {
    if (!user) return;
    const chats = await api.getUserJobChats(user.id);
    setJobChats(chats);
  };

  const loadUserMessages = async () => {
    if (!user || !selectedChat?.user) return;
    const msgs = await api.getDirectMessages(user.id, selectedChat.user.id);
    setMessages(msgs.filter(m => !m.deleted_at));
  };

  const loadJobMessages = async () => {
    if (!selectedChat?.job) return;
    const msgs = await api.getMessages(selectedChat.job.id);
    setMessages(msgs);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.team_id || !selectedChat) return;
    if (!newMessage.trim() && !selectedFile) return;

    const content = newMessage.trim() || (selectedFile ? 'Sent an attachment' : '');
    setNewMessage('');

    let fileUrl = '';
    let fileName = '';

    if (selectedFile) {
      fileName = selectedFile.name;
      fileUrl = URL.createObjectURL(selectedFile);
      setSelectedFile(null);
    }

    if (selectedChat.type === 'user' && selectedChat.user) {
      const tempMessage: DirectMessage = {
        id: `temp-${Date.now()}`,
        team_id: user.team_id,
        sender_id: user.id,
        recipient_id: selectedChat.user.id,
        content,
        read: false,
        created_at: new Date().toISOString(),
        file_url: fileUrl || undefined,
        file_name: fileName || undefined,
        reply_to_id: replyingTo?.id
      };

      setMessages(prev => [...prev, tempMessage]);
      setReplyingTo(null);

      if (editingMessage) {
        await api.updateDirectMessage(editingMessage.id, { content, is_edited: true });
        setEditingMessage(null);
      } else {
        const sent = await api.sendDirectMessage(user.team_id, user.id, selectedChat.user.id, content, {
          file_url: fileUrl || undefined,
          file_name: fileName || undefined,
          reply_to_id: replyingTo?.id
        });
        if (sent) {
          setMessages(prev => prev.map(m => m.id === tempMessage.id ? sent : m));
        }
      }
    } else if (selectedChat.type === 'job' && selectedChat.job) {
      const sent = await api.addMessage({
        job_id: selectedChat.job.id,
        team_id: user.team_id,
        user_id: user.id,
        type: 'TEXT',
        text: content,
        file_url: fileUrl || undefined,
        file_name: fileName || undefined,
        reply_to_id: replyingTo?.id
      });
      setReplyingTo(null);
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
    await api.deleteDirectMessage(messageId);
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
    <div className="flex h-[calc(100vh-200px)] lg:h-[calc(100vh-120px)] gap-4">
      <div className={`${selectedChat ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 glass-card rounded-2xl overflow-hidden`}>
        <div className="p-4 border-b border-gray-200 dark:border-white/10">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Messages</h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          {jobChats.length > 0 && (
            <div className="border-b border-gray-200 dark:border-white/10">
              <div className="px-4 py-2 bg-gray-50 dark:bg-white/5">
                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Job Chats</div>
              </div>
              {jobChats.map(chat => (
                <button
                  key={chat.id}
                  onClick={() => setSelectedChat({ type: 'job', job: chat.job })}
                  className={`w-full p-4 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors border-b border-gray-200/50 dark:border-white/5 ${
                    selectedChat?.type === 'job' && selectedChat?.job?.id === chat.job.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-teal-600 text-white flex items-center justify-center">
                    <Briefcase size={20} />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <div className="font-semibold text-gray-900 dark:text-white truncate">{chat.job.title}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <span className={`w-2 h-2 rounded-full ${
                        chat.access_type === 'ASSIGNED' ? 'bg-green-500' :
                        chat.access_type === 'CREATOR' ? 'bg-blue-500' : 'bg-purple-500'
                      }`} />
                      {chat.access_type === 'ASSIGNED' ? 'Assigned' : chat.access_type === 'CREATOR' ? 'Creator' : 'Shared'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="px-4 py-2 bg-gray-50 dark:bg-white/5">
            <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Direct Messages</div>
          </div>
          {teamMembers.map(member => (
            <button
              key={member.id}
              onClick={() => setSelectedChat({ type: 'user', user: member })}
              className={`w-full p-4 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors border-b border-gray-200/50 dark:border-white/5 ${
                selectedChat?.type === 'user' && selectedChat?.user?.id === member.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-white flex items-center justify-center text-sm font-bold">
                {member.name?.charAt(0) || member.email.charAt(0)}
              </div>
              <div className="flex-1 text-left">
                <div className="font-semibold text-gray-900 dark:text-white">{member.name || member.email}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{member.team_role}</div>
              </div>
              {unreadCounts[member.id] > 0 && (
                <div className="w-6 h-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold">
                  {unreadCounts[member.id]}
                </div>
              )}
            </button>
          ))}
          {teamMembers.length === 0 && jobChats.length === 0 && (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              No conversations available
            </div>
          )}
        </div>
      </div>

      {selectedChat ? (
        <div className="flex-1 flex flex-col glass-card rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-gray-200 dark:border-white/10 flex items-center gap-3">
            <button
              onClick={() => setSelectedChat(null)}
              className="md:hidden p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg"
            >
              <ArrowLeft size={20} className="text-gray-600 dark:text-gray-400" />
            </button>
            {selectedChat.type === 'user' && selectedChat.user && (
              <>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-white flex items-center justify-center text-sm font-bold">
                  {selectedChat.user.name?.charAt(0) || selectedChat.user.email.charAt(0)}
                </div>
                <div>
                  <div className="font-bold text-gray-900 dark:text-white">{selectedChat.user.name || selectedChat.user.email}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{selectedChat.user.team_role}</div>
                </div>
              </>
            )}
            {selectedChat.type === 'job' && selectedChat.job && (
              <>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-teal-600 text-white flex items-center justify-center">
                  <Briefcase size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-gray-900 dark:text-white truncate">{selectedChat.job.title}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Job Chat</div>
                </div>
              </>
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
                const isMe = selectedChat?.type === 'user' ? msg.sender_id === user?.id : msg.user_id === user?.id;
                const content = selectedChat?.type === 'user' ? msg.content : msg.text;
                const replyToMsg = msg.reply_to_id ? messages.find(m => m.id === msg.reply_to_id) : null;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[70%] group relative`}>
                      <div
                        className={`${isMe ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-slate-700 text-gray-900 dark:text-white'} rounded-2xl px-4 py-2`}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setContextMenu({ messageId: msg.id, x: e.clientX, y: e.clientY });
                        }}
                      >
                        {replyToMsg && (
                          <div className={`text-xs mb-2 p-2 rounded ${isMe ? 'bg-blue-500' : 'bg-gray-300 dark:bg-slate-600'} border-l-2 border-white dark:border-gray-400`}>
                            <div className="font-semibold">Replying to</div>
                            <div className="truncate">{selectedChat?.type === 'user' ? replyToMsg.content : replyToMsg.text}</div>
                          </div>
                        )}

                        {msg.file_url && (
                          <div className="mb-2 p-2 bg-black/10 rounded-lg flex items-center gap-2">
                            <Paperclip size={16} />
                            <span className="text-sm truncate flex-1">{msg.file_name}</span>
                            <a href={msg.file_url} download className="hover:opacity-70">
                              <Download size={16} />
                            </a>
                          </div>
                        )}

                        <p className="text-sm whitespace-pre-wrap break-words">{content}</p>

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
                          onClick={() => setReplyingTo(msg)}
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

          {replyingTo && (
            <div className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-t border-blue-200 dark:border-blue-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Reply size={16} className="text-blue-600 dark:text-blue-400" />
                <div className="text-sm">
                  <div className="font-semibold text-blue-900 dark:text-blue-200">Replying to</div>
                  <div className="text-blue-700 dark:text-blue-300 truncate max-w-xs">{replyingTo.content}</div>
                </div>
              </div>
              <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-blue-100 dark:hover:bg-blue-800 rounded">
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

          <form onSubmit={handleSend} className="p-4 border-t border-gray-200 dark:border-white/10">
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
                disabled={!newMessage.trim() && !selectedFile}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-xl flex items-center gap-2 transition-colors"
              >
                <Send size={18} />
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="hidden md:flex flex-1 items-center justify-center glass-card rounded-2xl">
          <div className="text-center text-gray-500 dark:text-gray-400">
            <p className="text-lg font-semibold mb-2">Select a conversation</p>
            <p className="text-sm">Choose a job chat or team member to begin messaging</p>
          </div>
        </div>
      )}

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
                if (msg) setReplyingTo(msg);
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
