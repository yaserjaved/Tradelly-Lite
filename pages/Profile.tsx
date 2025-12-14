import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { Job, TimeEntry } from '../types';
import { 
  Save, Shield, Lock, Activity, CheckCircle, Clock, 
  Mail, LogOut, Edit, Camera, Moon, Sun, Trash2, Tag, Calendar, User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { format } from 'date-fns';

export const Profile: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  
  // Data State
  const [jobs, setJobs] = useState<Job[]>([]);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  
  // UI State
  const [activeTab, setActiveTab] = useState<'overview' | 'edit' | 'settings'>('overview');
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
      name: '',
      email: '',
      phone: '',
      bio: '',
      avatar: '',
      skills: [] as string[]
  });
  const [newSkill, setNewSkill] = useState('');

  useEffect(() => {
     if (user) {
        if (user.team_id) {
            Promise.all([api.getJobs(user.team_id, true), api.getTimeEntries(user.team_id)]).then(([j, t]) => {
                setJobs(j.filter(x => x.assigned_user_id === user.id));
                setEntries(t.filter(x => x.user_id === user.id));
            });
        }
        setFormData({
            name: user.name,
            email: user.email,
            phone: user.phone || '',
            bio: user.bio || '',
            avatar: user.avatar || '',
            skills: user.skills || []
        });
     }
  }, [user]);

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user) return;
    setIsSaving(true);
    await api.updateUser({
        ...user,
        ...formData
    });
    setTimeout(() => {
        setIsSaving(false);
        setActiveTab('overview');
    }, 600);
  };

  const handleAddSkill = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && newSkill.trim()) {
          e.preventDefault();
          if (!formData.skills.includes(newSkill.trim())) {
              setFormData(prev => ({ ...prev, skills: [...prev.skills, newSkill.trim()] }));
          }
          setNewSkill('');
      }
  };

  const removeSkill = (skill: string) => {
      setFormData(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }));
  };

  const randomizeAvatar = () => {
      const randomSeed = Math.random().toString(36).substring(7);
      setFormData(prev => ({ ...prev, avatar: `https://ui-avatars.com/api/?name=${prev.name}&background=random&length=1&bold=true&seed=${randomSeed}` }));
  };

  const totalHours = Math.floor(entries.reduce((acc, c) => acc + (c.duration_minutes || 0), 0) / 60);
  const completedJobs = jobs.filter(j => j.status === 'DONE').length;

  if (!user) return null;

  const tabs = [
      { id: 'overview', label: 'Overview', icon: Activity },
      { id: 'edit', label: 'Edit Profile', icon: Edit },
      { id: 'settings', label: 'Settings', icon: Lock },
  ];

  return (
    <div className="max-w-6xl mx-auto h-full flex flex-col md:flex-row gap-6">
      
      {/* Left Column: Identity Card */}
      <div className="md:w-80 shrink-0 space-y-4">
          <div className="glass-card rounded-3xl p-6 text-center border border-white/20 dark:border-white/10 relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-br from-blue-600 to-indigo-600 opacity-90"></div>
             
             <div className="relative z-10 mt-8 mb-4">
                 <div className="w-28 h-28 mx-auto rounded-full p-1 bg-white dark:bg-slate-900 shadow-xl">
                    <img src={user.avatar || formData.avatar} alt="Profile" className="w-full h-full rounded-full object-cover" />
                 </div>
             </div>
             
             <h2 className="text-xl font-bold text-gray-900 dark:text-white">{user.name}</h2>
             <p className="text-sm text-gray-500 dark:text-gray-400 capitalize mb-4">{user.role}</p>
             
             <div className="flex items-center justify-center gap-2 text-xs text-gray-400 dark:text-gray-500 mb-6 bg-gray-50 dark:bg-white/5 py-2 rounded-lg">
                <Calendar size={14} /> 
                <span>Member since {user.joined_at ? format(new Date(user.joined_at), 'MMM yyyy') : 'Recently'}</span>
             </div>

             <button onClick={logout} className="w-full py-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-900/20 dark:hover:bg-red-900/30 dark:text-red-400 font-bold text-sm flex items-center justify-center gap-2 transition-colors">
                <LogOut size={16} /> Sign Out
             </button>
          </div>

          {/* Quick Stats (Mobile only, hidden on desktop usually, but shown here for layout balance) */}
          <div className="glass rounded-2xl p-4 grid grid-cols-2 gap-4 text-center md:hidden">
             <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{completedJobs}</p>
                <p className="text-[10px] uppercase text-gray-500 font-bold">Jobs Done</p>
             </div>
             <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalHours}h</p>
                <p className="text-[10px] uppercase text-gray-500 font-bold">Hours</p>
             </div>
          </div>
      </div>

      {/* Right Column: Content */}
      <div className="flex-1 flex flex-col min-h-0">
          
          {/* Tabs Navigation */}
          <div className="flex gap-2 mb-6 overflow-x-auto no-scrollbar">
              {tabs.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={clsx(
                        "flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-all whitespace-nowrap",
                        activeTab === tab.id 
                            ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" 
                            : "bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-700"
                    )}
                  >
                      <tab.icon size={18} /> {tab.label}
                  </button>
              ))}
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
              <AnimatePresence mode="wait">
                  {activeTab === 'overview' && (
                      <motion.div 
                        key="overview"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        className="space-y-6"
                      >
                          {/* Stats Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                              <div className="glass p-6 rounded-2xl border-l-4 border-green-500 dark:bg-slate-800/50">
                                  <div className="flex justify-between items-start">
                                      <div>
                                          <p className="text-sm text-gray-500 dark:text-gray-400">Total Jobs</p>
                                          <h3 className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{jobs.length}</h3>
                                      </div>
                                      <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-xl text-green-600">
                                          <Activity size={20} />
                                      </div>
                                  </div>
                              </div>
                              <div className="glass p-6 rounded-2xl border-l-4 border-blue-500 dark:bg-slate-800/50">
                                  <div className="flex justify-between items-start">
                                      <div>
                                          <p className="text-sm text-gray-500 dark:text-gray-400">Completed</p>
                                          <h3 className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{completedJobs}</h3>
                                      </div>
                                      <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-blue-600">
                                          <CheckCircle size={20} />
                                      </div>
                                  </div>
                              </div>
                              <div className="glass p-6 rounded-2xl border-l-4 border-orange-500 dark:bg-slate-800/50">
                                  <div className="flex justify-between items-start">
                                      <div>
                                          <p className="text-sm text-gray-500 dark:text-gray-400">Hours Logged</p>
                                          <h3 className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{totalHours}h</h3>
                                      </div>
                                      <div className="p-3 bg-orange-100 dark:bg-orange-900/30 rounded-xl text-orange-600">
                                          <Clock size={20} />
                                      </div>
                                  </div>
                              </div>
                          </div>

                          {/* Bio & Skills */}
                          <div className="glass-card rounded-2xl p-8 border border-white/20 dark:border-white/10">
                              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">About Me</h3>
                              <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
                                  {user.bio || "No bio added yet. Go to 'Edit Profile' to add one."}
                              </p>

                              <h4 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-3 flex items-center gap-2">
                                  <Tag size={14} /> Skills & Expertise
                              </h4>
                              <div className="flex flex-wrap gap-2">
                                  {user.skills && user.skills.length > 0 ? user.skills.map(skill => (
                                      <span key={skill} className="px-3 py-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-sm font-medium border border-blue-200 dark:border-blue-800">
                                          {skill}
                                      </span>
                                  )) : (
                                      <span className="text-gray-400 italic text-sm">No skills listed.</span>
                                  )}
                              </div>
                          </div>
                      </motion.div>
                  )}

                  {activeTab === 'edit' && (
                      <motion.div 
                        key="edit"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        className="glass-card rounded-2xl p-6 md:p-8 border border-white/20 dark:border-white/10"
                      >
                          <form onSubmit={handleSave} className="space-y-6">
                              <div className="flex flex-col sm:flex-row gap-6">
                                  <div className="flex-1 space-y-4">
                                      <div>
                                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
                                          <div className="relative">
                                              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                              <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" />
                                          </div>
                                      </div>
                                      <div>
                                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                                          <div className="relative">
                                              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                              <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" />
                                          </div>
                                      </div>
                                  </div>
                                  
                                  {/* Avatar Preview & Randomizer */}
                                  <div className="flex flex-col items-center gap-3">
                                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Profile Photo</label>
                                      <div className="relative group">
                                         <img src={formData.avatar || `https://ui-avatars.com/api/?name=${formData.name}`} className="w-28 h-28 rounded-full border-4 border-white dark:border-slate-700 shadow-md" alt="Avatar" />
                                         <button type="button" onClick={randomizeAvatar} className="absolute bottom-0 right-0 p-2 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-transform active:scale-95" title="Generate Random Avatar">
                                             <Camera size={16} />
                                         </button>
                                      </div>
                                      <span className="text-xs text-gray-400">Click icon to randomize</span>
                                  </div>
                              </div>

                              <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bio</label>
                                  <textarea rows={4} value={formData.bio} onChange={e => setFormData({...formData, bio: e.target.value})} className="w-full p-4 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" placeholder="Tell us about yourself..." />
                              </div>

                              <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Skills (Press Enter to add)</label>
                                  <div className="flex flex-wrap gap-2 mb-3">
                                      {formData.skills.map(skill => (
                                          <span key={skill} className="flex items-center gap-1 px-3 py-1 bg-gray-100 dark:bg-slate-700 rounded-lg text-sm text-gray-700 dark:text-gray-200">
                                              {skill}
                                              <button type="button" onClick={() => removeSkill(skill)} className="text-gray-400 hover:text-red-500"><Trash2 size={12} /></button>
                                          </span>
                                      ))}
                                  </div>
                                  <input 
                                    type="text" 
                                    value={newSkill} 
                                    onChange={e => setNewSkill(e.target.value)} 
                                    onKeyDown={handleAddSkill}
                                    placeholder="e.g. Electrical, Painting..." 
                                    className="w-full px-4 py-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" 
                                  />
                              </div>

                              <div className="pt-6 border-t border-gray-200 dark:border-white/10 flex justify-end">
                                  <button disabled={isSaving} type="submit" className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-600/20 hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-70">
                                      {isSaving ? 'Saving...' : <><Save size={18} /> Save Changes</>}
                                  </button>
                              </div>
                          </form>
                      </motion.div>
                  )}

                  {activeTab === 'settings' && (
                      <motion.div 
                        key="settings"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        className="space-y-6"
                      >
                          {/* Appearance */}
                          <div className="glass-card rounded-2xl p-6 border border-white/20 dark:border-white/10">
                              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                                  <Moon size={20} /> Appearance
                              </h3>
                              <div className="flex items-center justify-between py-2">
                                  <span className="text-gray-600 dark:text-gray-300">Dark Mode</span>
                                  <button onClick={toggleTheme} className={`w-14 h-8 rounded-full p-1 transition-colors ${theme === 'dark' ? 'bg-blue-600' : 'bg-gray-300'}`}>
                                      <div className={`w-6 h-6 rounded-full bg-white shadow-sm transform transition-transform ${theme === 'dark' ? 'translate-x-6' : 'translate-x-0'} flex items-center justify-center`}>
                                          {theme === 'dark' ? <Moon size={12} className="text-blue-600"/> : <Sun size={12} className="text-yellow-500"/>}
                                      </div>
                                  </button>
                              </div>
                          </div>

                          {/* Security */}
                          <div className="glass-card rounded-2xl p-6 border border-white/20 dark:border-white/10">
                              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                                  <Shield size={20} /> Security & Account
                              </h3>
                              <div className="space-y-3">
                                  <button className="w-full flex items-center justify-between p-4 bg-gray-50 dark:bg-black/20 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left">
                                      <span className="font-medium text-gray-700 dark:text-gray-200">Change Password</span>
                                      <Lock size={16} className="text-gray-400" />
                                  </button>
                                  <button className="w-full flex items-center justify-between p-4 bg-red-50 dark:bg-red-900/10 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors text-left group">
                                      <span className="font-medium text-red-600 dark:text-red-400">Delete Account</span>
                                      <Trash2 size={16} className="text-red-400 group-hover:text-red-600" />
                                  </button>
                              </div>
                          </div>
                      </motion.div>
                  )}
              </AnimatePresence>
          </div>
      </div>
    </div>
  );
};