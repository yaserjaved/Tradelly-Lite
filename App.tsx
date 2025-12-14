import React from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { JobBoard } from './pages/JobBoard';
import { JobDetail } from './pages/JobDetail';
import { Customers } from './pages/Customers';
import { Timesheets } from './pages/Timesheets';
import { Archive } from './pages/Archive';
import { Trash } from './pages/Trash';
import { Profile } from './pages/Profile';
import { CustomerChat } from './pages/CustomerChat';
import { TeamSettings } from './pages/TeamSettings';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { TeamChat } from './pages/TeamChat';
import { DirectMessages } from './pages/DirectMessages';
import { CustomerDetail } from './pages/CustomerDetail';
import { Quotations } from './pages/Quotations';
import { SalesOrders } from './pages/SalesOrders';
import { Invoices } from './pages/Invoices';
import { AccountingSettings } from './pages/AccountingSettings';
import { AccountingDashboard } from './pages/AccountingDashboard';
import { Clock, Briefcase } from 'lucide-react';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  
  if (loading) return null;
  if (!user) return <Navigate to="/login" />;

  // Case 1: User Registered but NO Team yet (Onboarding)
  if (user.status === 'PENDING' && !user.team_id) {
     return <Navigate to="/signup" replace />;
  }

  // Case 2: User Joined Team but waiting for Approval
  if (user.status === 'PENDING' && user.team_id) {
      return (
          <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-slate-900 p-4">
              <div className="glass-card p-8 rounded-3xl max-w-md text-center">
                  <Clock className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
                  <h1 className="text-2xl font-bold dark:text-white mb-2">Approval Pending</h1>
                  <p className="text-gray-500 dark:text-gray-300 mb-6">
                      You have requested to join a team. Please wait for the Team Admin to approve your request.
                  </p>
                  <button onClick={logout} className="text-red-500 font-bold hover:underline">Sign Out</button>
              </div>
          </div>
      );
  }

  // Case 3: Rejected
  if (user.status === 'REJECTED') {
      return (
          <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-slate-900 p-4">
              <div className="glass-card p-8 rounded-3xl max-w-md text-center">
                  <Briefcase className="w-16 h-16 text-red-500 mx-auto mb-4" />
                  <h1 className="text-2xl font-bold dark:text-white mb-2">Access Denied</h1>
                  <p className="text-gray-500 dark:text-gray-300 mb-6">
                      Your request to join the team was rejected. Please contact the administrator or sign out to create a new team.
                  </p>
                  <button onClick={logout} className="text-red-500 font-bold hover:underline">Sign Out</button>
              </div>
          </div>
      );
  }

  // Super Admin Logic
  if (user.role === 'PLATFORM_ADMIN') {
      return <Layout>{children}</Layout>;
  }

  return <Layout>{children}</Layout>;
};

export default function App() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'PLATFORM_ADMIN';

  return (
    <ThemeProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/chat/:token" element={<CustomerChat />} />
        
        {/* Super Admin Routes */}
        {isSuperAdmin ? (
           <>
             <Route path="/" element={<ProtectedRoute><SuperAdminDashboard /></ProtectedRoute>} />
             <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
             <Route path="*" element={<Navigate to="/" />} />
           </>
        ) : (
           /* Regular User Routes */
           <>
             <Route path="/" element={<ProtectedRoute><JobBoard /></ProtectedRoute>} />
             <Route path="/job/:id" element={<ProtectedRoute><JobDetail /></ProtectedRoute>} />
             <Route path="/team-chat" element={<ProtectedRoute><TeamChat /></ProtectedRoute>} />
             <Route path="/direct-messages" element={<ProtectedRoute><DirectMessages /></ProtectedRoute>} />
             <Route path="/customers" element={<ProtectedRoute><Customers /></ProtectedRoute>} />
             <Route path="/customer/:customerId" element={<ProtectedRoute><CustomerDetail /></ProtectedRoute>} />
             <Route path="/accounting-dashboard" element={<ProtectedRoute><AccountingDashboard /></ProtectedRoute>} />
             <Route path="/quotations" element={<ProtectedRoute><Quotations /></ProtectedRoute>} />
             <Route path="/sales-orders" element={<ProtectedRoute><SalesOrders /></ProtectedRoute>} />
             <Route path="/invoices" element={<ProtectedRoute><Invoices /></ProtectedRoute>} />
             <Route path="/accounting-settings" element={<ProtectedRoute><AccountingSettings /></ProtectedRoute>} />
             <Route path="/timesheets" element={<ProtectedRoute><Timesheets /></ProtectedRoute>} />
             <Route path="/archive" element={<ProtectedRoute><Archive /></ProtectedRoute>} />
             <Route path="/trash" element={<ProtectedRoute><Trash /></ProtectedRoute>} />
             <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
             <Route path="/team-settings" element={<ProtectedRoute><TeamSettings /></ProtectedRoute>} />
           </>
        )}
      </Routes>
    </ThemeProvider>
  );
}