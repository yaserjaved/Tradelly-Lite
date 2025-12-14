import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Job, JobMessage, TimeEntry, Customer, JobStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { 
  ArrowLeft, Clock, Send, MapPin, Share2, Copy, Check, Paperclip, Reply, Pencil, Trash2, Pin, Info
} from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';

export const JobDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [job, setJob] = useState<Job | null>(null);
  const [messages, setMessages] = useState<JobMessage[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Chat State
  const [newMessage, setNewMessage] = useState('');
  const [replyTo, setReplyTo] = useState<JobMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<JobMessage | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Share Modal
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareData, setShareData] = useState<{token: string, pin: string} | null>(null);
  const [copied, setCopied] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
      if (!id) return;

      loadJobData(id);
      const msgSub = api.subscribeToMessages(id, setMessages);

      return () => {
        api.unsubscribe(msgSub);
      };
  }, [id]);

  useEffect(() => {
    if (!job?.team_id) return;

    const timeSub = api.subscribeToTimeEntries(job.team_id, (entries) => {
      setTimeEntries(entries.filter(e => e.job_id === id));
    });

    return () => {
      api.unsubscribe(timeSub);
    };
  }, [job?.team_id, id]);

  useEffect(() => { 
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); 
  }, [messages.length]);

  const loadJobData = async (jobId: string) => {
    const j = await api.getJob(jobId);
    if (!j) return navigate('/');
    setJob(j);
    if (j.share_token && j.share_pin) setShareData({ token: j.share_token, pin: j.share_pin });

    const [msgs, entries, customers] = await Promise.all([
      api.getMessages(jobId),
      api.getTimeEntries(j.team_id, jobId),
      api.getCustomers(j.team_id)
    ]);
    setMessages(msgs);
    setTimeEntries(entries);
    setCustomer(customers.find(c => c.id === j.customer_id) || null);
    setLoading(false);
  };

  const isEditable = (msg: JobMessage) => {
      if (msg.user_id !== user?.id) return false;
      const created = new Date(msg.created_at).getTime();
      const now = Date.now();
      return (now - created) < 30 * 60 * 1000; // 30 minutes
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !job) return;

    if (editingMsg) {
        const updated = { ...editingMsg, text: newMessage, is_edited: true };
        await api.updateMessage(updated);
        setMessages(prev => prev.map(m => m.id === updated.id ? updated : m));
        setEditingMsg(null);
    } else {
        const msg = await api.addMessage({
          job_id: job.id,
          team_id: job.team_id,
          user_id: user.id,
          type: 'TEXT',
          text: newMessage,
          reply_to_id: replyTo?.id
        });
        if (msg) setMessages(prev => [...prev, msg]);
    }
    setNewMessage('');
    setReplyTo(null);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && user && job) {
          const reader = new FileReader();
          reader.onloadend = async () => {
              const base64String = reader.result as string;
              const msg = await api.addMessage({
                  job_id: job.id,
                  team_id: job.team_id,
                  user_id: user.id,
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

  const handleDeleteMessage = async (msgId: string) => {
      if(window.confirm("Delete this message?")) {
          await api.deleteMessage(msgId);
          setMessages(prev => prev.filter(m => m.id !== msgId));
      }
  };

  const handlePinMessage = async (msg: JobMessage) => {
      const updated = { ...msg, is_pinned: !msg.is_pinned };
      await api.updateMessage(updated);
      setMessages(prev => prev.map(m => m.id === msg.id ? updated : m));
  };

  const handleStatusChange = async (newStatus: JobStatus) => {
    if (!job) return;
    await api.updateJobStatus(job.id, newStatus);
    setJob({ ...job, status: newStatus });
  };
  const handleGenerateShareLink = async () => { if (job) setShareData(await api.generateShareLink(job.id) || null); };
  const handleCopyLink = () => { if (shareData) { navigator.clipboard.writeText(`${window.location.origin}/#/chat/${shareData.token}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }};


  if (loading || !job) return null;

  const sortedMessages = [...messages].sort((a,b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const pinnedMsgs = messages.filter(m => m.is_pinned);

  return (
    <div className="flex flex-col h-[calc(100dvh-180px)] lg:h-[calc(100dvh-40px)] gap-4">
      {/* Header */}
      <div className="glass rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between shrink-0 gap-3 border border-white/20 dark:border-white/10">
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto min-w-0">
          <button onClick={() => navigate('/')} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-white/10 lg:hidden text-gray-700 dark:text-gray-200 shrink-0 min-h-[44px] min-w-[44px]"><ArrowLeft size={20} /></button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">{job.title}</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{customer?.name}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
           <button onClick={() => setShowShareModal(true)} className="p-2.5 text-blue-600 bg-blue-50 dark:bg-blue-900/30 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors min-h-[44px] min-w-[44px]"><Share2 size={20} /></button>
           <div className="relative flex-1 sm:flex-none">
             <select value={job.status} onChange={(e) => handleStatusChange(e.target.value as JobStatus)} className="w-full sm:w-auto text-xs sm:text-sm font-bold px-3 py-2.5 rounded-xl cursor-pointer outline-none bg-gray-100 dark:bg-slate-800 dark:text-white border-none focus:ring-2 focus:ring-blue-500 appearance-none pr-8 min-h-[44px]">
               <option value="TODO">To Do</option>
               <option value="IN_PROGRESS">In Progress</option>
               <option value="DONE">Done</option>
             </select>
             <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500"><div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[4px] border-t-gray-500"></div></div>
           </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 overflow-hidden min-h-0">
        {/* Chat Thread */}
        <div className="flex-1 glass rounded-2xl flex flex-col overflow-hidden relative border border-white/20 dark:border-white/10">
           {pinnedMsgs.length > 0 && (
               <div className="bg-yellow-50/90 dark:bg-yellow-900/40 backdrop-blur-sm p-2 text-xs flex flex-col border-b border-yellow-200 dark:border-white/10 z-10 sticky top-0 max-h-24 overflow-y-auto">
                   {pinnedMsgs.map(pm => (
                       <div key={pm.id} className="flex items-center justify-between p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded cursor-pointer" onClick={() => document.getElementById(pm.id)?.scrollIntoView({behavior:'smooth'})}>
                           <div className="flex items-center gap-2 text-gray-800 dark:text-gray-200 truncate">
                               <Pin size={10} className="fill-current text-yellow-600" />
                               <span className="truncate font-medium">{pm.text}</span>
                           </div>
                           <button onClick={(e) => { e.stopPropagation(); handlePinMessage(pm); }} className="text-gray-400 hover:text-red-500"><Trash2 size={12} /></button>
                       </div>
                   ))}
               </div>
           )}

           <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
           
           <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {sortedMessages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-60">
                      <Info size={48} className="mb-2" />
                      <p>No messages yet. Start the conversation!</p>
                  </div>
              )}
              {sortedMessages.map((msg) => {
                const isMe = msg.user_id === user?.id;
                const isSystem = msg.type === 'NOTE';
                const parent = messages.find(m => m.id === msg.reply_to_id);
                const editable = isEditable(msg);

                return (
                  <div id={msg.id} key={msg.id} className={clsx("flex w-full group relative animate-in slide-in-from-bottom-2 fade-in", isMe ? "justify-end" : "justify-start")}>
                    {/* Desktop Hover Actions */}
                    <div className={clsx("hidden group-hover:flex items-center gap-1 absolute top-0 -mt-6 bg-white dark:bg-slate-800 shadow-md rounded-lg p-1 z-20 border border-gray-100 dark:border-white/10", isMe ? "right-0" : "left-0")}>
                        <button onClick={() => setReplyTo(msg)} title="Reply" className="p-1 hover:text-blue-500 text-gray-500"><Reply size={14}/></button>
                        {isMe && editable && <button onClick={() => { setEditingMsg(msg); setNewMessage(msg.text || ''); setReplyTo(parent || null); }} title="Edit (30m limit)" className="p-1 hover:text-green-500 text-gray-500"><Pencil size={14}/></button>}
                        <button onClick={() => handlePinMessage(msg)} title={msg.is_pinned ? "Unpin" : "Pin"} className={clsx("p-1 text-gray-500", msg.is_pinned ? "text-yellow-500 fill-yellow-500" : "hover:text-yellow-500")}><Pin size={14} fill={msg.is_pinned ? "currentColor" : "none"} /></button>
                        {isMe && <button onClick={() => handleDeleteMessage(msg.id)} title="Delete" className="p-1 hover:text-red-500 text-gray-500"><Trash2 size={14}/></button>}
                    </div>

                    <div className={clsx(
                      "max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2 text-sm relative shadow-sm break-words",
                      isSystem ? "bg-yellow-50 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200 text-center w-full mx-12 text-xs" :
                      isMe ? "bg-blue-600 text-white rounded-tr-none" : "bg-white dark:bg-slate-700 text-gray-800 dark:text-gray-100 rounded-tl-none border border-transparent dark:border-white/5"
                    )}>
                       {parent && (
                           <div className="text-[10px] mb-1 opacity-70 border-l-2 border-white/50 pl-2 py-0.5 truncate bg-black/5 dark:bg-white/5 rounded-sm">
                               Reply to: {parent.text?.substring(0, 30)}...
                           </div>
                       )}

                       {msg.type === 'PHOTO' && msg.file_url && (
                           <div className="mb-2">
                               <img src={msg.file_url} alt="Attachment" className="rounded-lg max-h-48 object-cover border border-black/10 dark:border-white/10" />
                           </div>
                       )}
                       
                       {!isSystem && <p className="whitespace-pre-wrap">{msg.text} {msg.is_edited && <span className="text-[9px] opacity-60 italic">(edited)</span>}</p>}
                       {isSystem && msg.text}
                       
                       {!isSystem && <div className={clsx("text-[9px] mt-1 text-right opacity-70 flex items-center justify-end gap-1 font-mono tracking-tighter", isMe ? "text-blue-100" : "text-gray-400 dark:text-gray-300")}>
                         {msg.is_pinned && <Pin size={8} fill="currentColor" />}
                         {format(new Date(msg.created_at), 'h:mm a')}
                       </div>}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
           </div>

           <div className="p-3 sm:p-4 glass border-t border-white/20 dark:border-white/10">
             {replyTo && (
                 <div className="flex items-center justify-between bg-gray-100 dark:bg-slate-800 p-2 rounded-lg mb-2 text-xs text-gray-500 dark:text-gray-300 animate-in slide-in-from-bottom-2">
                     <span className="truncate">Replying to: <b>{replyTo.text?.substring(0,30)}...</b></span>
                     <button onClick={() => setReplyTo(null)} className="hover:text-red-500 shrink-0 ml-2 min-h-[32px] min-w-[32px]">✕</button>
                 </div>
             )}
             {editingMsg && (
                 <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 p-2 rounded-lg mb-2 text-xs text-blue-600 dark:text-blue-400 animate-in slide-in-from-bottom-2">
                     <span className="truncate">Editing Message (Time remaining: {30 - Math.floor((Date.now() - new Date(editingMsg.created_at).getTime())/60000)}m)</span>
                     <button onClick={() => { setEditingMsg(null); setNewMessage(''); }} className="hover:text-red-500 shrink-0 ml-2 min-h-[32px] min-w-[32px]">✕</button>
                 </div>
             )}

             <form onSubmit={handleSendMessage} className="flex gap-2 relative z-10 items-end">
               <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileSelect} />
               <button type="button" onClick={() => fileInputRef.current?.click()} className="p-3 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors shrink-0 min-h-[44px] min-w-[44px]"><Paperclip size={20}/></button>
               <input
                 value={newMessage}
                 onChange={e => setNewMessage(e.target.value)}
                 className="flex-1 bg-gray-100 dark:bg-slate-900/50 border-none rounded-2xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none dark:text-white placeholder-gray-400 text-base min-h-[44px]"
                 placeholder="Type a message..."
               />
               <button type="submit" disabled={!newMessage.trim()} className="p-3 bg-blue-600 text-white rounded-full hover:bg-blue-700 shadow-lg shadow-blue-600/20 disabled:opacity-50 transition-all transform active:scale-95 flex-shrink-0 min-h-[44px] min-w-[44px]">
                 <Send size={20} />
               </button>
             </form>
           </div>
        </div>

        {/* Info Panel (Desktop) */}
        <div className="hidden lg:block lg:w-80 glass rounded-2xl p-5 space-y-6 overflow-y-auto border border-white/20 dark:border-white/10">
           <div>
             <h3 className="text-xs font-bold text-gray-400 uppercase mb-3">Customer Details</h3>
             <div className="bg-gray-50/50 dark:bg-white/5 p-4 rounded-xl space-y-3">
               <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center font-bold">{customer?.name.charAt(0)}</div>
                  <div className="overflow-hidden">
                    <p className="font-bold text-gray-900 dark:text-white truncate">{customer?.name}</p>
                    <a href={`tel:${customer?.phone}`} className="text-xs text-blue-500">{customer?.phone}</a>
                  </div>
               </div>
               <div className="flex gap-2 text-sm text-gray-600 dark:text-gray-400">
                  <MapPin size={16} className="shrink-0 mt-0.5" /> <span className="line-clamp-2">{customer?.address}</span>
               </div>
             </div>
           </div>
           <div>
             <h3 className="text-xs font-bold text-gray-400 uppercase mb-3">Time Tracking</h3>
             <div className="bg-gray-50/50 dark:bg-white/5 p-4 rounded-xl text-center">
                <div className="text-2xl font-mono font-bold text-gray-900 dark:text-white mb-2">
                   {Math.floor(timeEntries.reduce((acc, c) => acc + (c.duration_minutes||0), 0) / 60)}h {timeEntries.reduce((acc, c) => acc + (c.duration_minutes||0), 0) % 60}m
                </div>
                <p className="text-xs text-gray-500">Total Recorded Time</p>
             </div>
           </div>
        </div>
      </div>
      
      {/* Share Modal */}
      {showShareModal && (
         <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
            <motion.div initial={{opacity:0, scale:0.95}} animate={{opacity:1, scale:1}} className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl border border-gray-200 dark:border-white/10">
               <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-lg dark:text-white">Share Job Chat</h3>
                  <button onClick={() => setShowShareModal(false)} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">✕</button>
               </div>
               {!shareData && (<div className="text-center py-6"><button onClick={handleGenerateShareLink} className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold shadow-lg shadow-blue-600/20">Generate Link</button></div>)}
               {shareData && (
                  <div className="space-y-4">
                     <div className="bg-gray-50 dark:bg-slate-900 p-4 rounded-xl space-y-1">
                        <label className="text-xs text-gray-500 uppercase font-bold">Share Link</label>
                        <div className="flex gap-2 items-center">
                           <code className="text-xs bg-white dark:bg-black/20 p-2 rounded flex-1 truncate select-all">{window.location.origin}/#/chat/{shareData.token}</code>
                           <button onClick={handleCopyLink} className="p-2 bg-gray-200 dark:bg-slate-700 rounded-lg hover:bg-gray-300 transition-colors">{copied ? <Check size={16} className="text-green-500"/> : <Copy size={16} />}</button>
                        </div>
                     </div>
                     <div className="bg-gray-50 dark:bg-slate-900 p-4 rounded-xl flex justify-between items-center">
                        <span className="text-sm font-medium dark:text-gray-300">Access PIN</span>
                        <span className="text-2xl font-mono font-bold tracking-widest text-blue-600">{shareData.pin}</span>
                     </div>
                  </div>
               )}
            </motion.div>
         </div>
      )}
    </div>
  );
};