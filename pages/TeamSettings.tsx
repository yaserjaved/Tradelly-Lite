import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Team, User } from '../types';
import { Copy, UserCheck, UserX } from 'lucide-react';
import { supabase } from '../services/supabase';

export const TeamSettings: React.FC = () => {
  const { user } = useAuth();
  const [team, setTeam] = useState<Team | null>(null);
  const [members, setMembers] = useState<User[]>([]);

  useEffect(() => {
    const loadData = async () => {
      if (user?.team_id) {
        const { data: teamData } = await supabase
          .from('teams')
          .select('*')
          .eq('id', user.team_id)
          .maybeSingle();
        if (teamData) {
          setTeam({
            id: teamData.id,
            name: teamData.name,
            invite_code: teamData.invite_code,
            created_by_user_id: teamData.created_by_user_id,
            industry: teamData.industry,
            size: teamData.size,
            created_at: teamData.created_at
          });
        }
        const membersData = await api.getTeamMembers(user.team_id);
        setMembers(membersData);
      }
    };
    loadData();

    if (user?.team_id) {
      const subscription = api.subscribeToTeamMembers(user.team_id, setMembers);
      return () => { api.unsubscribe(subscription); };
    }
  }, [user]);

  const handleApprove = async (memberId: string, approve: boolean) => {
     if(!user) return;
     await api.approveMember(memberId, approve);
     setMembers(prev => prev.map(m => m.id === memberId ? { ...m, status: approve ? 'ACTIVE' : 'REJECTED' } : m));
  };

  if (!team) return <div className="p-6 text-gray-500">Loading Team...</div>;

  return (
     <div className="space-y-4 sm:space-y-6 px-2 sm:px-0">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Team Management</h1>

        <div className="glass p-4 sm:p-6 rounded-2xl border-l-4 border-blue-500">
           <p className="text-xs sm:text-sm font-bold text-gray-500 uppercase mb-1">Invite Code</p>
           <div className="flex items-center gap-3 sm:gap-4">
               <span className="text-2xl sm:text-4xl font-mono font-bold tracking-widest text-blue-600 dark:text-blue-400 break-all">{team.invite_code}</span>
               <button onClick={() => navigator.clipboard.writeText(team.invite_code)} className="p-2 bg-gray-100 dark:bg-white/10 rounded-lg hover:bg-white shrink-0 min-h-[44px] min-w-[44px]"><Copy size={20}/></button>
           </div>
           <p className="text-xs text-gray-400 mt-2">Share this code with your colleagues to let them join "{team.name}".</p>
        </div>

        <div className="glass rounded-2xl p-6 border border-white/20 dark:border-white/10">
           <h2 className="text-lg font-bold mb-4 dark:text-white">Members & Requests</h2>
           <div className="space-y-4">
              {members.map(m => (
                 <div key={m.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                    <div className="flex items-center gap-3">
                        <img src={m.avatar || `https://ui-avatars.com/api/?name=${m.name}`} className="w-10 h-10 rounded-full" alt="" />
                        <div>
                            <p className="font-bold text-gray-900 dark:text-white">{m.name}</p>
                            <p className="text-xs text-gray-500">{m.email} - {m.status}</p>
                        </div>
                    </div>
                    {m.status === 'PENDING' && (
                        <div className="flex gap-2">
                           <button onClick={() => handleApprove(m.id, true)} className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700">
                              <UserCheck size={14} /> Approve
                           </button>
                           <button onClick={() => handleApprove(m.id, false)} className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700">
                              <UserX size={14} /> Reject
                           </button>
                        </div>
                    )}
                    {m.status === 'ACTIVE' && <span className="text-xs font-bold text-green-500 bg-green-100 dark:bg-green-900/20 px-2 py-1 rounded">Active</span>}
                 </div>
              ))}
              {members.length === 0 && (
                <div className="text-center text-gray-400 py-8">No team members yet.</div>
              )}
           </div>
        </div>
     </div>
  );
};
