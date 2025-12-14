import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLiveAssistant } from '../hooks/useLiveAssistant';
import { Mic, X, Sparkles, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';

export const AiAssistant: React.FC = () => {
  const { user } = useAuth();
  const { connect, disconnect, connected, isTalking, volume } = useLiveAssistant(user);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const handleToggle = async () => {
    if (!isExpanded) {
      setIsExpanded(true);
      setIsConnecting(true);
      await connect();
      setIsConnecting(false);
    } else {
      disconnect();
      setIsExpanded(false);
    }
  };

  if (!user) return null;

  return (
    <div className="fixed bottom-24 lg:bottom-8 right-4 lg:right-8 z-50 flex flex-col items-end">
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            className="mb-4 glass-card p-6 rounded-3xl w-72 sm:w-80 shadow-2xl border border-blue-500/30 flex flex-col items-center justify-center relative overflow-hidden"
          >
            {/* Visualizer Background */}
            <div className="absolute inset-0 bg-gradient-to-b from-blue-900/20 to-purple-900/20 pointer-events-none" />
            
            <div className="relative z-10 w-full flex flex-col items-center">
              <div className="w-24 h-24 rounded-full bg-black/10 dark:bg-white/5 flex items-center justify-center mb-6 relative">
                 {/* Ring Visualizer */}
                 {connected && (
                   <>
                     <motion.div 
                       animate={{ scale: 1 + volume * 0.5 }} 
                       className="absolute inset-0 rounded-full border-2 border-blue-400 opacity-50"
                     />
                     <motion.div 
                       animate={{ scale: 1 + volume }} 
                       className="absolute inset-0 rounded-full border border-purple-400 opacity-30"
                       transition={{ type: "spring", stiffness: 300, damping: 20 }}
                     />
                   </>
                 )}
                 <div className={clsx("w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-colors", isTalking ? "bg-blue-500 shadow-blue-500/50" : "bg-gradient-to-br from-blue-600 to-indigo-600")}>
                    {isConnecting ? (
                        <Loader2 className="animate-spin text-white" size={32} />
                    ) : (
                        <Mic className="text-white" size={32} />
                    )}
                 </div>
              </div>
              
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                {isConnecting ? 'Connecting...' : isTalking ? 'Tradelly AI Speaking...' : 'Listening...'}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 text-center px-4">
                Ask me to create jobs or list your tasks.
              </p>
            </div>

            <button 
              onClick={handleToggle}
              className="absolute top-4 right-4 text-gray-400 hover:text-red-500 transition-colors"
            >
              <X size={20} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleToggle}
        className={clsx(
          "w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all",
          isExpanded ? "bg-red-500 text-white rotate-45" : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
        )}
      >
        {isExpanded ? <PlusIconAsX /> : <Sparkles size={24} />}
      </motion.button>
    </div>
  );
};

const PlusIconAsX = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  </svg>
);