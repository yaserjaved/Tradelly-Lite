import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Job } from '../types';
import { useAuth } from '../context/AuthContext';
import { Search, RotateCcw, Trash2, Archive as ArchiveIcon } from 'lucide-react';
import { format } from 'date-fns';

export const Archive: React.FC = () => {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);

  useEffect(() => {
    if (!user?.team_id) return;

    api.getJobs(user.team_id, true).then(j => setJobs(j.filter(x => x.archived)));

    const subscription = api.subscribeToArchivedJobs(user.team_id, setJobs);
    return () => { api.unsubscribe(subscription); };
  }, [user?.id, user?.team_id]);

  const handleRestore = async (id: string) => {
    await api.restoreJob(id);
  };

  return (
    <div className="space-y-4 sm:space-y-6 px-2 sm:px-0">
      <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
        <ArchiveIcon /> Archive
      </h1>

      <div className="glass rounded-2xl overflow-hidden">
        {jobs.length === 0 ? (
          <div className="p-6 sm:p-8 text-center text-gray-400">No archived jobs.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
              <thead className="bg-gray-50/50 dark:bg-white/5 border-b border-gray-200/50 dark:border-white/10 font-semibold text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm">Job</th>
                  <th className="px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm hidden sm:table-cell">Archived On</th>
                  <th className="px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/50 dark:divide-white/10">
                {jobs.map(job => (
                  <tr key={job.id} className="hover:bg-gray-50/50 dark:hover:bg-white/5">
                    <td className="px-4 sm:px-6 py-3 sm:py-4 font-medium text-sm">{job.title}</td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 text-sm hidden sm:table-cell">{job.archived_at ? format(new Date(job.archived_at), 'MMM d') : '-'}</td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 text-right">
                       <button onClick={() => handleRestore(job.id)} className="text-blue-600 dark:text-blue-400 hover:underline text-sm min-h-[44px]">Restore</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};