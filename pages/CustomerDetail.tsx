import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Plus, FileText, Paperclip, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import clsx from 'clsx';

interface CustomerNote {
  id: string;
  customer_id: string;
  title: string;
  content: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface CustomerFile {
  id: string;
  customer_id: string;
  file_name: string;
  file_url: string;
  file_type?: string;
  file_size?: number;
  uploaded_by: string;
  created_at: string;
}

export const CustomerDetail: React.FC = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [customer, setCustomer] = useState<any>(null);
  const [notes, setNotes] = useState<CustomerNote[]>([]);
  const [files, setFiles] = useState<CustomerFile[]>([]);
  const [activeTab, setActiveTab] = useState<'notes' | 'files'>('notes');

  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteForm, setNoteForm] = useState({ title: '', content: '' });

  useEffect(() => {
    if (!user?.team_id || !customerId) return;
    loadData();
  }, [user?.team_id, customerId]);

  const loadData = async () => {
    if (!user?.team_id || !customerId) return;

    const customerData = await api.getCustomer(customerId);
    setCustomer(customerData);

    const notesData = await api.getCustomerNotes(customerId);
    setNotes(notesData);

    const filesData = await api.getCustomerFiles(customerId);
    setFiles(filesData);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.team_id || !customerId) return;

    await api.addCustomerNote(customerId, user.team_id, user.id, noteForm.title, noteForm.content);
    setNoteForm({ title: '', content: '' });
    setShowNoteModal(false);
    loadData();
  };

  const handleDeleteNote = async (noteId: string) => {
    await api.deleteCustomerNote(noteId);
    loadData();
  };

  if (!customer) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500 dark:text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 px-2 sm:px-0">
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          onClick={() => navigate('/customers')}
          className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors shrink-0 min-h-[44px] min-w-[44px]"
        >
          <ArrowLeft size={20} className="text-gray-600 dark:text-gray-400" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{customer.name}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{customer.email}</p>
        </div>
      </div>

      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="border-b border-gray-200 dark:border-white/10">
          <div className="flex gap-2 sm:gap-4 p-3 sm:p-4 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveTab('notes')}
              className={clsx(
                'px-4 py-2.5 sm:py-2 rounded-lg font-medium transition-colors whitespace-nowrap min-h-[44px]',
                activeTab === 'notes'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
              )}
            >
              <span className="flex items-center gap-2">
                <FileText size={18} />
                <span className="text-sm sm:text-base">Notes ({notes.length})</span>
              </span>
            </button>
            <button
              onClick={() => setActiveTab('files')}
              className={clsx(
                'px-4 py-2.5 sm:py-2 rounded-lg font-medium transition-colors whitespace-nowrap min-h-[44px]',
                activeTab === 'files'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
              )}
            >
              <span className="flex items-center gap-2">
                <Paperclip size={18} />
                <span className="text-sm sm:text-base">Files ({files.length})</span>
              </span>
            </button>
          </div>
        </div>

        <div className="p-6">
          {activeTab === 'notes' && (
            <div className="space-y-4">
              <button
                onClick={() => setShowNoteModal(true)}
                className="w-full p-4 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-500 transition-colors flex items-center justify-center gap-2 text-gray-600 dark:text-gray-400"
              >
                <Plus size={20} />
                Add Note
              </button>

              <AnimatePresence>
                {notes.map(note => (
                  <motion.div
                    key={note.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="glass-card p-4 rounded-xl group relative"
                  >
                    <button
                      onClick={() => handleDeleteNote(note.id)}
                      className="absolute top-4 right-4 p-2 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={16} className="text-red-600" />
                    </button>
                    <h3 className="font-semibold text-gray-900 dark:text-white mb-2">{note.title}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap">{note.content}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
                      {format(new Date(note.created_at), 'MMM d, yyyy HH:mm')}
                    </p>
                  </motion.div>
                ))}
              </AnimatePresence>

              {notes.length === 0 && (
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  No notes yet. Add your first note above.
                </div>
              )}
            </div>
          )}

          {activeTab === 'files' && (
            <div className="space-y-4">
              <button className="w-full p-4 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-500 transition-colors flex items-center justify-center gap-2 text-gray-600 dark:text-gray-400">
                <Plus size={20} />
                Upload File
              </button>

              <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                File upload feature coming soon
              </div>
            </div>
          )}
        </div>
      </div>

      {showNoteModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-4 sm:p-6 max-h-[90vh] overflow-y-auto"
          >
            <h2 className="text-lg sm:text-xl font-bold dark:text-white mb-4">Add Note</h2>
            <form onSubmit={handleAddNote} className="space-y-4">
              <input
                required
                placeholder="Note Title"
                value={noteForm.title}
                onChange={e => setNoteForm({ ...noteForm, title: e.target.value })}
                className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
              />
              <textarea
                required
                placeholder="Note Content"
                value={noteForm.content}
                onChange={e => setNoteForm({ ...noteForm, content: e.target.value })}
                className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                rows={5}
              />
              <div className="flex flex-col sm:flex-row justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="px-4 py-3 sm:py-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg min-h-[44px]"
                >
                  Cancel
                </button>
                <button type="submit" className="px-6 py-3 sm:py-2 bg-blue-600 text-white rounded-xl shadow-lg hover:bg-blue-700 min-h-[44px]">
                  Save
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
};
