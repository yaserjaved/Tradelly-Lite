import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Briefcase, Users, Clock, LogOut, LayoutDashboard, Archive, UserCircle, Sun, Moon, Shield, Settings, MessageSquare, Trash2, Mail,
  FileText, ShoppingCart, Receipt, Calculator, ChevronDown, ChevronRight, Menu, X
} from 'lucide-react';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { supabase } from '../services/supabase';
import { CalendarNotifications } from './CalendarNotifications';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [unreadDirectMessages, setUnreadDirectMessages] = useState(0);
  const [accountingExpanded, setAccountingExpanded] = useState(false);
  const [messagesExpanded, setMessagesExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [messagesPopupOpen, setMessagesPopupOpen] = useState(false);
  const [accountingModules, setAccountingModules] = useState({
    quotations: true,
    sales_orders: true,
    invoices: true,
  });

  const isSuperAdmin = user?.role === 'PLATFORM_ADMIN';
  const isTeamOwner = user?.team_role === 'OWNER';
  const isTeamLeader = user?.team_role === 'LEADER';

  useEffect(() => {
    if (!user?.id) return;

    const loadUnreadCount = async () => {
      const count = await api.getUnreadMessageCount(user.id);
      setUnreadDirectMessages(count);
    };

    loadUnreadCount();
    const interval = setInterval(loadUnreadCount, 5000);

    return () => clearInterval(interval);
  }, [user?.id]);

  useEffect(() => {
    if (!user?.team_id || isSuperAdmin) return;

    const loadAccountingModules = async () => {
      const { data } = await supabase
        .from('accounting_settings')
        .select('modules_enabled')
        .eq('team_id', user.team_id)
        .maybeSingle();

      if (data && data.modules_enabled) {
        setAccountingModules(data.modules_enabled);
      }
    };

    loadAccountingModules();

    const channel = supabase
      .channel('accounting_settings_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'accounting_settings',
          filter: `team_id=eq.${user.team_id}`,
        },
        (payload) => {
          if (payload.new && payload.new.modules_enabled) {
            setAccountingModules(payload.new.modules_enabled);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.team_id, isSuperAdmin]);

  let navItems = [];

  if (isSuperAdmin) {
    navItems = [
        { label: 'Admin Dashboard', path: '/', icon: Shield },
        { label: 'Profile', path: '/profile', icon: UserCircle },
    ];
  } else {
    navItems = [
        { label: 'Board', path: '/', icon: LayoutDashboard },
        { label: 'Customers', path: '/customers', icon: Users },
        { label: 'Timesheets', path: '/timesheets', icon: Clock },
        { label: 'Archive', path: '/archive', icon: Archive },
        { label: 'Trash', path: '/trash', icon: Trash2 },
        { label: 'Profile', path: '/profile', icon: UserCircle },
    ];
  }

  const messagesItems = [
    { label: 'Team Chat', path: '/team-chat', icon: MessageSquare },
    { label: 'Direct Messages', path: '/direct-messages', icon: Mail },
  ];

  const allAccountingItems = [
    { label: 'Dashboard', path: '/accounting-dashboard', icon: Calculator },
    { label: 'Quotations', path: '/quotations', icon: FileText, enabled: accountingModules.quotations },
    { label: 'Sales Orders', path: '/sales-orders', icon: ShoppingCart, enabled: accountingModules.sales_orders },
    { label: 'Invoices', path: '/invoices', icon: Receipt, enabled: accountingModules.invoices },
    { label: 'Settings', path: '/accounting-settings', icon: Settings },
  ];

  const accountingItems = allAccountingItems.filter(item => item.enabled !== false);

  const isMessagesActive = messagesItems.some(item => location.pathname === item.path);
  const isAccountingActive = accountingItems.some(item => location.pathname === item.path);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const SidebarContent = () => (
    <>
      <div className="p-6 flex items-center gap-3">
        {isSuperAdmin ? (
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg bg-blue-600 shadow-blue-600/30">
            <Shield className="w-6 h-6 text-white" />
          </div>
        ) : (
          <img src="/tradelly.png" alt="Tradelly" className="w-10 h-10 rounded-xl object-cover shadow-lg" />
        )}
        <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-gray-800 to-gray-600 dark:from-white dark:to-gray-400">
          {isSuperAdmin ? 'Admin Panel' : 'Tradelly'}
        </span>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {navItems.slice(0, 1).map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;

          return (
            <Link
              key={item.path}
              to={item.path}
              className={clsx(
                "flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 relative",
                isActive
                  ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 shadow-sm border border-transparent dark:border-blue-500/10"
                  : "text-gray-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"
              )}
            >
              <Icon size={20} className={isActive ? "text-blue-600 dark:text-blue-400" : "opacity-70"} />
              {item.label}
            </Link>
          );
        })}

        {!isSuperAdmin && (
          <>
            <div className="space-y-1">
              <button
                onClick={() => setMessagesExpanded(!messagesExpanded)}
                className={clsx(
                  "w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 relative",
                  isMessagesActive
                    ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 shadow-sm border border-transparent dark:border-blue-500/10"
                    : "text-gray-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"
                )}
              >
                <MessageSquare size={20} className={isMessagesActive ? "text-blue-600 dark:text-blue-400" : "opacity-70"} />
                Messages
                {unreadDirectMessages > 0 && (
                  <span className="w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold">
                    {unreadDirectMessages > 9 ? '9+' : unreadDirectMessages}
                  </span>
                )}
                {messagesExpanded ? <ChevronDown size={16} className="ml-auto" /> : <ChevronRight size={16} className="ml-auto" />}
              </button>

              <AnimatePresence>
                {messagesExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden space-y-1 pl-4"
                  >
                    {messagesItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path;
                      const showBadge = item.path === '/direct-messages' && unreadDirectMessages > 0;

                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          className={clsx(
                            "flex items-center gap-3 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200 relative",
                            isActive
                              ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400"
                              : "text-gray-500 dark:text-slate-500 hover:bg-black/5 dark:hover:bg-white/5"
                          )}
                        >
                          <Icon size={18} className={isActive ? "text-blue-600 dark:text-blue-400" : "opacity-70"} />
                          {item.label}
                          {showBadge && (
                            <span className="ml-auto w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold">
                              {unreadDirectMessages > 9 ? '9+' : unreadDirectMessages}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="space-y-1">
              <button
                onClick={() => setAccountingExpanded(!accountingExpanded)}
                className={clsx(
                  "w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200",
                  isAccountingActive
                    ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 shadow-sm border border-transparent dark:border-blue-500/10"
                    : "text-gray-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"
                )}
              >
                <Calculator size={20} className={isAccountingActive ? "text-blue-600 dark:text-blue-400" : "opacity-70"} />
                Accounting
                {accountingExpanded ? <ChevronDown size={16} className="ml-auto" /> : <ChevronRight size={16} className="ml-auto" />}
              </button>

              <AnimatePresence>
                {accountingExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden space-y-1 pl-4"
                  >
                    {accountingItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path;

                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          className={clsx(
                            "flex items-center gap-3 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200",
                            isActive
                              ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400"
                              : "text-gray-500 dark:text-slate-500 hover:bg-black/5 dark:hover:bg-white/5"
                          )}
                        >
                          <Icon size={18} className={isActive ? "text-blue-600 dark:text-blue-400" : "opacity-70"} />
                          {item.label}
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        )}

        {navItems.slice(1).map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;

          return (
            <Link
              key={item.path}
              to={item.path}
              className={clsx(
                "flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 relative",
                isActive
                  ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 shadow-sm border border-transparent dark:border-blue-500/10"
                  : "text-gray-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"
              )}
            >
              <Icon size={20} className={isActive ? "text-blue-600 dark:text-blue-400" : "opacity-70"} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 mt-auto border-t border-gray-200/50 dark:border-white/5 space-y-2">
        <div className="flex items-center justify-between p-2 rounded-lg bg-black/5 dark:bg-white/5">
          <div className="flex items-center gap-2 overflow-hidden">
            <img src={user?.avatar} alt="" className="w-8 h-8 rounded-full bg-gray-300" />
            <div className="text-xs truncate">
              <p className="font-bold text-gray-900 dark:text-white">{user?.name}</p>
              <p className="text-gray-500 dark:text-slate-400">{user?.role === 'PLATFORM_ADMIN' ? 'Super Admin' : user?.team_role}</p>
            </div>
          </div>
          <button onClick={toggleTheme} className="text-gray-500 hover:text-blue-500">
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
        <button onClick={logout} className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded-lg transition-colors">
          <LogOut size={14} /> Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-gray-100 dark:bg-[#0B1120] transition-colors duration-300">

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 m-4 rounded-2xl glass border border-white/20 dark:border-white/5 transition-all duration-300 z-50">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="lg:hidden fixed left-0 top-0 bottom-0 w-72 glass border-r border-white/20 dark:border-white/10 z-50 flex flex-col"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 glass border-b border-white/20 dark:border-white/10 flex items-center justify-between px-4 z-40">
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
        >
          <Menu size={24} className="text-gray-700 dark:text-gray-300" />
        </button>
        <div className="flex items-center gap-2">
          {isSuperAdmin ? (
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shadow-lg bg-blue-600 shadow-blue-600/30">
              <Shield className="w-5 h-5 text-white" />
            </div>
          ) : (
            <img src="/tradelly.png" alt="Tradelly" className="w-8 h-8 rounded-lg object-cover" />
          )}
          <span className="font-bold text-gray-900 dark:text-white">
            {isSuperAdmin ? 'Admin' : 'Tradelly'}
          </span>
        </div>
        <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
          {theme === 'dark' ? <Sun size={20} className="text-gray-700 dark:text-gray-300" /> : <Moon size={20} className="text-gray-700 dark:text-gray-300" />}
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        <main className="flex-1 overflow-y-auto overflow-x-hidden pt-20 lg:pt-0 p-4 lg:p-6 pb-24 lg:pb-6 relative" style={{ WebkitOverflowScrolling: 'touch', scrollBehavior: 'smooth' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="max-w-7xl mx-auto h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-4 left-4 right-4 h-14 glass rounded-2xl flex justify-around items-center z-30 shadow-2xl border border-white/20 dark:border-white/10">
          {/* Board */}
          <Link
            to="/"
            className={clsx(
              "flex flex-col items-center justify-center w-full h-full transition-all relative",
              location.pathname === '/' ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-slate-500"
            )}
          >
            <div className={clsx("p-1.5 rounded-xl transition-all", location.pathname === '/' && "bg-blue-600/10 dark:bg-blue-500/20")}>
              <LayoutDashboard size={20} strokeWidth={location.pathname === '/' ? 2.5 : 2} />
            </div>
          </Link>

          {/* Customers */}
          <Link
            to="/customers"
            className={clsx(
              "flex flex-col items-center justify-center w-full h-full transition-all relative",
              location.pathname === '/customers' ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-slate-500"
            )}
          >
            <div className={clsx("p-1.5 rounded-xl transition-all", location.pathname === '/customers' && "bg-blue-600/10 dark:bg-blue-500/20")}>
              <Users size={20} strokeWidth={location.pathname === '/customers' ? 2.5 : 2} />
            </div>
          </Link>

          {/* Timesheets */}
          <Link
            to="/timesheets"
            className={clsx(
              "flex flex-col items-center justify-center w-full h-full transition-all relative",
              location.pathname === '/timesheets' ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-slate-500"
            )}
          >
            <div className={clsx("p-1.5 rounded-xl transition-all", location.pathname === '/timesheets' && "bg-blue-600/10 dark:bg-blue-500/20")}>
              <Clock size={20} strokeWidth={location.pathname === '/timesheets' ? 2.5 : 2} />
            </div>
          </Link>

          {/* Messages with popup */}
          <div className="relative w-full h-full">
            <button
              onClick={() => setMessagesPopupOpen(!messagesPopupOpen)}
              className={clsx(
                "flex flex-col items-center justify-center w-full h-full transition-all relative",
                (location.pathname === '/direct-messages' || location.pathname === '/team-chat') ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-slate-500"
              )}
            >
              <div className={clsx("p-1.5 rounded-xl transition-all", (location.pathname === '/direct-messages' || location.pathname === '/team-chat') && "bg-blue-600/10 dark:bg-blue-500/20")}>
                <MessageSquare size={20} strokeWidth={(location.pathname === '/direct-messages' || location.pathname === '/team-chat') ? 2.5 : 2} />
              </div>
              {unreadDirectMessages > 0 && (
                <span className="absolute top-0 right-1/4 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {unreadDirectMessages > 9 ? '9+' : unreadDirectMessages}
                </span>
              )}
            </button>

            <AnimatePresence>
              {messagesPopupOpen && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-40"
                    onClick={() => setMessagesPopupOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.9 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-48 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden z-50"
                  >
                    <Link
                      to="/team-chat"
                      onClick={() => setMessagesPopupOpen(false)}
                      className={clsx(
                        "flex items-center gap-3 px-4 py-3 transition-colors",
                        location.pathname === '/team-chat'
                          ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                          : "hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300"
                      )}
                    >
                      <MessageSquare size={18} />
                      <span className="font-medium text-sm">Team Chat</span>
                    </Link>
                    <Link
                      to="/direct-messages"
                      onClick={() => setMessagesPopupOpen(false)}
                      className={clsx(
                        "flex items-center gap-3 px-4 py-3 transition-colors border-t border-gray-100 dark:border-white/5",
                        location.pathname === '/direct-messages'
                          ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                          : "hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300"
                      )}
                    >
                      <Mail size={18} />
                      <span className="font-medium text-sm">Direct Messages</span>
                      {unreadDirectMessages > 0 && (
                        <span className="ml-auto w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold">
                          {unreadDirectMessages > 9 ? '9+' : unreadDirectMessages}
                        </span>
                      )}
                    </Link>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          {/* Trash */}
          <Link
            to="/trash"
            className={clsx(
              "flex flex-col items-center justify-center w-full h-full transition-all relative",
              location.pathname === '/trash' ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-slate-500"
            )}
          >
            <div className={clsx("p-1.5 rounded-xl transition-all", location.pathname === '/trash' && "bg-blue-600/10 dark:bg-blue-500/20")}>
              <Trash2 size={20} strokeWidth={location.pathname === '/trash' ? 2.5 : 2} />
            </div>
          </Link>
        </nav>

        {/* Calendar Notifications */}
        <CalendarNotifications />
      </div>
    </div>
  );
};