import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Team, User } from '../types';
import { Users, Building, Shield, Trash2, Edit2, Save, X, Search, Activity, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { motion } from 'framer-motion';
import clsx from 'clsx';

export const SuperAdminDashboard: React.FC = () => {
  const [teams, setTeams] = useState<Team[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'teams'>('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ name: '', email: '' });
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
     loadData();
     const interval = setInterval(loadData, 5000);
     return () => clearInterval(interval);
  }, []);

  const loadData = () => {
      Promise.all([api.getAllTeams(), api.getAllUsers()]).then(([t, u]) => {
          setTeams(t);
          setUsers(u);
      });
  };

  const manualRefresh = () => {
      setIsRefreshing(true);
      loadData();
      setTimeout(() => setIsRefreshing(false), 800);
  };

  const handleDeleteUser = async (id: string) => {
      if(window.confirm("Are you sure you want to permanently delete this user?")) {
          await api.deleteUser(id);
          loadData();
      }
  };

  const handleEditUser = (user: User) => {
      setEditingUser(user);
      setEditForm({ name: user.name, email: user.email });
  };

  const saveUserEdit = async () => {
      if(!editingUser) return;
      await api.adminUpdateUser(editingUser.id, {
          name: editForm.name,
          email: editForm.email
      });
      setEditingUser(null);
      loadData();
  };

  const handleDeleteTeam = async (id: string) => {
      if(window.confirm("WARNING: Deleting a team is irreversible. All associated JOBS, MESSAGES, and DATA will be deleted.")) {
          await api.deleteTeam(id);
          loadData();
      }
  };

  // Stats Prep
  const usersPerTeamData = teams.map(t => ({
      name: t.name,
      value: users.filter(u => u.team_id === t.id).length
  }));
  const userStatusData = [
      { name: 'Active', value: users.filter(u => u.status === 'ACTIVE').length, color: '#22c55e' },
      { name: 'Pending', value: users.filter(u => u.status === 'PENDING').length, color: '#eab308' },
      { name: 'Rejected', value: users.filter(u => u.status === 'REJECTED').length, color: '#ef4444' }
  ];

  const filteredUsers = users.filter(u => 
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-20">
       <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
           <div className="flex items-center gap-3">
               <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                   <Shield className="text-purple-600" /> Platform Administration
               </h1>
               <button onClick={manualRefresh} className={clsx("p-2 rounded-full hover:bg-gray-200 dark:hover:bg-white/10 transition-all", isRefreshing && "animate-spin text-blue-500")}>
                   <RefreshCw size={18} />
               </button>
           </div>
           
           <div className="flex bg-white dark:bg-slate-800 p-1 rounded-xl shadow-sm border border-gray-200 dark:border-white/10 w-full sm:w-auto">
               {(['overview', 'users', 'teams'] as const).map(tab => (
                   <button 
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-bold capitalize transition-all ${activeTab === tab ? 'bg-purple-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5'}`}
                   >
                       {tab}
                   </button>
               ))}
           </div>
       </div>

       {/* OVERVIEW TAB */}
       {activeTab === 'overview' && (
           <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} className="space-y-6">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="glass p-6 rounded-2xl flex items-center justify-between border-l-4 border-blue-500">
                       <div>
                           <p className="text-gray-500 dark:text-gray-400 text-sm uppercase font-bold">Total Teams</p>
                           <p className="text-4xl font-bold text-gray-900 dark:text-white">{teams.length}</p>
                       </div>
                       <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center text-blue-600"><Building size={24} /></div>
                   </div>
                   <div className="glass p-6 rounded-2xl flex items-center justify-between border-l-4 border-green-500">
                       <div>
                           <p className="text-gray-500 dark:text-gray-400 text-sm uppercase font-bold">Total Users</p>
                           <p className="text-4xl font-bold text-gray-900 dark:text-white">{users.length}</p>
                       </div>
                       <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-green-600"><Users size={24} /></div>
                   </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="glass p-6 rounded-2xl">
                       <h3 className="font-bold text-gray-900 dark:text-white mb-4">User Status Distribution</h3>
                       <div className="h-64">
                           <ResponsiveContainer width="100%" height="100%">
                               <PieChart>
                                   <Pie data={userStatusData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                                       {userStatusData.map((entry, index) => (
                                           <Cell key={`cell-${index}`} fill={entry.color} />
                                       ))}
                                   </Pie>
                                   <Tooltip contentStyle={{backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6'}} />
                               </PieChart>
                           </ResponsiveContainer>
                       </div>
                       <div className="flex justify-center gap-4 mt-2">
                           {userStatusData.map(d => (
                               <div key={d.name} className="flex items-center gap-2 text-xs text-gray-500">
                                   <div className="w-3 h-3 rounded-full" style={{backgroundColor: d.color}}></div>
                                   {d.name}: {d.value}
                               </div>
                           ))}
                       </div>
                   </div>
                   <div className="glass p-6 rounded-2xl">
                       <h3 className="font-bold text-gray-900 dark:text-white mb-4">Users per Team</h3>
                       <div className="h-64">
                           <ResponsiveContainer width="100%" height="100%">
                               <BarChart data={usersPerTeamData} layout="vertical">
                                   <XAxis type="number" stroke="#9ca3af" fontSize={12} />
                                   <YAxis dataKey="name" type="category" width={100} stroke="#9ca3af" fontSize={12} />
                                   <Tooltip contentStyle={{backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6'}} />
                                   <Bar dataKey="value" fill="#8884d8" radius={[0, 4, 4, 0]}>
                                       {usersPerTeamData.map((entry, index) => (
                                           <Cell key={`cell-${index}`} fill={`hsl(${index * 45}, 70%, 50%)`} />
                                       ))}
                                   </Bar>
                               </BarChart>
                           </ResponsiveContainer>
                       </div>
                   </div>
               </div>
           </motion.div>
       )}

       {/* USERS TAB */}
       {activeTab === 'users' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="glass rounded-2xl overflow-hidden border border-white/20 dark:border-white/10">
               <div className="p-4 border-b border-gray-200 dark:border-white/10 flex flex-col sm:flex-row justify-between items-center gap-3 bg-gray-50/50 dark:bg-white/5">
                   <h2 className="font-bold text-gray-900 dark:text-white">User Management</h2>
                   <div className="relative w-full sm:w-auto">
                       <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                       <input 
                         type="text" 
                         placeholder="Search users..." 
                         value={searchQuery}
                         onChange={(e) => setSearchQuery(e.target.value)}
                         className="w-full sm:w-64 pl-9 pr-4 py-2 rounded-lg bg-white dark:bg-black/20 border border-gray-200 dark:border-white/10 text-sm focus:ring-2 focus:ring-purple-500 outline-none dark:text-white"
                       />
                   </div>
               </div>
               <div className="overflow-x-auto">
                   <table className="w-full text-left text-sm">
                       <thead className="bg-gray-50 dark:bg-black/20 text-gray-500 font-semibold uppercase text-xs">
                           <tr>
                               <th className="px-6 py-4">User</th>
                               <th className="px-6 py-4">Role / Team</th>
                               <th className="px-6 py-4">Status</th>
                               <th className="px-6 py-4 text-right">Actions</th>
                           </tr>
                       </thead>
                       <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                           {filteredUsers.map(u => (
                               <tr key={u.id} className="hover:bg-gray-50/50 dark:hover:bg-white/5">
                                   <td className="px-6 py-4">
                                       <div className="flex items-center gap-3">
                                           <img src={u.avatar} className="w-8 h-8 rounded-full bg-gray-200" alt="" />
                                           <div>
                                               <div className="font-bold text-gray-900 dark:text-white">{u.name}</div>
                                               <div className="text-xs text-gray-500">{u.email}</div>
                                           </div>
                                       </div>
                                   </td>
                                   <td className="px-6 py-4">
                                       <span className="block text-gray-900 dark:text-white">{u.role}</span>
                                       <span className="text-xs text-gray-500">{teams.find(t=>t.id===u.team_id)?.name || 'No Team'}</span>
                                   </td>
                                   <td className="px-6 py-4">
                                       <span className={`px-2 py-1 rounded-full text-xs font-bold ${u.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : u.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                                           {u.status}
                                       </span>
                                   </td>
                                   <td className="px-6 py-4 text-right">
                                       <div className="flex items-center justify-end gap-2">
                                           <button onClick={() => handleEditUser(u)} className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg"><Edit2 size={16} /></button>
                                           <button onClick={() => handleDeleteUser(u.id)} className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"><Trash2 size={16} /></button>
                                       </div>
                                   </td>
                               </tr>
                           ))}
                       </tbody>
                   </table>
               </div>
           </motion.div>
       )}

       {/* TEAMS TAB */}
       {activeTab === 'teams' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="glass rounded-2xl overflow-hidden border border-white/20 dark:border-white/10">
               <div className="p-4 border-b border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/5">
                   <h2 className="font-bold text-gray-900 dark:text-white">Team Management</h2>
               </div>
               <div className="overflow-x-auto">
                   <table className="w-full text-left text-sm">
                       <thead className="bg-gray-50 dark:bg-black/20 text-gray-500 font-semibold uppercase text-xs">
                           <tr>
                               <th className="px-6 py-4">Team Name</th>
                               <th className="px-6 py-4">Industry</th>
                               <th className="px-6 py-4">Size</th>
                               <th className="px-6 py-4">Members</th>
                               <th className="px-6 py-4">Created</th>
                               <th className="px-6 py-4 text-right">Actions</th>
                           </tr>
                       </thead>
                       <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                           {teams.map(t => {
                               const memberCount = users.filter(u => u.team_id === t.id).length;
                               return (
                                   <tr key={t.id} className="hover:bg-gray-50/50 dark:hover:bg-white/5">
                                       <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{t.name}</td>
                                       <td className="px-6 py-4 text-gray-500">{t.industry}</td>
                                       <td className="px-6 py-4 text-gray-500">{t.size}</td>
                                       <td className="px-6 py-4 text-gray-500">{memberCount}</td>
                                       <td className="px-6 py-4 text-gray-500 text-xs">{new Date(t.created_at).toLocaleDateString()}</td>
                                       <td className="px-6 py-4 text-right">
                                           <button onClick={() => handleDeleteTeam(t.id)} className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"><Trash2 size={16} /></button>
                                       </td>
                                   </tr>
                               );
                           })}
                       </tbody>
                   </table>
               </div>
           </motion.div>
       )}

       {/* Edit User Modal */}
       {editingUser && (
           <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
               <motion.div initial={{scale:0.9, opacity:0}} animate={{scale:1, opacity:1}} className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
                   <div className="flex justify-between items-center mb-6">
                       <h3 className="text-xl font-bold dark:text-white">Edit User</h3>
                       <button onClick={() => setEditingUser(null)}><X className="text-gray-500 hover:text-red-500" /></button>
                   </div>
                   <div className="space-y-4">
                       <div>
                           <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name</label>
                           <input value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} className="w-full p-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 dark:text-white" />
                       </div>
                       <div>
                           <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                           <input value={editForm.email} onChange={e => setEditForm({...editForm, email: e.target.value})} className="w-full p-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 dark:text-white" />
                       </div>
                       <button onClick={saveUserEdit} className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg hover:bg-blue-700 flex items-center justify-center gap-2">
                           <Save size={18} /> Save Changes
                       </button>
                   </div>
               </motion.div>
           </div>
       )}
    </div>
  );
};