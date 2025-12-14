import React, { useEffect, useState } from 'react';
import { Bell, X, Clock, Calendar, CheckCircle } from 'lucide-react';
import { CalendarNotification } from '../types';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';

export const CalendarNotifications: React.FC = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<CalendarNotification[]>([]);

  useEffect(() => {
    if (!user?.id) return;

    loadNotifications();

    const interval = setInterval(loadNotifications, 30000);

    const notifSub = api.subscribeToCalendarNotifications(user.id, setNotifications);

    return () => {
      clearInterval(interval);
      api.unsubscribe(notifSub);
    };
  }, [user?.id]);

  const loadNotifications = async () => {
    if (!user?.id) return;
    const notifs = await api.getCalendarNotifications(user.id);
    setNotifications(notifs.filter(n => !n.is_dismissed));
  };

  const handleDismiss = async (notificationId: string) => {
    await api.dismissNotification(notificationId);
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
  };

  const handleMarkAsRead = async (notificationId: string) => {
    await api.markNotificationAsRead(notificationId);
    setNotifications(prev =>
      prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
    );
  };

  if (notifications.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] w-full max-w-sm space-y-2 pointer-events-none">
      <AnimatePresence>
        {notifications.slice(0, 3).map((notif) => (
          <motion.div
            key={notif.id}
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.95 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="pointer-events-auto"
          >
            <div
              className={`
                bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 p-4
                ${!notif.is_read ? 'ring-2 ring-blue-500 dark:ring-blue-400' : ''}
              `}
            >
              <div className="flex items-start gap-3">
                <div className={`
                  w-10 h-10 rounded-xl flex items-center justify-center shrink-0
                  ${notif.type === 'EVENT_ALERT' ? 'bg-green-100 dark:bg-green-900/30' : 'bg-amber-100 dark:bg-amber-900/30'}
                `}>
                  {notif.type === 'EVENT_ALERT' ? (
                    <Calendar className={`w-5 h-5 ${notif.type === 'EVENT_ALERT' ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`} />
                  ) : (
                    <Bell className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="font-semibold text-gray-900 dark:text-white text-sm line-clamp-1">
                      {notif.title}
                    </h4>
                    <button
                      onClick={() => handleDismiss(notif.id)}
                      className="shrink-0 w-6 h-6 rounded-full bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
                    >
                      <X className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                    </button>
                  </div>

                  {notif.message && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-2">
                      {notif.message}
                    </p>
                  )}

                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <Clock className="w-3 h-3" />
                    <span>{format(new Date(notif.scheduled_time), 'MMM d, h:mm a')}</span>
                  </div>

                  {!notif.is_read && (
                    <button
                      onClick={() => handleMarkAsRead(notif.id)}
                      className="mt-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1"
                    >
                      <CheckCircle className="w-3 h-3" />
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {notifications.length > 3 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center text-sm text-gray-600 dark:text-gray-400 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-xl p-2 pointer-events-auto"
        >
          +{notifications.length - 3} more notifications
        </motion.div>
      )}
    </div>
  );
};
