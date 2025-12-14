import React, { useState } from 'react';
import { Share2, X, Copy, Check, Users, Key } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

interface JobChatShareWidgetProps {
  jobId: string;
  jobTitle: string;
}

export const JobChatShareWidget: React.FC<JobChatShareWidgetProps> = ({ jobId, jobTitle }) => {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [shareLink, setShareLink] = useState<{ token: string; pin: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [participants, setParticipants] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [showAddMember, setShowAddMember] = useState(false);

  const handleGenerateLink = async () => {
    if (!user?.team_id) return;
    setLoading(true);

    const pin = Math.floor(1000 + Math.random() * 9000).toString();
    const result = await api.createJobChatShare(jobId, user.team_id, user.id, pin);

    if (result) {
      setShareLink(result);
    }
    setLoading(false);
  };

  const handleCopyLink = () => {
    if (!shareLink) return;
    const link = `${window.location.origin}/job-chat/${shareLink.token}`;
    navigator.clipboard.writeText(`Join job chat: ${link}\nPIN: ${shareLink.pin}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const loadParticipants = async () => {
    const parts = await api.getJobChatParticipants(jobId);
    setParticipants(parts);

    if (user?.team_id) {
      const members = await api.getUsers(user.team_id);
      const availableMembers = members.filter(
        m => m.id !== user.id && !parts.some(p => p.user_id === m.id)
      );
      setTeamMembers(availableMembers);
    }
  };

  const handleAddMember = async (memberId: string) => {
    if (!user?.team_id) return;
    const success = await api.addJobChatParticipant(jobId, memberId, user.team_id, user.id);
    if (success) {
      await loadParticipants();
      setShowAddMember(false);
    }
  };

  const handleOpen = () => {
    setShowModal(true);
    loadParticipants();
  };

  return (
    <>
      <button
        onClick={handleOpen}
        className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors"
        title="Share job chat"
      >
        <Share2 size={20} className="text-gray-600 dark:text-gray-400" />
      </button>

      <AnimatePresence>
        {showModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
              onClick={() => setShowModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6"
              >
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">Share Job Chat</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{jobTitle}</p>
                  </div>
                  <button
                    onClick={() => setShowModal(false)}
                    className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="border border-gray-200 dark:border-white/10 rounded-xl p-4 bg-gray-50 dark:bg-slate-700/50">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                      <Users size={16} />
                      <span>Current Participants ({participants.length})</span>
                    </div>
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {participants.map(p => (
                        <div key={p.id} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center">
                              {p.user?.name?.charAt(0) || '?'}
                            </div>
                            <span className="text-gray-900 dark:text-white">{p.user?.name}</span>
                          </div>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            p.access_type === 'ASSIGNED' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' :
                            p.access_type === 'CREATOR' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' :
                            'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300'
                          }`}>
                            {p.access_type === 'ASSIGNED' ? 'Assigned' : p.access_type === 'CREATOR' ? 'Creator' : 'Shared'}
                          </span>
                        </div>
                      ))}
                    </div>

                    {!showAddMember ? (
                      <button
                        onClick={() => setShowAddMember(true)}
                        className="mt-3 w-full py-2 border border-dashed border-gray-300 dark:border-white/20 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                      >
                        + Add team member
                      </button>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {teamMembers.map(member => (
                          <button
                            key={member.id}
                            onClick={() => handleAddMember(member.id)}
                            className="w-full p-2 flex items-center gap-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg text-left"
                          >
                            <div className="w-6 h-6 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center">
                              {member.name?.charAt(0) || '?'}
                            </div>
                            <span className="text-sm text-gray-900 dark:text-white">{member.name}</span>
                          </button>
                        ))}
                        <button
                          onClick={() => setShowAddMember(false)}
                          className="w-full py-2 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="border border-gray-200 dark:border-white/10 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                      <Key size={16} />
                      <span>Share with PIN</span>
                    </div>
                    {!shareLink ? (
                      <button
                        onClick={handleGenerateLink}
                        disabled={loading}
                        className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors"
                      >
                        {loading ? 'Generating...' : 'Generate Share Link'}
                      </button>
                    ) : (
                      <div className="space-y-3">
                        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                          <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">Share Link</div>
                          <div className="text-sm font-mono text-blue-900 dark:text-blue-200 break-all">
                            {window.location.origin}/job-chat/{shareLink.token}
                          </div>
                        </div>
                        <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                          <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">PIN Code</div>
                          <div className="text-2xl font-bold text-green-900 dark:text-green-200 tracking-widest">
                            {shareLink.pin}
                          </div>
                        </div>
                        <button
                          onClick={handleCopyLink}
                          className="w-full py-2 px-4 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 rounded-lg flex items-center justify-center gap-2 text-gray-900 dark:text-white transition-colors"
                        >
                          {copied ? (
                            <>
                              <Check size={18} />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={18} />
                              <span>Copy Link & PIN</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
