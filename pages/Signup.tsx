import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import {
  Briefcase, Building, Users, UserPlus, ArrowRight, CheckCircle,
  Mail, Lock, User, LogOut, RefreshCw, ChevronDown, Check, Eye, EyeOff, Globe, Phone
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

type Step = 1 | 3 | 4;

export const Signup: React.FC = () => {
  const { register, createTeam, joinTeam, user, logout } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showPass, setShowPass] = useState(false);

  const [inviteCode, setInviteCode] = useState('');

  const [surveyData, setSurveyData] = useState({
      company: '',
      industry: 'Construction',
      size: '1-5',
      otherIndustry: '',
      role: '',
      phone: '',
      website: ''
  });

  useEffect(() => {
    if (user) {
        if (user.team_id) {
            navigate('/');
        } else {
            setStep(3);
        }
    }
  }, [user, navigate]);

  const generatePassword = () => {
      const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
      let pass = "";
      for (let i = 0; i < 12; i++) pass += chars.charAt(Math.floor(Math.random() * chars.length));
      setFormData(prev => ({ ...prev, password: pass, confirmPassword: pass }));
      setShowPass(true);
  };

  const getStrength = (pass: string) => {
      let s = 0;
      if (pass.length > 6) s++;
      if (pass.length > 10) s++;
      if (/[A-Z]/.test(pass)) s++;
      if (/[0-9]/.test(pass)) s++;
      if (/[^A-Za-z0-9]/.test(pass)) s++;
      return s;
  };
  const strength = getStrength(formData.password);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) { setError("Passwords do not match."); return; }
    if (formData.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setError('');
    setLoading(true);
    const result = await register(formData.name, formData.email, formData.password);
    setLoading(false);
    if (result.success) {
        setStep(3);
    } else setError(result.error || "Failed");
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      const finalIndustry = surveyData.industry === 'Other' ? surveyData.otherIndustry : surveyData.industry;
      const success = await createTeam(surveyData.company, finalIndustry, surveyData.size);
      setLoading(false);
      if(success) navigate('/');
      else setError("Failed to create team.");
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      const res = await joinTeam(inviteCode);
      setLoading(false);
      if (res.success) navigate('/');
      else setError(res.error || "Failed to join.");
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 bg-gray-100 dark:bg-slate-900 overflow-hidden">
      <div className="absolute top-0 left-0 w-72 h-72 bg-blue-500/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
      <div className="absolute top-0 right-0 w-72 h-72 bg-cyan-500/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000"></div>
      <div className="absolute -bottom-8 left-20 w-72 h-72 bg-teal-500/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000"></div>

      <motion.div layout className="w-full max-w-lg glass-card rounded-3xl shadow-2xl p-8 relative z-10 border border-white/40 dark:border-white/10 transition-all backdrop-blur-xl">
        {user && !user.team_id && (
            <div className="absolute top-4 right-4">
                <button onClick={logout} className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 bg-white/50 dark:bg-black/20 px-3 py-1.5 rounded-full backdrop-blur-sm transition-colors"><LogOut size={12}/> Sign Out</button>
            </div>
        )}

        <div className="text-center mb-8">
           <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-600 shadow-lg shadow-blue-500/30 mb-4 text-white transform rotate-3">
             {step === 1 && <UserPlus size={26} />}
             {step === 3 && <Building size={26} />}
             {step === 4 && <CheckCircle size={26} />}
           </div>
           <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
               {step === 1 ? 'Create Account' : step === 3 ? 'Get Started' : 'Team Setup'}
           </h1>
           <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
               {step === 1 ? 'Start your journey with Tradelly.' : step === 3 ? 'Join an existing team or start a new one.' : 'Tell us about your company.'}
           </p>
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
             <motion.form key="s1" initial={{opacity:0, x:-20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:20}} onSubmit={handleRegister} className="space-y-4">
                <div className="relative group">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={18} />
                    <input required placeholder="Full Name" value={formData.name} onChange={e=>setFormData({...formData, name:e.target.value})} className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" />
                </div>
                <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={18} />
                    <input required type="email" placeholder="Email Address" value={formData.email} onChange={e=>setFormData({...formData, email:e.target.value})} className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" />
                </div>

                <div className="space-y-2">
                    <div className="relative group">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={18} />
                        <input required type={showPass?"text":"password"} placeholder="Password" value={formData.password} onChange={e=>setFormData({...formData, password:e.target.value})} className="w-full pl-12 pr-24 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" />

                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            <button type="button" onClick={() => setShowPass(!showPass)} className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" title="Toggle Visibility">
                                {showPass ? <EyeOff size={16}/> : <Eye size={16}/>}
                            </button>
                            <button type="button" onClick={generatePassword} className="p-1.5 text-blue-500 hover:text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-lg transition-all" title="Generate Strong Password">
                                <RefreshCw size={16} />
                            </button>
                        </div>
                    </div>
                    <div className="flex h-1.5 gap-1 rounded-full overflow-hidden bg-gray-100 dark:bg-white/5">
                        {[1,2,3,4,5].map(i => (
                            <div key={i} className={`flex-1 transition-all duration-300 ${i <= strength ? (strength < 3 ? 'bg-red-500' : strength < 5 ? 'bg-yellow-500' : 'bg-green-500') : 'opacity-0'}`} />
                        ))}
                    </div>
                </div>

                <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={18} />
                    <input required type={showPass?"text":"password"} placeholder="Confirm Password" value={formData.confirmPassword} onChange={e=>setFormData({...formData, confirmPassword:e.target.value})} className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all" />
                </div>

                {error && <motion.p initial={{opacity:0}} animate={{opacity:1}} className="text-red-500 text-sm text-center bg-red-50 dark:bg-red-900/20 py-2 rounded-lg border border-red-100 dark:border-red-900/30">{error}</motion.p>}

                <button disabled={loading} className="w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/30 hover:shadow-blue-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed">
                    {loading ? 'Creating Account...' : 'Continue'}
                </button>
                <div className="text-center mt-4">
                    <Link to="/login" className="text-sm text-blue-600 dark:text-blue-400 font-bold hover:underline">Already have an account? Sign In</Link>
                </div>
             </motion.form>
          )}

          {step === 3 && (
             <motion.div key="s3" initial={{opacity:0, scale:0.95}} animate={{opacity:1, scale:1}} exit={{opacity:0, scale:0.95}} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button onClick={() => setStep(4)} className="group relative p-6 bg-white dark:bg-slate-800 border-2 border-blue-500 dark:border-blue-400 rounded-2xl flex flex-col items-center justify-center gap-3 hover:bg-blue-50 dark:hover:bg-blue-900/10 transition-all active:scale-95 shadow-lg shadow-blue-500/10">
                        <div className="absolute top-0 right-0 p-1 bg-blue-500 text-white rounded-bl-lg">
                           <Check size={12} strokeWidth={4} />
                        </div>
                        <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-300 group-hover:scale-110 transition-transform">
                            <Building size={32} />
                        </div>
                        <div className="text-center">
                            <span className="font-bold text-lg text-blue-900 dark:text-blue-100 block">Create Team</span>
                            <span className="text-xs text-gray-500 dark:text-gray-400">Start fresh workspace</span>
                        </div>
                    </button>

                    <div className="relative p-6 bg-gray-50 dark:bg-slate-800/50 border-2 border-dashed border-gray-300 dark:border-white/10 rounded-2xl flex flex-col items-center justify-center gap-3">
                        <div className="w-16 h-16 rounded-full bg-gray-200 dark:bg-gray-700/50 flex items-center justify-center text-gray-500">
                            <Users size={32} />
                        </div>
                        <div className="text-center">
                            <span className="font-bold text-lg text-gray-500">Join Team</span>
                            <span className="text-xs text-gray-400">Use invite code below</span>
                        </div>
                        <div className="absolute inset-x-0 -bottom-8 flex flex-col items-center z-20">
                            <div className="h-8 w-px bg-gray-300 dark:bg-gray-700"></div>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-gray-200 dark:border-white/10 mt-8 shadow-sm">
                    <div className="px-4 py-2 text-xs font-bold text-gray-400 uppercase tracking-wider text-center border-b border-gray-100 dark:border-white/5 mb-2 pb-2">Enter Invite Code</div>
                    <form onSubmit={handleJoinTeam} className="flex gap-2">
                        <input required placeholder="CODE" value={inviteCode} onChange={e => setInviteCode(e.target.value.toUpperCase())} className="flex-1 p-3 uppercase font-mono text-center bg-gray-50 dark:bg-black/20 rounded-xl border-none focus:ring-2 focus:ring-gray-200 dark:focus:ring-gray-700 outline-none dark:text-white text-lg tracking-widest" />
                        <button disabled={loading || !inviteCode} className="px-6 bg-gray-900 dark:bg-white text-white dark:text-black font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 shadow-lg">
                            {loading ? '...' : <ArrowRight />}
                        </button>
                    </form>
                </div>
                {error && <p className="text-red-500 text-center text-sm bg-red-50 dark:bg-red-900/20 py-2 rounded-lg">{error}</p>}
             </motion.div>
          )}

          {step === 4 && (
             <motion.form key="s4" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} onSubmit={handleCreateTeam} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase ml-1 mb-1 block">Company Name</label>
                        <div className="relative">
                            <Building className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input required placeholder="e.g. Acme Builders" value={surveyData.company} onChange={e=>setSurveyData({...surveyData, company:e.target.value})} className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-200 dark:border-white/10 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm" />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase ml-1 mb-1 block">Your Role</label>
                        <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input required placeholder="e.g. Manager" value={surveyData.role} onChange={e=>setSurveyData({...surveyData, role:e.target.value})} className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-200 dark:border-white/10 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm" />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase ml-1 mb-1 block">Industry</label>
                        <div className="relative">
                            <select value={surveyData.industry} onChange={e=>setSurveyData({...surveyData, industry:e.target.value})} className="w-full p-3 pr-8 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-200 dark:border-white/10 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 appearance-none cursor-pointer text-sm">
                                <option>Construction</option><option>HVAC</option><option>Plumbing</option><option>Electrical</option><option>Landscaping</option><option>Other</option>
                            </select>
                            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase ml-1 mb-1 block">Size</label>
                        <div className="relative">
                            <select value={surveyData.size} onChange={e=>setSurveyData({...surveyData, size:e.target.value})} className="w-full p-3 pr-8 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-200 dark:border-white/10 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 appearance-none cursor-pointer text-sm">
                                <option>1-5</option><option>5-10</option><option>10-50</option><option>50+</option>
                            </select>
                            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                     <div>
                        <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase ml-1 mb-1 block">Phone (Optional)</label>
                        <div className="relative">
                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input placeholder="+1..." value={surveyData.phone} onChange={e=>setSurveyData({...surveyData, phone:e.target.value})} className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-200 dark:border-white/10 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm" />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase ml-1 mb-1 block">Website (Optional)</label>
                        <div className="relative">
                            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input placeholder="www.example.com" value={surveyData.website} onChange={e=>setSurveyData({...surveyData, website:e.target.value})} className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-200 dark:border-white/10 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm" />
                        </div>
                    </div>
                </div>

                <AnimatePresence>
                    {surveyData.industry === 'Other' && (
                        <motion.div initial={{opacity:0, height:0}} animate={{opacity:1, height:'auto'}} exit={{opacity:0, height:0}} className="overflow-hidden">
                            <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase ml-1 mb-1 block">Specify Industry</label>
                            <input required placeholder="e.g. Solar Installation" value={surveyData.otherIndustry} onChange={e=>setSurveyData({...surveyData, otherIndustry:e.target.value})} className="w-full p-4 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-200 dark:border-white/10 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm" />
                        </motion.div>
                    )}
                </AnimatePresence>

                {error && <p className="text-red-500 text-sm">{error}</p>}

                <div className="pt-2">
                    <button disabled={loading} className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/30 hover:scale-[1.02] transition-all">
                        {loading?'Launching...':'Launch Team Workspace'}
                    </button>
                    <button type="button" onClick={()=>setStep(3)} className="w-full text-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm mt-4 font-medium">Go Back</button>
                </div>
             </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
