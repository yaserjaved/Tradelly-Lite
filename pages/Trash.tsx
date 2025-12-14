import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Job } from '../types';
import { useAuth } from '../context/AuthContext';
import { Trash2, RotateCcw, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const Trash: React.FC = () => {
  const { user } = useAuth();
  const [deletedJobs, setDeletedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDeletedJobs();
  }, [user?.team_id]);

  const loadDeletedJobs = async () => {
    if (!user?.team_id) return;
    setLoading(true);
    const jobs = await api.getDeletedJobs(user.team_id);
    setDeletedJobs(jobs);
    setLoading(false);
  };

  const handleRestore = async (jobId: string) => {
    await api.restoreJob(jobId);
    setDeletedJobs(prev => prev.filter(j => j.id !== jobId));
  };

  const handlePermanentDelete = async (jobId: string) => {
    if (window.confirm('Are you sure? This will permanently delete this job and cannot be undone.')) {
      await api.deleteJob(jobId);
      setDeletedJobs(prev => prev.filter(j => j.id !== jobId));
    }
  };

  const handleEmptyTrash = async () => {
    if (window.confirm(`Are you sure you want to permanently delete all ${deletedJobs.length} jobs? This cannot be undone.`)) {
      await Promise.all(deletedJobs.map(job => api.deleteJob(job.id)));
      setDeletedJobs([]);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500 dark:text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 px-2 sm:px-0">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Trash</h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Deleted jobs are kept for 30 days before permanent deletion
          </p>
        </div>
        {deletedJobs.length > 0 && (
          <button
            onClick={handleEmptyTrash}
            className="bg-red-600 hover:bg-red-700 text-white px-3 sm:px-4 py-2 rounded-xl shadow-lg shadow-red-600/30 flex items-center gap-2 text-sm font-medium min-h-[44px] whitespace-nowrap"
          >
            <Trash2 size={16} />
            <span>Empty Trash</span>
          </button>
        )}
      </div>

      {deletedJobs.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <Trash2 className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Trash is empty</h3>
          <p className="text-gray-500 dark:text-gray-400">Deleted jobs will appear here</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {deletedJobs.map(job => (
              <motion.div
                key={job.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card p-5 rounded-2xl border border-red-200 dark:border-red-900/30 relative group"
              >
                <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleRestore(job.id)}
                    className="p-2 bg-white dark:bg-slate-700 rounded-lg shadow-sm hover:bg-green-50 dark:hover:bg-green-900/20 hover:text-green-600 dark:hover:text-green-400 transition-colors"
                    title="Restore"
                  >
                    <RotateCcw size={16} />
                  </button>
                  <button
                    onClick={() => handlePermanentDelete(job.id)}
                    className="p-2 bg-white dark:bg-slate-700 rounded-lg shadow-sm hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                    title="Permanently Delete"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="mb-3">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-1 line-clamp-2 pr-20">
                    {job.title}
                  </h3>
                  {job.description && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                      {job.description}
                    </p>
                  )}
                </div>

                <div className="space-y-2 text-xs text-gray-500 dark:text-gray-400">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 font-medium">
                      Deleted
                    </span>
                    {job.deleted_at && (
                      <span>
                        {new Date(job.deleted_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {job.tags && job.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {job.tags.slice(0, 3).map((tag, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
                        >
                          {tag}
                        </span>
                      ))}
                      {job.tags.length > 3 && (
                        <span className="px-2 py-0.5 text-gray-500">
                          +{job.tags.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
