import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Job, JobStatus, User, Customer, JobPriority } from '../types';
import { useAuth } from '../context/AuthContext';
import { Plus, Search, Calendar, User as UserIcon, Pin, MoveRight, Trash2, Archive, Edit, ChevronDown, MessageCircle } from 'lucide-react';
import clsx from 'clsx';
import { format } from 'date-fns';
import { motion, PanInfo, useAnimation } from 'framer-motion';
import { JobChatShareWidget } from '../components/JobChatShareWidget';

export const JobBoard: React.FC = () => {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  
  // Filters
  const [filterPriority, setFilterPriority] = useState<JobPriority | 'ALL'>('ALL');
  const [filterAssignee, setFilterAssignee] = useState<string>('ALL');
  
  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  
  // Drag State (Desktop)
  const [draggedJob, setDraggedJob] = useState<Job | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const dragOverRef = useRef<string | null>(null);

  // Mobile Swipe State
  const [activeTab, setActiveTab] = useState<JobStatus | 'UNASSIGNED'>('TODO');
  const [moveModalJob, setMoveModalJob] = useState<Job | null>(null);

  // Job Form State
  const [jobForm, setJobForm] = useState({
      title: '', description: '', customer_id: '', assigned_user_id: '',
      priority: 'MED' as JobPriority, due_date: '', tags: ''
  });

  useEffect(() => {
    if (!user || !user.team_id) return;

    loadData();

    const jobsSub = api.subscribeToJobs(user.team_id, (updatedJobs) => {
      const sorted = updatedJobs.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
      setJobs(sorted);
    });

    const customersSub = api.subscribeToCustomers(user.team_id, setCustomers);
    const membersSub = api.subscribeToTeamMembers(user.team_id, setUsers);

    return () => {
      api.unsubscribe(jobsSub);
      api.unsubscribe(customersSub);
      api.unsubscribe(membersSub);
    };
  }, [user?.id, user?.team_id]);

  const loadData = async () => {
    if (!user || !user.team_id) return;
    const [j, u, c] = await Promise.all([
        api.getJobs(user.team_id),
        api.getUsers(user.team_id),
        api.getCustomers(user.team_id)
    ]);
    const sorted = j.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    setJobs(sorted); setUsers(u); setCustomers(c);
  };

  const getCustomerName = (id: string) => customers.find(c => c.id === id)?.name || 'Unknown';
  const getUserName = (id: string | null) => users.find(u => u.id === id)?.name || 'Unassigned';

  const openCreateModal = () => {
      setEditingJob(null);
      setJobForm({ title: '', description: '', customer_id: '', assigned_user_id: '', priority: 'MED', due_date: '', tags: '' });
      setIsModalOpen(true);
  };

  const openEditModal = (job: Job, e: React.MouseEvent) => {
      e.preventDefault(); 
      e.stopPropagation();
      setEditingJob(job);
      setJobForm({
          title: job.title, description: job.description, customer_id: job.customer_id, 
          assigned_user_id: job.assigned_user_id || '', priority: job.priority,
          due_date: job.due_date ? job.due_date.split('T')[0] : '', tags: job.tags.join(', ')
      });
      setIsModalOpen(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.team_id) return;
    
    const commonData = {
        title: jobForm.title,
        description: jobForm.description,
        priority: jobForm.priority,
        due_date: jobForm.due_date ? new Date(jobForm.due_date).toISOString() : undefined,
        customer_id: jobForm.customer_id,
        assigned_user_id: jobForm.assigned_user_id || null,
        tags: jobForm.tags.split(',').map(t => t.trim()).filter(Boolean),
    };

    if (editingJob) {
        const updated = { ...editingJob, ...commonData };
        await api.updateJob(updated);
    } else {
        await api.createJob({
            team_id: user.team_id,
            ...commonData,
            status: 'TODO',
            created_by_user_id: user.id,
            archived: false,
            pinned: false
        });
    }
    
    setIsModalOpen(false); loadData(); 
  };

  const handleDelete = async (job: Job, e?: React.MouseEvent) => {
    if(e) { e.preventDefault(); e.stopPropagation(); }
    if(!window.confirm("Move this job to trash?")) return;
    setJobs(prev => prev.filter(j => j.id !== job.id));
    await api.softDeleteJob(job.id, user!.id);
  };

  const handleDragStart = (e: React.DragEvent, job: Job) => {
    e.dataTransfer.setData('text/plain', job.id);
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => setDraggedJob(job), 0);
  };

  const handleDragEnd = () => {
    setDraggedJob(null);
    setDragOverColumn(null);
    dragOverRef.current = null;
  };

  const handleDragOver = useCallback((e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverRef.current !== columnId) {
      dragOverRef.current = columnId;
      setDragOverColumn(columnId);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX;
    const y = e.clientY;
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      dragOverRef.current = null;
      setDragOverColumn(null);
    }
  }, []);

  const handleDrop = async (e: React.DragEvent, status: JobStatus | 'UNASSIGNED') => {
    e.preventDefault();
    setDragOverColumn(null);
    dragOverRef.current = null;

    const jobId = e.dataTransfer.getData('text/plain');
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;

    const updatedJob = { ...job };
    if (status === 'UNASSIGNED') {
      updatedJob.status = 'TODO';
      updatedJob.assigned_user_id = null;
    } else {
      updatedJob.status = status;
    }

    const newJobs = jobs.map(j => j.id === updatedJob.id ? updatedJob : j).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    setJobs(newJobs);
    setDraggedJob(null);

    if (status === 'UNASSIGNED') await api.updateJob(updatedJob);
    else await api.updateJobStatus(updatedJob.id, status);
  };

  const handleTogglePin = async (job: Job) => {
    const updated = { ...job, pinned: !job.pinned };
    setJobs(prev => {
        const others = prev.filter(j => j.id !== job.id);
        const newState = [...others, updated];
        return newState.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    });
    await api.updateJob(updated);
  };

  const handleArchive = async (job: Job) => {
    setJobs(prev => prev.filter(j => j.id !== job.id));
    await api.archiveJob(job.id);
  };

  const handleMobileMove = async (status: JobStatus) => {
     if (!moveModalJob) return;
     const updated = { ...moveModalJob, status };
     setJobs(prev => prev.map(j => j.id === moveModalJob.id ? updated : j));
     await api.updateJobStatus(moveModalJob.id, status);
     setMoveModalJob(null);
  };

  // --- Components ---

  const SwipeableJobCard = ({ job }: { job: Job }) => {
    const controls = useAnimation();
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const handleDragStart = () => setIsDragging(true);
    const handleDragEnd = async (_: any, info: PanInfo) => {
        setIsDragging(false);
        if (info.offset.x > 100) {
            setMoveModalJob(job); controls.start({ x: 0, transition: { duration: 0.3 } }); setIsOpen(false);
        } else if (info.offset.x < -100) {
            setIsOpen(true); controls.start({ x: -160, transition: { duration: 0.3 } });
        } else {
            setIsOpen(false); controls.start({ x: 0, transition: { duration: 0.3 } });
        }
    };

    const resetSwipe = () => { setIsOpen(false); controls.start({ x: 0, transition: { duration: 0.3 } }); };

    const priorityColor = job.priority === 'HIGH' ? 'bg-red-50 dark:bg-red-900/10' : job.priority === 'MED' ? 'bg-yellow-50 dark:bg-yellow-900/10' : 'bg-green-50 dark:bg-green-900/10';
    const borderClass = job.priority === 'HIGH' ? 'border-l-red-500' : job.priority === 'MED' ? 'border-l-yellow-500' : 'border-l-green-500';
    const showActions = isDragging || isOpen;

    return (
        <div className="relative mb-3 h-32 select-none overflow-hidden rounded-xl">
            {/* Background Actions - only visible when swiping */}
            <div className={clsx("absolute inset-0 flex justify-end items-center bg-white dark:bg-slate-800 transition-opacity duration-150", showActions ? "opacity-100" : "opacity-0")}>
               <div className="h-full flex items-center justify-end pr-0 gap-0">
                  <button onClick={(e) => { e.stopPropagation(); handleTogglePin(job); resetSwipe(); }} className="h-full w-14 flex items-center justify-center bg-yellow-500 dark:bg-yellow-600 text-white"><Pin size={20} fill={job.pinned ? "currentColor" : "none"} /></button>
                  <button onClick={(e) => { e.stopPropagation(); handleArchive(job); resetSwipe(); }} className="h-full w-14 flex items-center justify-center bg-blue-500 dark:bg-blue-600 text-white"><Archive size={20} /></button>
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(job); resetSwipe(); }} className="h-full w-14 flex items-center justify-center bg-red-500 dark:bg-red-600 text-white"><Trash2 size={20} /></button>
               </div>
            </div>
            {/* Card Content */}
            <motion.div
               drag="x"
               dragDirectionLock
               dragConstraints={{ left: isOpen ? -160 : 0, right: 0 }}
               dragElastic={0.05}
               dragMomentum={false}
               animate={controls}
               onDragStart={handleDragStart}
               onDragEnd={handleDragEnd}
               whileDrag={{ cursor: 'grabbing' }}
               className={clsx("relative h-full bg-white dark:bg-slate-800 p-4 shadow-sm border-l-4 border-t border-r border-b border-gray-100 dark:border-white/5 flex flex-col justify-between z-10 rounded-xl touch-pan-x", priorityColor, borderClass)}
            >
               <div onClick={() => !isOpen && navigate(`/job/${job.id}`)} className="pointer-events-auto">
                  <div className="flex justify-between items-start">
                     <h4 className="font-semibold text-gray-900 dark:text-white line-clamp-1 flex items-center gap-2">
                         {job.pinned && <Pin size={12} className="text-yellow-500 fill-yellow-500" />} {job.title}
                     </h4>
                     <div className={clsx("w-2 h-2 rounded-full shrink-0", job.priority === 'HIGH' ? "bg-red-500" : job.priority === 'MED' ? "bg-yellow-500" : "bg-green-500")}></div>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">{getCustomerName(job.customer_id)}</p>
                  <div className="flex items-center justify-between mt-3">
                     <div className="flex items-center gap-2">
                        {job.assigned_user_id && (<div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold">{getUserName(job.assigned_user_id).charAt(0)}</div>)}
                        {job.tags.slice(0, 2).map(t => (<span key={t} className="text-[10px] bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-gray-500 dark:text-gray-400">{t}</span>))}
                        <div className="flex items-center gap-1 text-blue-500">
                          <MessageCircle size={12} />
                        </div>
                     </div>
                     {job.due_date && (<span className={clsx("text-[10px] flex items-center gap-1", new Date(job.due_date) < new Date() ? "text-red-500" : "text-gray-400")}><Calendar size={10} /> {format(new Date(job.due_date), 'MMM d')}</span>)}
                  </div>
               </div>
            </motion.div>
        </div>
    );
  };

  const JobCardDesktop = ({ job }: { job: Job }) => {
    const navigate = useNavigate();
    const priorityColor = job.priority === 'HIGH' ? 'bg-red-50 hover:bg-red-100 dark:bg-red-950/20 hover:dark:bg-red-950/30' : job.priority === 'MED' ? 'bg-yellow-50 hover:bg-yellow-100 dark:bg-yellow-950/20 hover:dark:bg-yellow-950/30' : 'bg-green-50 hover:bg-green-100 dark:bg-green-950/20 hover:dark:bg-green-950/30';
    const borderClass = job.priority === 'HIGH' ? 'border-l-red-500' : job.priority === 'MED' ? 'border-l-yellow-500' : 'border-l-green-500';

    const handleClick = (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      navigate(`/job/${job.id}`);
    };

    return (
      <div
        draggable
        onDragStart={(e) => handleDragStart(e, job)}
        onDragEnd={handleDragEnd}
        onClick={handleClick}
        className={clsx(
          "block bg-white p-4 rounded-lg shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing border-l-4 border-t border-r border-b border-gray-100 dark:border-white/5 relative group select-none",
          borderClass,
          priorityColor,
          draggedJob?.id === job.id && "opacity-50"
        )}
      >
        {job.pinned && (<div className="absolute top-2 right-2 text-yellow-500 group-hover:hidden"><Pin size={14} fill="currentColor" /></div>)}
        <div className="absolute top-2 right-2 hidden group-hover:flex gap-1 bg-white dark:bg-slate-800 shadow-sm p-1 rounded-lg z-10">
           <div onClick={(e) => e.stopPropagation()}>
             <JobChatShareWidget jobId={job.id} jobTitle={job.title} />
           </div>
           <button onClick={(e) => { e.stopPropagation(); handleTogglePin(job); }} className={clsx("p-1 hover:text-yellow-500", job.pinned ? "text-yellow-500" : "text-gray-400")} title={job.pinned ? "Unpin" : "Pin"}><Pin size={14} fill={job.pinned ? "currentColor" : "none"}/></button>
           <button onClick={(e) => openEditModal(job, e)} className="p-1 text-gray-400 hover:text-blue-500" title="Edit"><Edit size={14}/></button>
           <button onClick={(e) => { e.stopPropagation(); handleArchive(job); }} className="p-1 text-gray-400 hover:text-blue-500" title="Archive"><Archive size={14}/></button>
           <button onClick={(e) => handleDelete(job, e)} className="p-1 text-gray-400 hover:text-red-500" title="Delete"><Trash2 size={14}/></button>
        </div>
        <h4 className="font-semibold text-gray-900 dark:text-gray-100 text-sm mb-1 pr-4">{job.title}</h4>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 truncate">{getCustomerName(job.customer_id)}</p>
        <div className="flex items-center justify-between">
           <div className="flex items-center gap-2">
              <div className="flex items-center -space-x-1">
                {job.assigned_user_id ? (
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold ring-2 ring-white dark:ring-slate-800">{getUserName(job.assigned_user_id).charAt(0)}</div>
                ) : (
                  <div className="w-6 h-6 rounded-full bg-gray-100 dark:bg-slate-700 flex items-center justify-center ring-2 ring-white dark:ring-slate-800"><UserIcon size={12} className="text-gray-400" /></div>
                )}
              </div>
              <div className="flex items-center gap-1 text-blue-500">
                <MessageCircle size={12} />
              </div>
           </div>
           {job.due_date && (<span className={clsx("text-[10px] flex items-center gap-1", new Date(job.due_date) < new Date() ? "text-red-500 font-bold" : "text-gray-400")}><Calendar size={10} /> {format(new Date(job.due_date), 'MMM d')}</span>)}
        </div>
      </div>
    );
  };

  const Column = ({ status, title, isUnassigned = false }: { status?: JobStatus, title: string, isUnassigned?: boolean }) => {
    const columnJobs = jobs.filter(j =>
        (isUnassigned ? !j.assigned_user_id : (j.status === status && j.assigned_user_id)) &&
        (filterPriority === 'ALL' || j.priority === filterPriority) &&
        (filterAssignee === 'ALL' || (j.assigned_user_id === filterAssignee) || (isUnassigned && !j.assigned_user_id && filterAssignee === 'UNASSIGNED'))
    ).filter(j => j.title.toLowerCase().includes(search.toLowerCase()) || j.tags.some(t => t.includes(search.toLowerCase())));

    const columnId = isUnassigned ? 'UNASSIGNED' : status!;
    const isVisibleOnMobile = activeTab === columnId;
    const isDragOver = dragOverColumn === columnId && draggedJob !== null;

    const getColumnColors = () => {
      switch (columnId) {
        case 'UNASSIGNED':
          return {
            border: 'border-gray-300 dark:border-gray-700',
            headerBg: isDragOver ? 'bg-gray-100/50 dark:bg-gray-800/50' : 'bg-gray-100/50 dark:bg-gray-900/30',
            bodyBg: 'bg-gray-50 dark:bg-gray-900/20',
            badge: 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
          };
        case 'TODO':
          return {
            border: 'border-blue-200 dark:border-blue-900',
            headerBg: isDragOver ? 'bg-blue-100/50 dark:bg-blue-900/30' : 'bg-blue-50 dark:bg-blue-950/30',
            bodyBg: 'bg-blue-50/50 dark:bg-blue-950/10',
            badge: 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300'
          };
        case 'IN_PROGRESS':
          return {
            border: 'border-amber-200 dark:border-amber-900',
            headerBg: isDragOver ? 'bg-amber-100/50 dark:bg-amber-900/30' : 'bg-amber-50 dark:bg-amber-950/30',
            bodyBg: 'bg-amber-50/50 dark:bg-amber-950/10',
            badge: 'bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300'
          };
        case 'DONE':
          return {
            border: 'border-emerald-200 dark:border-emerald-900',
            headerBg: isDragOver ? 'bg-emerald-100/50 dark:bg-emerald-900/30' : 'bg-emerald-50 dark:bg-emerald-950/30',
            bodyBg: 'bg-emerald-50/50 dark:bg-emerald-950/10',
            badge: 'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300'
          };
        default:
          return {
            border: 'border-gray-200 dark:border-white/10',
            headerBg: isDragOver ? 'bg-blue-100/50 dark:bg-blue-900/30' : 'bg-white dark:bg-[#0F1623]/60',
            bodyBg: 'bg-gray-50/30 dark:bg-[#0F1623]/60',
            badge: 'bg-gray-200 dark:bg-slate-700 text-gray-600 dark:text-gray-300'
          };
      }
    };

    const colors = getColumnColors();

    return (
      <div
        className={clsx(
          "flex flex-col glass rounded-2xl transition-all overflow-hidden border",
          "w-full sm:w-1/4 sm:min-w-0 min-h-[300px] sm:h-full",
          isVisibleOnMobile ? "flex" : "hidden sm:flex",
          isDragOver ? "ring-2 ring-blue-500 ring-inset bg-blue-50/50 dark:bg-blue-900/20" : colors.border
        )}
        onDragOver={(e) => handleDragOver(e, columnId)}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, columnId)}
      >
        <div className={clsx(
          "p-3 sm:p-4 border-b border-gray-200/50 dark:border-white/10 flex items-center justify-between backdrop-blur-md rounded-t-2xl shrink-0 transition-colors",
          colors.headerBg
        )}>
          <h3 className="font-bold text-gray-700 dark:text-gray-200 text-sm sm:text-base truncate">{title}</h3>
          <span className={clsx("px-2 py-0.5 rounded-lg text-xs font-bold shrink-0 ml-2", colors.badge)}>{columnJobs.length}</span>
        </div>
        <div className={clsx(
          "p-3 space-y-3 flex-1 sm:overflow-y-auto overflow-x-hidden relative transition-colors",
          isDragOver ? "bg-blue-50/30 dark:bg-blue-900/10" : colors.bodyBg
        )}
        style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {columnJobs.map(job => (
             <div key={job.id}>
                <div className="hidden sm:block"><JobCardDesktop job={job} /></div>
                <div className="sm:hidden"><SwipeableJobCard job={job} /></div>
             </div>
          ))}
          {(columnJobs.length === 0 || isDragOver) && (
            <div className={clsx(
              "h-24 flex items-center justify-center border-2 border-dashed rounded-xl m-2 transition-colors",
              isDragOver ? "border-blue-400 bg-blue-100/50 dark:bg-blue-900/30" : "border-gray-300 dark:border-white/10"
            )}>
              <span className={clsx("text-xs", isDragOver ? "text-blue-600 dark:text-blue-400 font-medium" : "text-gray-400")}>
                {isDragOver ? "Drop here" : "Drag jobs here"}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 h-full flex flex-col overflow-hidden">
      <div className="flex flex-col gap-3 shrink-0 px-2 sm:px-0">
          <div className="flex justify-between items-center">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Job Board</h1>
            <button onClick={openCreateModal} className="bg-blue-600 hover:bg-blue-700 text-white p-2 sm:px-4 sm:py-2 rounded-xl flex items-center gap-2 shadow-lg shadow-blue-600/30 transition-all active:scale-95 min-h-[44px]">
              <Plus size={20} /><span className="hidden sm:inline">New Job</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
             {/* Search */}
            <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input type="text" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2.5 sm:py-2 text-sm sm:text-base glass rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white placeholder-gray-400 border border-transparent dark:border-white/10 min-h-[44px]" />
            </div>
            {/* Filters */}
            <div className="flex gap-2">
                <div className="relative flex-1 sm:flex-initial">
                     <select value={filterPriority} onChange={e => setFilterPriority(e.target.value as any)} className="glass px-3 py-2.5 sm:py-2 pr-8 rounded-xl text-sm outline-none dark:text-white border border-transparent dark:border-white/10 dark:bg-slate-800 appearance-none cursor-pointer w-full min-h-[44px]">
                         <option value="ALL">Priority: All</option>
                         <option value="HIGH">High</option>
                         <option value="MED">Medium</option>
                         <option value="LOW">Low</option>
                     </select>
                     <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                 </div>
                 <div className="relative flex-1 sm:flex-initial">
                     <select value={filterAssignee} onChange={e => setFilterAssignee(e.target.value)} className="glass px-3 py-2.5 sm:py-2 pr-8 rounded-xl text-sm outline-none dark:text-white w-full sm:max-w-[140px] border border-transparent dark:border-white/10 dark:bg-slate-800 appearance-none cursor-pointer min-h-[44px]">
                         <option value="ALL">User: All</option>
                         {users.map(u => <option key={u.id} value={u.id}>{u.name.split(' ')[0]}</option>)}
                     </select>
                     <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                 </div>
            </div>
          </div>
      </div>

      <div className="sm:hidden flex p-1 glass rounded-xl shrink-0 overflow-x-auto no-scrollbar border border-transparent dark:border-white/10">
        {(['UNASSIGNED', 'TODO', 'IN_PROGRESS', 'DONE'] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={clsx("flex-1 py-2 px-1 text-[10px] font-bold rounded-lg transition-all whitespace-nowrap uppercase tracking-wide", activeTab === tab ? "bg-blue-600 text-white shadow-md" : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5")}>
            {tab === 'UNASSIGNED' ? 'Unassigned' : tab.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 pb-2 sm:pb-0">
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 h-auto sm:h-full w-full">
          <Column title="Unassigned" isUnassigned={true} />
          <Column title="To Do" status="TODO" />
          <Column title="In Progress" status="IN_PROGRESS" />
          <Column title="Done" status="DONE" />
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <motion.div initial={{opacity:0, scale:0.9}} animate={{opacity:1, scale:1}} className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-lg p-4 sm:p-6 max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-white/10">
            <h2 className="text-lg sm:text-xl font-bold dark:text-white mb-4">{editingJob ? 'Edit Job' : 'Create New Job'}</h2>
            <form onSubmit={handleSaveJob} className="space-y-4">
              <input required placeholder="Job Title" value={jobForm.title} onChange={e => setJobForm({...jobForm, title: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]" />
              <textarea placeholder="Description" value={jobForm.description} onChange={e => setJobForm({...jobForm, description: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-blue-500" rows={3} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 ml-1">Customer</label>
                  <div className="relative">
                    <select required value={jobForm.customer_id} onChange={e => setJobForm({...jobForm, customer_id: e.target.value})} className="w-full p-3 pr-10 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none appearance-none cursor-pointer min-h-[44px]">
                        <option value="">Select Customer</option>
                        {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 ml-1">Assignee</label>
                  <div className="relative">
                    <select value={jobForm.assigned_user_id} onChange={e => setJobForm({...jobForm, assigned_user_id: e.target.value})} className="w-full p-3 pr-10 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none appearance-none cursor-pointer min-h-[44px]">
                        <option value="">Unassigned</option>
                        {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 ml-1">Due Date</label>
                  <input type="date" value={jobForm.due_date} onChange={e => setJobForm({...jobForm, due_date: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none min-h-[44px]" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 ml-1">Priority</label>
                  <div className="relative">
                    <select value={jobForm.priority} onChange={e => setJobForm({...jobForm, priority: e.target.value as any})} className="w-full p-3 pr-10 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none appearance-none cursor-pointer min-h-[44px]">
                        <option value="LOW">Low</option>
                        <option value="MED">Medium</option>
                        <option value="HIGH">High</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-gray-500 ml-1">Tags</label>
                <input placeholder="e.g. plumbing, urgent" value={jobForm.tags} onChange={e => setJobForm({...jobForm, tags: e.target.value})} className="w-full p-3 text-base bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl dark:text-white outline-none min-h-[44px]" />
              </div>
              <div className="flex flex-col sm:flex-row justify-end gap-3 mt-6 pt-4 border-t border-gray-100 dark:border-white/5">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-3 sm:py-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg min-h-[44px]">Cancel</button>
                <button type="submit" className="px-6 py-3 sm:py-2 bg-blue-600 text-white rounded-xl shadow-lg hover:bg-blue-700 min-h-[44px]">{editingJob ? 'Save Changes' : 'Create Job'}</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {moveModalJob && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-end sm:items-center justify-center p-4">
              <motion.div initial={{y: 100}} animate={{y: 0}} className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-sm p-6 space-y-4 border border-gray-200 dark:border-white/10">
                  <h3 className="font-bold text-lg dark:text-white">Move '{moveModalJob.title}'</h3>
                  <div className="grid grid-cols-1 gap-2">
                      {(['TODO', 'IN_PROGRESS', 'DONE'] as const).map(status => (
                         <button key={status} onClick={() => handleMobileMove(status)} className={clsx("p-4 rounded-xl font-bold flex items-center justify-between transition-colors", moveModalJob.status === status ? "bg-blue-600 text-white" : "bg-gray-100 dark:bg-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-slate-600")}>
                            <span>{status.replace('_', ' ')}</span>
                            {moveModalJob.status === status && <div className="w-2 h-2 rounded-full bg-white"></div>}
                         </button>
                      ))}
                  </div>
                  <button onClick={() => setMoveModalJob(null)} className="w-full py-3 text-gray-500 dark:text-gray-400">Cancel</button>
              </motion.div>
          </div>
      )}
    </div>
  );
};