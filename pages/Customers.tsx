import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Customer } from '../types';
import { useAuth } from '../context/AuthContext';
import { Plus, Search, MapPin, Phone, Mail, Edit, Trash2, FileText, Paperclip } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const Customers: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' });

  useEffect(() => {
    if (!user?.team_id) return;

    loadCustomers();

    const subscription = api.subscribeToCustomers(user.team_id, setCustomers);
    return () => { api.unsubscribe(subscription); };
  }, [user?.id, user?.team_id]);

  const loadCustomers = async () => {
      if(user?.team_id) {
        const data = await api.getCustomers(user.team_id);
        setCustomers(data);
      }
  };

  const filtered = customers.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));

  const handleOpenCreate = () => {
      setEditingCustomer(null);
      setForm({ name: '', phone: '', email: '', address: '', notes: '' });
      setIsModalOpen(true);
  };

  const handleOpenEdit = (c: Customer) => {
      setEditingCustomer(c);
      setForm({ name: c.name, phone: c.phone, email: c.email, address: c.address, notes: c.notes || '' });
      setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if(!user?.team_id) return;

      if (editingCustomer) {
          await api.updateCustomer({ ...editingCustomer, ...form });
      } else {
          await api.createCustomer({
              team_id: user.team_id,
              ...form
          });
      }
      setIsModalOpen(false);
  };

  const handleDelete = async (id: string) => {
      if(window.confirm("Are you sure? This will not delete their associated jobs.")) {
          await api.deleteCustomer(id);
      }
  };

  return (
    <div className="space-y-4 sm:space-y-6 px-2 sm:px-0">
      <div className="flex justify-between items-center">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Customers</h1>
        <button onClick={handleOpenCreate} className="bg-blue-600 hover:bg-blue-700 text-white p-2 sm:px-4 rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 min-h-[44px]">
          <Plus size={20} /> <span className="hidden sm:inline">Add Customer</span>
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        <input
          value={search} onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-11 sm:pl-12 pr-4 py-3 glass rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white border border-transparent dark:border-white/10 text-base min-h-[44px]"
          placeholder="Search customers..."
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <AnimatePresence>
        {filtered.map(c => (
          <motion.div
            initial={{opacity:0, scale:0.95}}
            animate={{opacity:1, scale:1}}
            exit={{opacity:0}}
            key={c.id}
            onClick={() => navigate(`/customer/${c.id}`)}
            className="glass-card p-5 rounded-2xl hover:bg-white/40 dark:hover:bg-slate-800 transition-colors group relative border border-transparent dark:border-white/5 dark:from-slate-800 dark:to-slate-900 cursor-pointer"
          >
            <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={(e) => { e.stopPropagation(); handleOpenEdit(c); }} className="p-1.5 bg-white dark:bg-slate-700 rounded-lg shadow-sm hover:text-blue-500"><Edit size={14}/></button>
                <button onClick={(e) => { e.stopPropagation(); handleDelete(c.id); }} className="p-1.5 bg-white dark:bg-slate-700 rounded-lg shadow-sm hover:text-red-500"><Trash2 size={14}/></button>
            </div>
            
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center text-xl font-bold shadow-md">
                {c.name.charAt(0)}
              </div>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white group-hover:text-blue-500 transition-colors">{c.name}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Added {new Date(c.created_at).toLocaleDateString()}</p>
              </div>
            </div>
            <div className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
               <div className="flex items-center gap-3 p-2 bg-black/5 dark:bg-white/5 rounded-lg">
                 <Phone size={16} /> {c.phone}
               </div>
               <div className="flex items-center gap-3 p-2 bg-black/5 dark:bg-white/5 rounded-lg">
                 <Mail size={16} /> <span className="truncate">{c.email}</span>
               </div>
               <div className="flex items-start gap-3 p-2 bg-black/5 dark:bg-white/5 rounded-lg">
                 <MapPin size={16} className="mt-0.5 shrink-0" /> <span className="line-clamp-1">{c.address}</span>
               </div>
               {c.notes && (
                 <div className="flex items-start gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                   <FileText size={16} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                   <p className="text-xs text-blue-900 dark:text-blue-200 line-clamp-3">{c.notes}</p>
                 </div>
               )}
               {c.attachments && c.attachments.length > 0 && (
                 <div className="flex items-center gap-2 p-2 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg">
                   <Paperclip size={16} className="text-purple-600 dark:text-purple-400" />
                   <span className="text-xs font-medium text-purple-900 dark:text-purple-200">
                     {c.attachments.length} attachment{c.attachments.length !== 1 ? 's' : ''}
                   </span>
                 </div>
               )}
            </div>
          </motion.div>
        ))}
        </AnimatePresence>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <motion.div initial={{opacity:0, scale:0.9}} animate={{opacity:1, scale:1}} className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-4 sm:p-6 border border-gray-200 dark:border-white/10 max-h-[90vh] overflow-y-auto">
                <h2 className="text-lg sm:text-xl font-bold dark:text-white mb-4">{editingCustomer ? 'Edit Customer' : 'Add New Customer'}</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                   <input required placeholder="Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]" />
                   <input required placeholder="Phone" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]" />
                   <input required type="email" placeholder="Email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]" />
                   <input placeholder="Address" value={form.address} onChange={e => setForm({...form, address: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]" />
                   <textarea placeholder="Notes" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500" rows={3} />
                   <div className="flex flex-col sm:flex-row justify-end gap-3 mt-6">
                      <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-3 sm:py-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg min-h-[44px]">Cancel</button>
                      <button type="submit" className="px-6 py-3 sm:py-2 bg-blue-600 text-white rounded-xl shadow-lg hover:bg-blue-700 min-h-[44px]">Save</button>
                   </div>
                </form>
            </motion.div>
        </div>
      )}
    </div>
  );
};