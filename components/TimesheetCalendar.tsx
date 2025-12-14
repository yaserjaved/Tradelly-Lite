import React, { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Clock, Plus, X, Calendar as CalendarIcon, Bell, MapPin, Users, Flag, Check } from 'lucide-react';
import { TimeEntry, CalendarEvent, CalendarReminder } from '../types';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import clsx from 'clsx';

interface TimesheetCalendarProps {
  entries: TimeEntry[];
  onAddEntry: (entry: { date: string; startTime: string; endTime: string; note?: string }) => void;
  onDeleteEntry: (entryId: string) => void;
}

type ActionType = 'time' | 'event' | 'reminder' | null;

export const TimesheetCalendar: React.FC<TimesheetCalendarProps> = ({
  entries,
  onAddEntry,
  onDeleteEntry
}) => {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [actionType, setActionType] = useState<ActionType>(null);

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [reminders, setReminders] = useState<CalendarReminder[]>([]);

  const [eventForm, setEventForm] = useState({
    title: '', description: '', start_time: '', end_time: '', all_day: false,
    location: '', color: '#3b82f6', alert_minutes_before: [15]
  });

  const [reminderForm, setReminderForm] = useState({
    title: '', notes: '', due_date: '', priority: 'NONE' as const,
    list_name: 'Personal', alert_time: '', is_flagged: false
  });

  const [timeForm, setTimeForm] = useState({
    startTime: '09:00', endTime: '17:00', note: ''
  });

  useEffect(() => {
    if (!user?.team_id) return;

    loadEvents();
    loadReminders();

    const eventsSub = api.subscribeToCalendarEvents(user.team_id, setEvents);
    const remindersSub = api.subscribeToCalendarReminders(user.team_id, setReminders);

    return () => {
      api.unsubscribe(eventsSub);
      api.unsubscribe(remindersSub);
    };
  }, [user?.team_id]);

  const loadEvents = async () => {
    if (!user?.team_id) return;
    const evts = await api.getCalendarEvents(user.team_id);
    setEvents(evts);
  };

  const loadReminders = async () => {
    if (!user?.team_id) return;
    const rmds = await api.getCalendarReminders(user.team_id);
    setReminders(rmds);
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getEntriesForDay = (day: Date) => {
    return entries.filter(e => isSameDay(new Date(e.start_time), day) && e.end_time);
  };

  const getEventsForDay = (day: Date) => {
    return events.filter(e => {
      const eventDate = new Date(e.start_time);
      return isSameDay(eventDate, day) && !e.is_cancelled;
    });
  };

  const getRemindersForDay = (day: Date) => {
    return reminders.filter(r => {
      if (!r.due_date) return false;
      return isSameDay(new Date(r.due_date), day) && !r.is_completed;
    });
  };

  const getTotalHoursForDay = (day: Date) => {
    const dayEntries = getEntriesForDay(day);
    const minutes = dayEntries.reduce((acc, e) => acc + (e.duration_minutes || 0), 0);
    return Math.round(minutes / 60 * 10) / 10;
  };

  const isToday = (day: Date) => isSameDay(day, new Date());

  const handleDayClick = (day: Date) => {
    if (!isSameMonth(day, currentMonth)) return;
    setSelectedDate(day);
    setShowActionMenu(true);
    setActionType(null);
  };

  const handleAddTimeEntry = async () => {
    if (!selectedDate) return;

    onAddEntry({
      date: format(selectedDate, 'yyyy-MM-dd'),
      startTime: timeForm.startTime,
      endTime: timeForm.endTime,
      note: timeForm.note || undefined
    });

    closeModals();
  };

  const handleAddEvent = async () => {
    if (!selectedDate || !user?.team_id) return;

    const startDateTime = eventForm.all_day
      ? new Date(format(selectedDate, 'yyyy-MM-dd') + 'T00:00:00')
      : new Date(format(selectedDate, 'yyyy-MM-dd') + 'T' + eventForm.start_time);

    const endDateTime = eventForm.all_day
      ? new Date(format(selectedDate, 'yyyy-MM-dd') + 'T23:59:59')
      : new Date(format(selectedDate, 'yyyy-MM-dd') + 'T' + eventForm.end_time);

    await api.createCalendarEvent({
      team_id: user.team_id,
      user_id: user.id,
      title: eventForm.title,
      description: eventForm.description,
      start_time: startDateTime.toISOString(),
      end_time: endDateTime.toISOString(),
      all_day: eventForm.all_day,
      location: eventForm.location,
      color: eventForm.color,
      repeat_rule: 'NONE',
      alert_minutes_before: eventForm.alert_minutes_before,
      attendees: [],
      is_cancelled: false
    });

    closeModals();
  };

  const handleAddReminder = async () => {
    if (!selectedDate || !user?.team_id) return;

    const dueDateTime = reminderForm.due_date
      ? new Date(format(selectedDate, 'yyyy-MM-dd') + 'T' + reminderForm.due_date)
      : undefined;

    const alertDateTime = reminderForm.alert_time
      ? new Date(format(selectedDate, 'yyyy-MM-dd') + 'T' + reminderForm.alert_time)
      : undefined;

    await api.createCalendarReminder({
      team_id: user.team_id,
      user_id: user.id,
      title: reminderForm.title,
      notes: reminderForm.notes,
      due_date: dueDateTime?.toISOString(),
      priority: reminderForm.priority,
      is_completed: false,
      list_name: reminderForm.list_name,
      repeat_rule: 'NONE',
      alert_time: alertDateTime?.toISOString(),
      is_flagged: reminderForm.is_flagged,
      tags: []
    });

    closeModals();
  };

  const closeModals = () => {
    setShowActionMenu(false);
    setActionType(null);
    setSelectedDate(null);
    setTimeForm({ startTime: '09:00', endTime: '17:00', note: '' });
    setEventForm({
      title: '', description: '', start_time: '09:00', end_time: '17:00', all_day: false,
      location: '', color: '#3b82f6', alert_minutes_before: [15]
    });
    setReminderForm({
      title: '', notes: '', due_date: '', priority: 'NONE',
      list_name: 'Personal', alert_time: '', is_flagged: false
    });
  };

  const handleCompleteReminder = async (reminderId: string) => {
    await api.completeReminder(reminderId);
  };

  return (
    <>
      <div className="bg-white dark:bg-slate-800/50 rounded-3xl overflow-hidden border border-gray-200/50 dark:border-white/10 shadow-sm">
        <div className="p-4 sm:p-6 border-b border-gray-200/50 dark:border-white/10 bg-gradient-to-b from-gray-50/50 to-transparent dark:from-slate-900/30">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
              {format(currentMonth, 'MMMM yyyy')}
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 transition-all flex items-center justify-center active:scale-95"
              >
                <ChevronLeft className="w-5 h-5 text-gray-700 dark:text-gray-300" />
              </button>
              <button
                onClick={() => setCurrentMonth(new Date())}
                className="px-4 h-10 rounded-full bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 transition-all text-sm font-semibold text-gray-700 dark:text-gray-300 active:scale-95"
              >
                Today
              </button>
              <button
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 transition-all flex items-center justify-center active:scale-95"
              >
                <ChevronRight className="w-5 h-5 text-gray-700 dark:text-gray-300" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
              <div key={idx} className="text-center text-xs font-bold text-gray-500 dark:text-gray-400 py-2 uppercase tracking-wider">
                {day}
              </div>
            ))}
          </div>
        </div>

        <div className="p-2 sm:p-4">
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {days.map((day, idx) => {
              const totalHours = getTotalHoursForDay(day);
              const today = isToday(day);
              const currentMonthDay = isSameMonth(day, currentMonth);
              const dayEvents = getEventsForDay(day);
              const dayReminders = getRemindersForDay(day);
              const hasItems = totalHours > 0 || dayEvents.length > 0 || dayReminders.length > 0;

              return (
                <button
                  key={idx}
                  onClick={() => handleDayClick(day)}
                  className={clsx(
                    "min-h-[80px] sm:min-h-[100px] p-2 rounded-2xl transition-all relative group",
                    "flex flex-col items-start",
                    currentMonthDay
                      ? "bg-gray-50/50 dark:bg-slate-900/30 hover:bg-gray-100 dark:hover:bg-slate-900/50"
                      : "bg-transparent opacity-30",
                    today && "ring-2 ring-blue-500 dark:ring-blue-400 bg-blue-50/50 dark:bg-blue-900/20"
                  )}
                  disabled={!currentMonthDay}
                >
                  <div className={clsx(
                    "w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold mb-1",
                    today
                      ? "bg-blue-500 text-white"
                      : "text-gray-700 dark:text-gray-300"
                  )}>
                    {format(day, 'd')}
                  </div>

                  {currentMonthDay && hasItems && (
                    <div className="w-full space-y-1">
                      {totalHours > 0 && (
                        <div className="flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                          <Clock className="w-3 h-3" />
                          <span>{totalHours}h</span>
                        </div>
                      )}

                      {dayEvents.slice(0, 2).map(event => (
                        <div
                          key={event.id}
                          className="text-[10px] px-1.5 py-0.5 rounded truncate font-medium"
                          style={{ backgroundColor: event.color + '20', color: event.color }}
                        >
                          {event.title}
                        </div>
                      ))}

                      {dayReminders.slice(0, 1).map(reminder => (
                        <div
                          key={reminder.id}
                          className="text-[10px] px-1.5 py-0.5 rounded truncate font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 flex items-center gap-1"
                        >
                          <Bell className="w-2.5 h-2.5" />
                          <span className="truncate">{reminder.title}</span>
                        </div>
                      ))}

                      {(dayEvents.length > 2 || dayReminders.length > 1) && (
                        <div className="text-[9px] text-gray-500 dark:text-gray-400 font-medium">
                          +{dayEvents.length + dayReminders.length - 3} more
                        </div>
                      )}
                    </div>
                  )}

                  {currentMonthDay && !hasItems && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Plus className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {showActionMenu && selectedDate && !actionType && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4" onClick={closeModals}>
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {format(selectedDate, 'MMMM d, yyyy')}
              </h3>
              <button onClick={closeModals} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center">
                <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>

            <button
              onClick={() => setActionType('time')}
              className="w-full p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-all flex items-center gap-3 group"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Clock className="w-6 h-6 text-white" />
              </div>
              <div className="text-left">
                <div className="font-semibold text-gray-900 dark:text-white">Time Entry</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Track work hours</div>
              </div>
            </button>

            <button
              onClick={() => setActionType('event')}
              className="w-full p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 transition-all flex items-center gap-3 group"
            >
              <div className="w-12 h-12 rounded-xl bg-green-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <CalendarIcon className="w-6 h-6 text-white" />
              </div>
              <div className="text-left">
                <div className="font-semibold text-gray-900 dark:text-white">Event</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Schedule an event</div>
              </div>
            </button>

            <button
              onClick={() => setActionType('reminder')}
              className="w-full p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-all flex items-center gap-3 group"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Bell className="w-6 h-6 text-white" />
              </div>
              <div className="text-left">
                <div className="font-semibold text-gray-900 dark:text-white">Reminder</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Set a reminder</div>
              </div>
            </button>
          </div>
        </div>
      )}

      {actionType === 'time' && selectedDate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4" onClick={closeModals}>
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add Time Entry</h3>
              <button onClick={closeModals} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Start Time</label>
                <input
                  type="time"
                  value={timeForm.startTime}
                  onChange={(e) => setTimeForm({...timeForm, startTime: e.target.value})}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">End Time</label>
                <input
                  type="time"
                  value={timeForm.endTime}
                  onChange={(e) => setTimeForm({...timeForm, endTime: e.target.value})}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Note (Optional)</label>
                <textarea
                  value={timeForm.note}
                  onChange={(e) => setTimeForm({...timeForm, note: e.target.value})}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                  placeholder="Add a note..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={closeModals}
                  className="flex-1 px-4 py-3 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-300 dark:hover:bg-slate-600 transition-colors font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddTimeEntry}
                  className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors font-semibold"
                >
                  Add Entry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {actionType === 'event' && selectedDate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4 overflow-y-auto" onClick={closeModals}>
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-4 sm:p-6 my-4 sm:my-8 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add Event</h3>
              <button onClick={closeModals} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <input
                  type="text"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({...eventForm, title: e.target.value})}
                  placeholder="Event title"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-green-500 outline-none font-semibold"
                />
              </div>

              <div>
                <textarea
                  value={eventForm.description}
                  onChange={(e) => setEventForm({...eventForm, description: e.target.value})}
                  rows={2}
                  placeholder="Description (optional)"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-green-500 outline-none resize-none text-sm"
                />
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="all-day"
                  checked={eventForm.all_day}
                  onChange={(e) => setEventForm({...eventForm, all_day: e.target.checked})}
                  className="w-5 h-5 rounded border-gray-300 text-green-500 focus:ring-green-500"
                />
                <label htmlFor="all-day" className="text-sm font-medium text-gray-700 dark:text-gray-300">All day</label>
              </div>

              {!eventForm.all_day && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Start</label>
                    <input
                      type="time"
                      value={eventForm.start_time}
                      onChange={(e) => setEventForm({...eventForm, start_time: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-green-500 outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">End</label>
                    <input
                      type="time"
                      value={eventForm.end_time}
                      onChange={(e) => setEventForm({...eventForm, end_time: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-green-500 outline-none text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={eventForm.location}
                  onChange={(e) => setEventForm({...eventForm, location: e.target.value})}
                  placeholder="Location (optional)"
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-green-500 outline-none text-sm"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={closeModals}
                  className="flex-1 px-4 py-3 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-300 dark:hover:bg-slate-600 transition-colors font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddEvent}
                  disabled={!eventForm.title}
                  className="flex-1 px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add Event
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {actionType === 'reminder' && selectedDate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4 overflow-y-auto" onClick={closeModals}>
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-4 sm:p-6 my-4 sm:my-8 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add Reminder</h3>
              <button onClick={closeModals} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <input
                  type="text"
                  value={reminderForm.title}
                  onChange={(e) => setReminderForm({...reminderForm, title: e.target.value})}
                  placeholder="Reminder title"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none font-semibold"
                />
              </div>

              <div>
                <textarea
                  value={reminderForm.notes}
                  onChange={(e) => setReminderForm({...reminderForm, notes: e.target.value})}
                  rows={2}
                  placeholder="Notes (optional)"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none resize-none text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Due Time</label>
                <input
                  type="time"
                  value={reminderForm.due_date}
                  onChange={(e) => setReminderForm({...reminderForm, due_date: e.target.value})}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-white/10 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Priority</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['NONE', 'LOW', 'MEDIUM', 'HIGH'] as const).map(p => (
                    <button
                      key={p}
                      onClick={() => setReminderForm({...reminderForm, priority: p})}
                      className={clsx(
                        "px-3 py-2 rounded-xl font-medium text-sm transition-all",
                        reminderForm.priority === p
                          ? "bg-amber-500 text-white"
                          : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300"
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="flagged"
                  checked={reminderForm.is_flagged}
                  onChange={(e) => setReminderForm({...reminderForm, is_flagged: e.target.checked})}
                  className="w-5 h-5 rounded border-gray-300 text-amber-500 focus:ring-amber-500"
                />
                <label htmlFor="flagged" className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  <Flag className="w-4 h-4" /> Flag as important
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={closeModals}
                  className="flex-1 px-4 py-3 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-300 dark:hover:bg-slate-600 transition-colors font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddReminder}
                  disabled={!reminderForm.title}
                  className="flex-1 px-4 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add Reminder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
