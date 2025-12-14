import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { TimeEntry, User } from '../types';
import { useAuth } from '../context/AuthContext';
import { BarChart, Bar, XAxis, ResponsiveContainer, Tooltip, Cell } from 'recharts';
import { TimesheetCalendar } from '../components/TimesheetCalendar';

export const Timesheets: React.FC = () => {
  const { user } = useAuth();
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    if (!user?.team_id) return;

    Promise.all([api.getTimeEntries(user.team_id), api.getUsers(user.team_id)]).then(([e, u]) => {
      setEntries(e);
      setUsers(u);
    });

    const entriesSub = api.subscribeToTimeEntries(user.team_id, setEntries);
    const membersSub = api.subscribeToTeamMembers(user.team_id, setUsers);

    return () => {
      api.unsubscribe(entriesSub);
      api.unsubscribe(membersSub);
    };
  }, [user?.id, user?.team_id]);

  const handleAddEntry = async (entryData: { date: string; startTime: string; endTime: string; note?: string }) => {
    if (!user?.team_id) return;

    const startDateTime = new Date(`${entryData.date}T${entryData.startTime}`);
    const endDateTime = new Date(`${entryData.date}T${entryData.endTime}`);
    const duration = Math.floor((endDateTime.getTime() - startDateTime.getTime()) / 60000);

    const entry = await api.createTimeEntry({
      team_id: user.team_id,
      user_id: user.id,
      start_time: startDateTime.toISOString(),
      job_id: null,
      note: entryData.note,
    });

    await api.updateTimeEntry(entry.id, {
      end_time: endDateTime.toISOString(),
      duration_minutes: duration,
    });
  };

  const handleDeleteEntry = async (entryId: string) => {
    await api.deleteTimeEntry(entryId);
  };

  const getChartData = (userId: string) => {
    const userEntries = entries.filter(e => e.user_id === userId && e.end_time);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const data = days.map(day => ({ name: day, hours: 0 }));
    userEntries.forEach(entry => {
      data[new Date(entry.start_time).getDay()].hours += (entry.duration_minutes || 0) / 60;
    });
    return data.map(d => ({ ...d, hours: Math.round(d.hours * 10) / 10 }));
  };

  const myEntries = entries.filter(e => e.user_id === user?.id);

  return (
    <div className="space-y-4 sm:space-y-6 px-2 sm:px-0">
      <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Timesheets</h1>

      <TimesheetCalendar
        entries={myEntries}
        onAddEntry={handleAddEntry}
        onDeleteEntry={handleDeleteEntry}
      />

      <div className="grid grid-cols-1 gap-6">
        {users.map(u => {
           const userEntries = entries.filter(e => e.user_id === u.id);
           if (userEntries.length === 0) return null;
           const totalHrs = Math.floor(userEntries.reduce((acc, c) => acc + (c.duration_minutes||0), 0) / 60);

           return (
             <div key={u.id} className="glass-card rounded-2xl overflow-hidden">
               <div className="p-5 flex items-center justify-between border-b border-gray-200/50 dark:border-white/10">
                 <div className="flex items-center gap-3">
                   <img src={u.avatar} className="w-10 h-10 rounded-full" alt="" />
                   <div>
                     <h3 className="font-bold text-gray-900 dark:text-white">{u.name}</h3>
                     <p className="text-xs text-gray-500 dark:text-gray-400">{u.team_role}</p>
                   </div>
                 </div>
                 <div className="text-right">
                    <p className="text-xs text-gray-500 dark:text-gray-400">Total Hours</p>
                    <p className="text-xl font-bold text-blue-600 dark:text-blue-400">{totalHrs}h</p>
                 </div>
               </div>

               <div className="p-5 h-40 bg-gray-50/30 dark:bg-black/20">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getChartData(u.id)}>
                      <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} stroke="#9ca3af" />
                      <Tooltip
                        contentStyle={{ borderRadius: '12px', background: 'rgba(0,0,0,0.8)', border: 'none', color: '#fff' }}
                        cursor={{ fill: 'rgba(255,255,255,0.1)' }}
                      />
                      <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
                        {getChartData(u.id).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.hours > 0 ? '#3b82f6' : 'rgba(59, 130, 246, 0.2)'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
               </div>
             </div>
           );
        })}
      </div>
    </div>
  );
};