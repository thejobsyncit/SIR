import React, { useState, useEffect, useMemo } from 'react';
import { useCrm } from '../context/CrmContext';
import { PIPELINE_STAGES } from '../data/mockCrmData';
import { 
  GitMerge, User, ArrowRight, CheckCircle2, ChevronRight, Search, Filter, 
  Sparkles, Inbox, UserCheck, Mail, Phone, MapPin, Award, TrendingUp, X, 
  ChevronDown, ChevronUp, Briefcase, Star, ExternalLink, ShieldCheck,
  Activity, ClipboardList, Calendar, FileText, RefreshCw
} from 'lucide-react';
import ScrollReveal from '../../components/ScrollReveal';
import { CrmDeleteConfirmModal } from '../components/CrmDeleteConfirmModal';

const getInitials = (name) =>
  String(name || 'E')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

const formatActivityDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const WORK_PERIOD_LABELS = [
  { id: 'day', label: 'Today (Day)' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'overall', label: 'Overall' }
];

const getCategoryBadgeClass = (category) => {
  const c = String(category || '').toLowerCase();
  if (c.includes('task assigned') || c.includes('task handled')) return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/20';
  if (c.includes('recruitment') || c.includes('pipeline')) return 'bg-amber-500/15 text-amber-800 dark:text-gold-300 border border-amber-500/25';
  if (c.includes('interview')) return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/20';
  if (c.includes('placement') || c.includes('submission') || c.includes('offer')) return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20';
  if (c.includes('approval') || c.includes('shift') || c.includes('attendance')) return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20';
  if (c.includes('daily work report')) return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20';
  if (c.includes('follow-up') || c.includes('verification')) return 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/20';
  return 'bg-slate-200/80 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-navy-700';
};

const buildRoleWorkHighlights = (member, ps) => {
  const highlights = [];
  if (ps.hoursWorkedMinutes > 0 || ps.attendanceDays > 0) {
    highlights.push(`Logged ${ps.hoursWorkedFormatted || '0h 00m'} across ${ps.attendanceDays || 0} attendance day(s)`);
  }
  if ((ps.tasksAssignedCount || 0) > 0) {
    highlights.push(`Assigned ${ps.tasksAssignedCount} HR task(s)`);
  }
  if ((ps.tasksExecutedCount || 0) > 0) {
    highlights.push(`Handled ${ps.tasksExecutedCount} assigned enquiry/task(s) (${ps.tasksCompleted || 0} completed)`);
  } else if ((ps.tasksCompleted || 0) > 0 && (ps.tasksAssignedCount || 0) === 0) {
    highlights.push(`Completed ${ps.tasksCompleted} of ${ps.tasksTotal || 0} task(s)`);
  }
  if ((ps.recruitmentActionsCount || 0) > 0) {
    highlights.push(`Performed ${ps.recruitmentActionsCount} pipeline/interview handoff(s)`);
  }
  if ((ps.approvalsCount || 0) > 0) {
    highlights.push(`Processed ${ps.approvalsCount} approval/shift action(s)`);
  }
  if ((ps.interviewsCount || 0) > 0) {
    highlights.push(`Handled ${ps.interviewsCount} interview(s) (${ps.evaluatedInterviews || 0} evaluated)`);
  }
  if ((ps.submissionsCount || 0) + (ps.offersCount || 0) > 0 || (ps.placedCount || 0) > 0) {
    highlights.push(`Coordinated ${ps.submissionsCount || 0} company submission(s), ${ps.offersCount || 0} offer(s), ${ps.placedCount || 0} placed`);
  }
  if ((ps.followUpsCount || 0) + (ps.verificationsCount || 0) > 0) {
    highlights.push(`Logged ${ps.followUpsCount || 0} follow-up(s) & ${ps.verificationsCount || 0} verification(s)`);
  }
  if ((ps.announcementsCount || 0) > 0) {
    highlights.push(`Published ${ps.announcementsCount} company announcement(s)`);
  }
  if ((ps.dailyReportsCount || 0) > 0) {
    highlights.push(`Submitted ${ps.dailyReportsCount} EOD work report(s)`);
  }
  if (highlights.length === 0) {
    highlights.push(`No dashboard work entries recorded yet for ${member.name} in this period.`);
  }
  return highlights;
};

export const CrmPipeline = () => {
  const { candidates, updateCandidateStage, isSuperAdmin, deleteCandidate, crmToken, currentRole, user } = useCrm();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRecruiter, setSelectedRecruiter] = useState('All');
  const [selectedRoleTab, setSelectedRoleTab] = useState('All');
  const [workPeriod, setWorkPeriod] = useState('overall'); // 'day' | 'week' | 'month' | 'overall'
  const [showRecruiterDetails, setShowRecruiterDetails] = useState(true);
  const [viewRecruiterModal, setViewRecruiterModal] = useState(null);
  const [modalActivityTab, setModalActivityTab] = useState('timeline');
  const [timelineCategoryFilter, setTimelineCategoryFilter] = useState('All');
  const [timelineSearch, setTimelineSearch] = useState('');

  // Live database-backed team directory (all CRM roles except Admin & Super Admin)
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamRoles, setTeamRoles] = useState([]);
  const [dateWindows, setDateWindows] = useState(() => {
    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const todayStr = ist.toISOString().slice(0, 10);
    const wk = new Date(ist);
    wk.setUTCDate(wk.getUTCDate() - 6);
    return {
      todayStr,
      weekStartStr: wk.toISOString().slice(0, 10),
      monthStartStr: `${todayStr.slice(0, 7)}-01`
    };
  });
  const [teamLoading, setTeamLoading] = useState(true);

  const fetchTeamDirectory = async () => {
    try {
      setTeamLoading(true);
      const res = await fetch('/api/crm/team-work-directory', {
        headers: {
          'Content-Type': 'application/json',
          'x-crm-role': currentRole || 'Super Admin',
          'x-employee-email': user?.email || 'thejobsyncit@gmail.com',
          ...(crmToken ? { Authorization: `Bearer ${crmToken}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.employees)) {
          const nonAdmins = data.employees.filter(
            (e) => !['admin', 'super admin', 'superadmin'].includes(String(e.role || '').trim().toLowerCase())
          );
          setTeamMembers(nonAdmins);
          setTeamRoles([...new Set(nonAdmins.map((m) => m.role).filter(Boolean))]);
          if (data.dateWindows) setDateWindows(data.dateWindows);
        }
      }
    } catch (err) {
      console.error('Failed to fetch CRM team work directory:', err);
    } finally {
      setTeamLoading(false);
    }
  };

  const matchesPeriodDate = (item, period = workPeriod) => {
    if (period === 'overall') return true;
    const rawKey = item?.dateKey || item?.workDate || item?.reportDate || item?.timestamp || item?.date || item?.updatedAt || '';
    const dStr = String(rawKey).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return false;
    if (period === 'day') return dStr === dateWindows.todayStr;
    if (period === 'week') return dStr >= dateWindows.weekStartStr && dStr <= dateWindows.todayStr;
    if (period === 'month') return dStr >= dateWindows.monthStartStr && dStr <= dateWindows.todayStr;
    return true;
  };

  const getPeriodSummary = (member, period = workPeriod) =>
    member?.periodSummaries?.[period] || member?.metrics || {};

  useEffect(() => {
    fetchTeamDirectory();
  }, [currentRole, crmToken, user?.email]);

  // Superadmin Deletion State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [candToDelete, setCandToDelete] = useState(null);
  const [isDeletingCand, setIsDeletingCand] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  const handleConfirmDeleteCand = async () => {
    if (!candToDelete) return;
    try {
      setIsDeletingCand(true);
      await deleteCandidate(candToDelete.id, {
        name: candToDelete.name,
        nationality: candToDelete.nationality
      });
      setStatusNotice(`✓ Pipeline candidate "${candToDelete.name}" (${candToDelete.id}) permanently deleted.`);
      setDeleteModalOpen(false);
      setCandToDelete(null);
      setTimeout(() => setStatusNotice(''), 5000);
    } catch (err) {
      console.error('Delete error:', err);
      setStatusNotice(`⚠️ Error deleting candidate: ${err.message}`);
    } finally {
      setIsDeletingCand(false);
    }
  };

  const matchesMemberCandidate = (cand, memberName) => {
    const target = String(memberName || '').trim().toLowerCase();
    if (!target) return false;
    return [cand.assignedRecruiter, cand.assignedInterviewerName, cand.assignedCoordinatorName]
      .some((f) => String(f || '').trim().toLowerCase() === target);
  };

  const filteredCandidates = candidates.filter(c => {
    const matchesSearch = (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (c.id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (Array.isArray(c.skills) && c.skills.some(s => s.toLowerCase().includes(searchTerm.toLowerCase())));
    const matchesRecruiter = selectedRecruiter === 'All' || matchesMemberCandidate(c, selectedRecruiter);
    return matchesSearch && matchesRecruiter;
  });

  const getRecruiterCandidatesCount = (memberName) => {
    return candidates.filter(c => matchesMemberCandidate(c, memberName)).length;
  };

  const visibleTeamMembers = useMemo(() => {
    if (selectedRoleTab === 'All') return teamMembers;
    return teamMembers.filter((m) => m.role === selectedRoleTab);
  }, [teamMembers, selectedRoleTab]);

  const selectedRecruiterData = teamMembers.find(r => r.name === selectedRecruiter);

  const openMemberWorkModal = (member) => {
    setModalActivityTab('timeline');
    setTimelineCategoryFilter('All');
    setTimelineSearch('');
    setViewRecruiterModal(member);
  };

  return (
    <div className="space-y-6 text-xs font-sans">
      
      {/* Header Banner */}
      <ScrollReveal>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-gradient-to-r dark:from-[#0f1c3f] dark:via-[#0a132b] dark:to-[#060a17] p-6 rounded-3xl border border-slate-200 dark:border-gold-500/40 shadow-sm border-l-4 border-l-gold-500">
        <div>
          <span className="bg-gold-500/20 text-gold-700 dark:text-gold-400 text-[10px] font-bold px-2.5 py-1 rounded uppercase tracking-wider">Role Work Monitor &amp; Pipeline</span>
          <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white mt-1">Team Work &amp; Recruitment Pipeline</h1>
          <p className="text-slate-600 dark:text-slate-300">Inspect what every employee across all roles has done on their dashboard (Day / Week / Month / Overall) and manage candidates across all 18 stages.</p>
        </div>

        <div className="flex items-center space-x-2 text-xs font-bold">
          <span className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/40 px-3.5 py-1.5 rounded-xl shadow-xs">
            {candidates.length} Total Candidates Active in Pipeline
          </span>
        </div>
      </div>
      </ScrollReveal>

      
      {/* Superadmin Status Notification Toast */}
      {statusNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center justify-between animate-in fade-in">
          <span>{statusNotice}</span>
          <button onClick={() => setStatusNotice('')} className="text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <ScrollReveal>
      <div className="glass-card bg-white dark:bg-gradient-to-r dark:from-[#101b36] dark:to-[#0a1124] p-4 rounded-2xl border border-slate-200 dark:border-gold-500/30 flex flex-col sm:flex-row justify-between gap-3 shadow-md items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-gold-500 absolute left-3 top-2.5" />
          <input 
            type="text"
            placeholder="Search candidate by name, skills, or candidate ID in pipeline..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-100 dark:bg-[#070d1e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-gold-500 font-bold"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <div className="flex items-center space-x-1.5 bg-slate-100 dark:bg-[#070d1e] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5">
            <UserCheck className="w-4 h-4 text-gold-500" />
            <select 
              value={selectedRecruiter}
              onChange={(e) => setSelectedRecruiter(e.target.value)}
              className="bg-transparent text-slate-900 dark:text-white text-xs font-bold focus:outline-none cursor-pointer"
            >
              <option value="All" className="bg-white dark:bg-navy-900">All CRM Role Staff ({teamMembers.length})</option>
              {teamMembers.map(rec => (
                <option key={rec.employeeId || rec.id} value={rec.name} className="bg-white dark:bg-navy-900">
                  {rec.name} ({rec.role})
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setShowRecruiterDetails(!showRecruiterDetails)}
            className="px-3 py-2 bg-gold-500/20 text-gold-600 dark:text-gold-400 border border-gold-500/40 rounded-xl font-bold hover:bg-gold-500 hover:text-navy-950 transition flex items-center space-x-1 shrink-0 cursor-pointer"
            title="Toggle Team Role Directory"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Details</span>
            {showRecruiterDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
      </ScrollReveal>

      {/* Role-Wide Team Directory & Activity Section (Excludes Admin & Super Admin) */}
      {showRecruiterDetails && (
        <ScrollReveal>
        <div className="bg-white dark:bg-gradient-to-r dark:from-[#0d162d] dark:via-[#091124] dark:to-[#050a17] p-5 rounded-2xl border border-slate-200 dark:border-gold-500/30 shadow-md space-y-4 animate-in fade-in">
          
          {/* Header row */}
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <span className="p-1.5 bg-gold-500/20 text-gold-500 rounded-lg">
                <UserCheck className="w-4 h-4" />
              </span>
              <div>
                <h2 className="font-serif font-bold text-sm text-slate-900 dark:text-white">
                  {selectedRecruiter === 'All' ? 'All CRM Roles Team Directory & Work Activity' : `Member Activity & Pipeline: ${selectedRecruiter}`}
                </h2>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {selectedRecruiter === 'All' 
                    ? 'All operational CRM employees by role (excluding Admin & Super Admin) — click any person to inspect their completed work & activity' 
                    : `Showing pipeline & work records for ${selectedRecruiter}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchTeamDirectory}
                disabled={teamLoading}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-gold-500/20 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 text-gold-500 ${teamLoading ? 'animate-spin' : ''}`} />
                <span>Sync Team</span>
              </button>
              {selectedRecruiter !== 'All' && (
                <button
                  onClick={() => setSelectedRecruiter('All')}
                  className="text-[11px] text-gold-600 dark:text-gold-400 hover:underline font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <span>Reset to All Roles</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Role Filter Pills + Directory Period Switcher */}
          {selectedRecruiter === 'All' && (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedRoleTab('All')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                    selectedRoleTab === 'All'
                      ? 'bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950 shadow-xs'
                      : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-navy-700'
                  }`}
                >
                  All Roles ({teamMembers.length})
                </button>
                {teamRoles.map((roleName) => {
                  const count = teamMembers.filter((m) => m.role === roleName).length;
                  return (
                    <button
                      key={roleName}
                      type="button"
                      onClick={() => setSelectedRoleTab(roleName)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                        selectedRoleTab === roleName
                          ? 'bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950 shadow-xs'
                          : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-navy-700'
                      }`}
                    >
                      {roleName} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-navy-900 p-1 rounded-xl border border-slate-200 dark:border-navy-800 self-start lg:self-auto">
                {WORK_PERIOD_LABELS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setWorkPeriod(p.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                      workPeriod === p.id
                        ? 'bg-gold-500 text-navy-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-navy-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* If 'All' is selected: Show grid of all non-Admin/Super Admin employees across roles */}
          {selectedRecruiter === 'All' && (
            teamLoading && teamMembers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-gold-500" />
                Loading live CRM employees & role activities...
              </div>
            ) : visibleTeamMembers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                No active employees found for this role filter.
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleTeamMembers.map((rec) => {
                const candCount = getRecruiterCandidatesCount(rec.name);
                const ps = getPeriodSummary(rec, workPeriod);
                const m = rec.metrics || {};
                const actionsTotal = ps.totalActions ?? m.totalActions ?? 0;
                const completedTotal = (ps.tasksCompleted || 0) + (ps.evaluatedInterviews || 0) + (ps.placedCount || 0);
                const hoursText = ps.hoursWorkedFormatted || rec.todayHoursWorked || '0h 00m';
                const isPresent = rec.todayAttendanceStatus === 'Present' || rec.todayAttendanceStatus === 'Late' || rec.todayAttendanceStatus === 'Executive Active';

                return (
                  <div 
                    key={rec.employeeId || rec.id}
                    onClick={() => openMemberWorkModal(rec)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openMemberWorkModal(rec);
                      }
                    }}
                    className="p-4 bg-slate-50 dark:bg-[#070d1e] rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 hover:border-gold-500/80 hover:shadow-md transition shadow-sm flex flex-col justify-between cursor-pointer group"
                    title={`Click to view everything ${rec.name} (${rec.role}) has done`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center space-x-3">
                        <div className="relative shrink-0">
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-navy-800 to-navy-950 text-gold-400 flex items-center justify-center font-serif font-extrabold text-sm border-2 border-gold-500">
                            {getInitials(rec.name)}
                          </div>
                          <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-navy-950 ${isPresent ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="font-bold text-xs text-slate-900 dark:text-white truncate group-hover:text-gold-600 dark:group-hover:text-gold-400 transition">
                              {rec.name}
                            </h3>
                            <span className="text-[9px] font-mono text-slate-400 shrink-0">{rec.employeeId}</span>
                          </div>
                          <p className="text-[10px] text-gold-600 dark:text-gold-400 font-bold truncate">{rec.role}</p>
                          <p className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                            {rec.department || 'Operations'} • {rec.todayAttendanceStatus || 'Not Checked In'}
                          </p>
                        </div>
                      </div>

                      {/* Contact Info */}
                      <div className="space-y-1 p-2 bg-slate-100 dark:bg-[#040813] rounded-lg text-[10px] text-slate-600 dark:text-slate-300">
                        <div className="flex items-center space-x-1.5 truncate">
                          <Mail className="w-3 h-3 text-gold-500 shrink-0" />
                          <span className="truncate">{rec.email}</span>
                        </div>
                        <div className="flex items-center space-x-1.5 truncate">
                          <Phone className="w-3 h-3 text-gold-500 shrink-0" />
                          <span>{rec.phone}</span>
                        </div>
                      </div>

                      {/* Selected Period Activity Counters + Hours Worked */}
                      <div className="grid grid-cols-3 gap-1 text-center bg-slate-100 dark:bg-[#091024] p-2 rounded-lg border border-slate-200 dark:border-slate-800/80">
                        <div>
                          <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Actions</p>
                          <p className="font-bold text-xs text-gold-600 dark:text-gold-400">{actionsTotal}</p>
                        </div>
                        <div>
                          <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Completed</p>
                          <p className="font-bold text-xs text-emerald-600 dark:text-emerald-400">{completedTotal}</p>
                        </div>
                        <div>
                          <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Hours</p>
                          <p className="font-bold text-xs text-blue-600 dark:text-blue-400 font-mono">{hoursText}</p>
                        </div>
                      </div>

                      {/* Mini Day / Week / Month / Overall Pulse */}
                      <div className="grid grid-cols-4 gap-1 text-center text-[9px] bg-white dark:bg-[#040813] p-1.5 rounded-lg border border-slate-200/80 dark:border-navy-800">
                        <div>
                          <span className="text-slate-400 block">Day</span>
                          <strong className="text-slate-800 dark:text-white">{rec.periodSummaries?.day?.totalActions ?? 0}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Week</span>
                          <strong className="text-slate-800 dark:text-white">{rec.periodSummaries?.week?.totalActions ?? 0}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Month</span>
                          <strong className="text-slate-800 dark:text-white">{rec.periodSummaries?.month?.totalActions ?? 0}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Total</span>
                          <strong className="text-gold-600 dark:text-gold-400">{rec.periodSummaries?.overall?.totalActions ?? actionsTotal}</strong>
                        </div>
                      </div>

                      {/* Latest Action / Work Tags */}
                      <div className="flex flex-wrap gap-1">
                        {(ps.tasksTotal || 0) > 0 && (
                          <span className="px-1.5 py-0.5 bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[9px] rounded font-medium border border-blue-500/20">
                            {ps.tasksTotal} Tasks
                          </span>
                        )}
                        {(ps.interviewsCount || 0) > 0 && (
                          <span className="px-1.5 py-0.5 bg-purple-500/10 text-purple-700 dark:text-purple-300 text-[9px] rounded font-medium border border-purple-500/20">
                            {ps.interviewsCount} Interviews
                          </span>
                        )}
                        {((ps.submissionsCount || 0) + (ps.offersCount || 0) + (ps.placedCount || 0)) > 0 && (
                          <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[9px] rounded font-medium border border-emerald-500/20">
                            {(ps.submissionsCount || 0) + (ps.offersCount || 0)} Placements
                          </span>
                        )}
                        {(ps.dailyReportsCount || 0) > 0 && (
                          <span className="px-1.5 py-0.5 bg-gold-500/10 text-gold-700 dark:text-gold-300 text-[9px] rounded font-medium border border-gold-500/20">
                            {ps.dailyReportsCount} EOD Reports
                          </span>
                        )}
                        {(ps.followUpsCount || 0) + (ps.verificationsCount || 0) > 0 && (
                          <span className="px-1.5 py-0.5 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-[9px] rounded font-medium border border-cyan-500/20">
                            {(ps.followUpsCount || 0) + (ps.verificationsCount || 0)} Verif/Follow-Ups
                          </span>
                        )}
                        {actionsTotal === 0 && (
                          <span className="px-1.5 py-0.5 bg-slate-200/70 dark:bg-navy-800 text-slate-500 dark:text-slate-400 text-[9px] rounded font-medium">
                            No activity logged in this period
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 flex gap-1 border-t border-slate-200 dark:border-slate-800 mt-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openMemberWorkModal(rec);
                        }}
                        className="flex-1 py-1.5 bg-gold-500 text-navy-950 text-[10px] font-bold rounded-lg hover:opacity-90 transition text-center cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Activity className="w-3 h-3" />
                        <span>Inspect Full Work ({actionsTotal})</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRecruiter(rec.name);
                        }}
                        className="px-2.5 py-1.5 bg-slate-200 dark:bg-navy-800 text-slate-800 dark:text-slate-200 text-[10px] font-bold rounded-lg hover:bg-gold-500 hover:text-navy-950 transition cursor-pointer"
                        title={`Filter Kanban pipeline to this member (${candCount} candidates)`}
                      >
                        Pipeline
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            )
          )}

          {/* If a Specific Team Member is Selected: Show Detailed Single Card */}
          {selectedRecruiter !== 'All' && selectedRecruiterData && (
            <div className="p-5 bg-slate-50 dark:bg-[#070d1e] rounded-xl border border-gold-500/50 space-y-4 shadow-lg">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-navy-800 to-navy-950 text-gold-400 flex items-center justify-center font-serif font-extrabold text-xl border-2 border-gold-500 shadow-md">
                      {getInitials(selectedRecruiterData.name)}
                    </div>
                    <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-navy-950"></span>
                  </div>

                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white">
                        {selectedRecruiterData.name}
                      </h3>
                      <span className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-500/40">
                        {selectedRecruiterData.employeeId} • {selectedRecruiterData.todayAttendanceStatus}
                      </span>
                    </div>
                    <p className="text-gold-600 dark:text-gold-400 font-bold text-xs">{selectedRecruiterData.role}</p>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center space-x-2 mt-0.5">
                      <span><Briefcase className="w-3 h-3 inline mr-1 text-gold-500" />{selectedRecruiterData.department}</span>
                    </p>
                  </div>
                </div>

                {/* Direct Contact Links */}
                <div className="flex flex-wrap gap-2 text-xs">
                  <a 
                    href={`mailto:${selectedRecruiterData.email}`} 
                    className="px-3 py-2 bg-slate-200 dark:bg-[#0a1226] text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl hover:border-gold-500 flex items-center space-x-1.5 font-semibold"
                  >
                    <Mail className="w-3.5 h-3.5 text-gold-500" />
                    <span>{selectedRecruiterData.email}</span>
                  </a>
                  <a 
                    href={`tel:${selectedRecruiterData.phone}`} 
                    className="px-3 py-2 bg-slate-200 dark:bg-[#0a1226] text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl hover:border-gold-500 flex items-center space-x-1.5 font-semibold"
                  >
                    <Phone className="w-3.5 h-3.5 text-gold-500" />
                    <span>{selectedRecruiterData.phone}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => openMemberWorkModal(selectedRecruiterData)}
                    className="px-4 py-2 bg-gold-500 text-navy-950 font-bold rounded-xl shadow-gold-glow hover:bg-gold-400 transition flex items-center space-x-1 cursor-pointer z-10"
                    title="Inspect complete work done by this employee"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>View Work Details ({selectedRecruiterData.metrics?.totalActions || 0})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('pipeline-kanban-board');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-md transition flex items-center space-x-1 cursor-pointer z-10"
                    title="Scroll down to view live candidate pipeline"
                  >
                    <span>Kanban ({getRecruiterCandidatesCount(selectedRecruiterData.name)})</span>
                  </button>
                </div>

              </div>

              {/* Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white dark:bg-[#040814] p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-[#081024]">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Active Work</p>
                  <p className="text-base font-serif font-extrabold text-slate-900 dark:text-white">
                    {(selectedRecruiterData.metrics?.activeWorkCount || 0) + getRecruiterCandidatesCount(selectedRecruiterData.name)}
                  </p>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-[#081024]">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Tasks Completed</p>
                  <p className="text-base font-serif font-extrabold text-emerald-600 dark:text-emerald-400">
                    {selectedRecruiterData.metrics?.completedTasks || 0} / {selectedRecruiterData.metrics?.totalTasks || 0}
                  </p>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-[#081024]">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Interviews / Placed</p>
                  <p className="text-base font-serif font-extrabold text-gold-600 dark:text-gold-400">
                    {selectedRecruiterData.metrics?.interviewsCount || 0} / {selectedRecruiterData.metrics?.placedCount || 0}
                  </p>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-[#081024]">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Actions Logged</p>
                  <p className="text-base font-serif font-extrabold text-purple-600 dark:text-purple-400">
                    {selectedRecruiterData.metrics?.totalActions || 0}
                  </p>
                </div>
              </div>

            </div>
          )}

        </div>
        </ScrollReveal>
      )}

      {/* 18-Stage Horizontal Kanban Board */}
      <div id="pipeline-kanban-board" className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-[3600px]">
          {PIPELINE_STAGES.map((stage, idx) => {
            const stageCandidates = filteredCandidates.filter(c => c.stage === stage.id);
            
            // Color theme presets for columns in dark mode
            const columnColorStyles = [
              'dark:from-[#0f1d3e] dark:to-[#081126] dark:border-blue-500/40',
              'dark:from-[#1b103b] dark:to-[#0c061d] dark:border-purple-500/40',
              'dark:from-[#09263e] dark:to-[#04111d] dark:border-cyan-500/40',
              'dark:from-[#241a09] dark:to-[#120c04] dark:border-amber-500/40',
              'dark:from-[#082e1c] dark:to-[#03160d] dark:border-emerald-500/40',
            ];
            const columnStyle = columnColorStyles[idx % columnColorStyles.length];

            return (
              <div 
                key={stage.id}
                className={`w-72 bg-white dark:bg-gradient-to-b ${columnStyle} border border-slate-200 rounded-2xl p-4 flex flex-col justify-between shrink-0 min-h-[550px] shadow-lg text-slate-900 dark:text-white`}
              >
                <div>
                  {/* Stage Column Header */}
                  <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2.5 mb-3">
                    <div className="flex items-center space-x-2">
                      <span className={`w-3 h-3 rounded-full ${stage.color} shadow-sm`}></span>
                      <h3 className="font-serif font-bold text-slate-900 dark:text-white text-xs tracking-wide">{stage.title}</h3>
                    </div>
                    <span className="bg-amber-100 dark:bg-gold-500/20 text-amber-900 dark:text-gold-400 font-extrabold px-2.5 py-0.5 rounded-full text-[10px] border border-amber-300 dark:border-gold-500/40">
                      {stageCandidates.length}
                    </span>
                  </div>

                  {/* Candidates Cards in this Stage */}
                  <div className="space-y-3">
                    {stageCandidates.map((cand) => (
                      <div key={cand.id} className="p-4 bg-slate-50 dark:bg-gradient-to-b dark:from-[#121f3f] dark:to-[#0a1228] rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2.5 shadow-md hover:border-gold-500/70 hover:shadow-[0_8px_25px_rgba(212,175,55,0.15)] transition duration-200">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-serif font-extrabold text-slate-900 dark:text-white text-xs">{cand.name}</h4>
                            <p className="text-[10px] text-slate-600 dark:text-slate-400 font-mono font-bold">{cand.id} • {cand.nationality}</p>
                          </div>
                          <span className="font-mono text-[10px] text-amber-800 dark:text-gold-400 font-extrabold bg-amber-100 dark:bg-gold-500/20 px-2 py-0.5 rounded border border-amber-300 dark:border-gold-500/40">
                            {cand.score}% Score
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-800 dark:text-slate-200 font-bold">{cand.currentEmployer}</p>
                        
                        {cand.applications && cand.applications.length > 0 && (
                          <div className="p-1.5 bg-blue-50 dark:bg-blue-950/40 rounded-lg border border-blue-200 dark:border-blue-900/40 text-[10px]">
                            <span className="font-bold text-blue-700 dark:text-blue-300 block truncate">🎯 {cand.applications[0].jobTitle}</span>
                            <span className="text-slate-500 dark:text-slate-400 text-[9px] truncate block">{cand.applications[0].company}</span>
                          </div>
                        )}
                        
                        <div className="p-2 bg-slate-100 dark:bg-[#060a17] rounded-lg text-[10px] flex justify-between border border-slate-200 dark:border-slate-800">
                          <span className="text-slate-600 dark:text-slate-400 font-medium">Recruiter:</span>
                          <span className="text-slate-900 dark:text-white font-bold">{cand.assignedRecruiter}</span>
                        </div>

                        {/* Quick 1-Click Stage Shift Menu */}
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                          <span className="text-[9px] text-slate-600 dark:text-slate-400 font-extrabold uppercase block">Advance Stage:</span>
                          <div className="flex flex-wrap gap-1">
                            {PIPELINE_STAGES.map(s => (
                              <button
                                key={s.id}
                                onClick={() => updateCandidateStage(cand.id, s.id)}
                                className={`px-1.5 py-0.5 text-[9px] rounded font-bold transition ${
                                  s.id === cand.stage 
                                    ? 'bg-gold-500 text-navy-950 font-extrabold shadow-sm' 
                                    : 'bg-slate-200 dark:bg-[#0c1427] text-slate-800 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300 dark:hover:bg-navy-800 border border-slate-300 dark:border-navy-800'
                                }`}
                                title={`Move to ${s.title}`}
                              >
                                {s.title.substring(0, 4)}
                              </button>
                            ))}
                          </div>
                        </div>

                      </div>
                    ))}

                    {stageCandidates.length === 0 && (
                      <div className="p-8 text-center border-2 border-dashed border-slate-300 dark:border-slate-700/80 rounded-xl bg-slate-100/80 dark:bg-[#0a1329]/60 shadow-inner space-y-1">
                        <Inbox className="w-5 h-5 text-slate-400 dark:text-slate-500 mx-auto opacity-70" />
                        <p className="text-[11px] text-slate-700 dark:text-slate-300 font-bold italic">
                          No candidates in {stage.title}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Comprehensive Employee Work & Activity Modal (Day / Week / Month / Overall) */}
      {viewRecruiterModal && (() => {
        const ps = getPeriodSummary(viewRecruiterModal, workPeriod);
        const filteredTimelineAll = (viewRecruiterModal.activityTimeline || []).filter((item) => matchesPeriodDate(item, workPeriod));
        const timelineCategories = [...new Set(filteredTimelineAll.map((i) => i.category).filter(Boolean))];
        const filteredTimeline = filteredTimelineAll.filter((item) => {
          const catOk = timelineCategoryFilter === 'All' || item.category === timelineCategoryFilter;
          const q = timelineSearch.trim().toLowerCase();
          const searchOk =
            !q ||
            String(item.title || '').toLowerCase().includes(q) ||
            String(item.targetName || '').toLowerCase().includes(q) ||
            String(item.detail || '').toLowerCase().includes(q) ||
            String(item.status || '').toLowerCase().includes(q);
          return catOk && searchOk;
        });

        const filteredTasks = (viewRecruiterModal.tasks || []).filter((t) => matchesPeriodDate(t, workPeriod));
        const filteredInterviews = (viewRecruiterModal.interviews || []).filter((iv) => matchesPeriodDate(iv, workPeriod));
        const filteredPlacements = (viewRecruiterModal.placements || []).filter((pl) => matchesPeriodDate(pl, workPeriod));
        const filteredFollowUps = (viewRecruiterModal.followUpsAndVerifications || []).filter((fv) => matchesPeriodDate(fv, workPeriod));
        const filteredAttendance = (viewRecruiterModal.attendanceLogs || []).filter((at) => matchesPeriodDate(at, workPeriod));
        const filteredReports = (viewRecruiterModal.dailyReports || []).filter((rep) => matchesPeriodDate(rep, workPeriod));
        const assignedPipelineCandidates = candidates.filter((c) => matchesMemberCandidate(c, viewRecruiterModal.name));

        const categoryEntries = Object.entries(ps.categoryCounts || {}).sort((a, b) => b[1] - a[1]);

        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="glass-card bg-white dark:bg-[#0c152a] border border-gold-500/50 rounded-2xl max-w-5xl w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-slate-900 dark:text-white">
            
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center space-x-4">
                <div className="relative">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-navy-800 to-navy-950 text-gold-400 flex items-center justify-center font-serif font-extrabold text-lg border-2 border-gold-500 shadow-md">
                    {getInitials(viewRecruiterModal.name)}
                  </div>
                  <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-navy-950"></span>
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">{viewRecruiterModal.name}</h3>
                    <span className="text-[10px] font-mono bg-slate-100 dark:bg-navy-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                      {viewRecruiterModal.employeeId}
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded">
                      Today: {viewRecruiterModal.todayAttendanceStatus} ({viewRecruiterModal.todayHoursWorked || '0h 00m'})
                    </span>
                  </div>
                  <p className="text-gold-600 dark:text-gold-400 font-bold text-xs mt-0.5">
                    {viewRecruiterModal.role} • {viewRecruiterModal.department}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {viewRecruiterModal.email} • {viewRecruiterModal.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-start">
                {/* Timeframe Switcher (Day / Week / Month / Overall) */}
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-navy-900 p-1 rounded-xl border border-slate-200 dark:border-navy-800">
                  {WORK_PERIOD_LABELS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setWorkPeriod(p.id);
                        setTimelineCategoryFilter('All');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        workPeriod === p.id
                          ? 'bg-gold-500 text-navy-950 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-navy-800'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <button onClick={() => setViewRecruiterModal(null)} className="text-slate-400 hover:text-gold-500 transition cursor-pointer p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Day vs Week vs Month vs Overall Quick Comparison Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {WORK_PERIOD_LABELS.map((p) => {
                const s = getPeriodSummary(viewRecruiterModal, p.id);
                const isSelected = workPeriod === p.id;
                const rangeSub =
                  p.id === 'day'
                    ? dateWindows.todayStr
                    : p.id === 'week'
                    ? `${dateWindows.weekStartStr} → Today`
                    : p.id === 'month'
                    ? `${dateWindows.monthStartStr} → Today`
                    : 'All Time Records';
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setWorkPeriod(p.id);
                      setTimelineCategoryFilter('All');
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50/90 dark:bg-navy-900 border-gold-500 ring-1 ring-gold-500/40 shadow-sm'
                        : 'bg-slate-50 dark:bg-[#070e20] border-slate-200 dark:border-slate-800 hover:border-gold-500/50'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className={`text-[10px] font-extrabold uppercase ${isSelected ? 'text-gold-700 dark:text-gold-400' : 'text-slate-500 dark:text-slate-400'}`}>
                        {p.label}
                      </span>
                      <span className="text-[9px] text-slate-400 font-mono">{rangeSub}</span>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span className="text-base font-serif font-black text-slate-900 dark:text-white">
                        {s.totalActions || 0} <span className="text-[10px] font-sans font-normal text-slate-500">actions</span>
                      </span>
                      <span className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400">
                        {s.hoursWorkedFormatted || '0h 00m'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {s.tasksCompleted || 0} tasks • {s.interviewsCount || 0} interviews • {s.dailyReportsCount || 0} EOD
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Plain-English "What They Did On Their Dashboard" Summary */}
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-50/90 to-slate-50 dark:from-navy-900/90 dark:to-[#070e20] border border-amber-300/70 dark:border-gold-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-gold-400 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  Dashboard Work Summary ({WORK_PERIOD_LABELS.find((p) => p.id === workPeriod)?.label}) — {viewRecruiterModal.role}
                </span>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {ps.totalActions || 0} Total Recorded Actions • {ps.hoursWorkedFormatted || '0h 00m'} Worked
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {buildRoleWorkHighlights(viewRecruiterModal, ps).map((hl, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-[11px] font-semibold text-slate-800 dark:text-slate-200 shadow-2xs"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                    <span>{hl}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Selected Period Deep Metrics Bar (Role-Aware & Progress Highlighted) */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-slate-100 dark:bg-[#060b18] p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
              <div>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Total Work Done</p>
                <p className="font-bold text-sm text-gold-600 dark:text-gold-400">{ps.totalActions || 0}</p>
              </div>
              <div>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Hours Worked</p>
                <p className="font-bold text-sm text-cyan-600 dark:text-cyan-400 font-mono">
                  {ps.hoursWorkedFormatted || '0h 00m'} <span className="text-[10px] font-sans text-slate-500">({ps.attendanceDays || 0}d)</span>
                </p>
              </div>
              <div>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Tasks Done</p>
                <p className="font-bold text-sm text-blue-600 dark:text-blue-400">
                  {ps.tasksCompleted || 0} / {ps.tasksTotal || 0}
                </p>
              </div>
              <div>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Approvals / Shifts</p>
                <p className="font-bold text-sm text-amber-600 dark:text-amber-400">
                  {ps.approvalsCount || 0}
                </p>
              </div>
              <div>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Interviews / Placed</p>
                <p className="font-bold text-sm text-purple-600 dark:text-purple-400">
                  {ps.evaluatedInterviews || 0}/{ps.interviewsCount || 0} • <span className="text-emerald-600 dark:text-emerald-400">{ps.placedCount || 0}</span>
                </p>
              </div>
              <div>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold">Follow-Ups / EOD</p>
                <p className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  {(ps.verificationsCount || 0) + (ps.followUpsCount || 0)} / {ps.dailyReportsCount || 0}
                </p>
              </div>
            </div>

            {/* Work Breakdown By Category */}
            {categoryEntries.length > 0 && (
              <div className="p-3 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  <span>Work Type Breakdown ({WORK_PERIOD_LABELS.find((p) => p.id === workPeriod)?.label})</span>
                  <span>{filteredTimelineAll.length} Total Work Entries</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {categoryEntries.map(([cat, count]) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setModalActivityTab('timeline');
                        setTimelineCategoryFilter(timelineCategoryFilter === cat ? 'All' : cat);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                        timelineCategoryFilter === cat
                          ? 'bg-gold-500 text-navy-950 border-gold-500'
                          : 'bg-white dark:bg-navy-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-navy-700 hover:border-gold-500/60'
                      }`}
                    >
                      {cat}: <span className="font-black">{count}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Detailed Activity Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
              {[
                { id: 'timeline', label: `All Work Done (${filteredTimelineAll.length})` },
                { id: 'attendance', label: `Attendance & Hours (${filteredAttendance.length})` },
                { id: 'tasks', label: `Tasks (${filteredTasks.length})` },
                { id: 'interviews', label: `Interviews (${filteredInterviews.length})` },
                { id: 'placements', label: `Placements & Pipeline (${filteredPlacements.length + assignedPipelineCandidates.length})` },
                { id: 'verifications', label: `Verifications & Follow-Ups (${filteredFollowUps.length})` },
                { id: 'reports', label: `Daily EOD Reports (${filteredReports.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalActivityTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    modalActivityTab === t.id
                      ? 'bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950'
                      : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-navy-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Timeline Search & Category Filter */}
            {modalActivityTab === 'timeline' && (
              <div className="flex flex-col sm:flex-row gap-2 text-xs">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={timelineSearch}
                    onChange={(e) => setTimelineSearch(e.target.value)}
                    placeholder="Filter work entries by candidate, action, or remarks..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-navy-800 bg-slate-50 dark:bg-navy-900 text-slate-800 dark:text-slate-200 text-xs"
                  />
                </div>
                <select
                  value={timelineCategoryFilter}
                  onChange={(e) => setTimelineCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-navy-800 bg-slate-50 dark:bg-navy-900 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <option value="All">All Work Categories ({filteredTimelineAll.length})</option>
                  {timelineCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Tab Content */}
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {modalActivityTab === 'timeline' && (
                filteredTimeline.length > 0 ? (
                  filteredTimeline.map((item) => (
                    <div key={item.id} className="p-3 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${getCategoryBadgeClass(item.category)}`}>
                            {item.category}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">{item.title}</span>
                          {item.targetName && (
                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">• {item.targetName}</span>
                          )}
                        </div>
                        {item.detail && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">{item.detail}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {item.status && (
                          <span className="inline-block px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">
                            {item.status}
                          </span>
                        )}
                        <p className="text-[10px] text-slate-400 mt-0.5 font-mono">{formatActivityDate(item.timestamp)}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic p-6 text-center">
                    No work actions recorded in {WORK_PERIOD_LABELS.find((p) => p.id === workPeriod)?.label} for {viewRecruiterModal.name}.
                  </p>
                )
              )}

              {modalActivityTab === 'attendance' && (
                filteredAttendance.length > 0 ? (
                  filteredAttendance.map((at) => (
                    <div key={at.id} className="p-3 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          {at.workDate} • <span className="text-gold-600 dark:text-gold-400">{at.shiftName}</span>
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Check-In: <strong>{at.checkInAt ? formatActivityDate(at.checkInAt) : '—'}</strong> • Check-Out: <strong>{at.checkOutAt ? formatActivityDate(at.checkOutAt) : 'Active Session'}</strong>
                        </p>
                        {at.notes && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{at.notes}</p>}
                      </div>
                      <div className="text-right shrink-0 space-y-0.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          at.status === 'Late'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}>
                          {at.status}{at.lateMinutes > 0 ? ` (+${at.lateMinutes}m)` : ''}
                        </span>
                        <p className="font-mono font-bold text-blue-600 dark:text-blue-400 text-[11px]">{at.hoursFormatted}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic p-6 text-center">No attendance logs in this timeframe.</p>
                )
              )}

              {modalActivityTab === 'tasks' && (
                filteredTasks.length > 0 ? (
                  filteredTasks.map((tsk) => (
                    <div key={tsk.id} className="p-3 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-xl flex justify-between items-start gap-2 text-xs">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[9px] font-bold uppercase">{tsk.roleType}</span>
                          <p className="font-bold text-slate-900 dark:text-white">{tsk.title}</p>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Client/Candidate: {tsk.customerName || '—'} • Priority: {tsk.priority}</p>
                        {tsk.notes && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">{tsk.notes}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold text-[10px]">{tsk.status}</span>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono">{formatActivityDate(tsk.date)}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic p-6 text-center">No HR task assignments recorded in this timeframe.</p>
                )
              )}

              {modalActivityTab === 'interviews' && (
                filteredInterviews.length > 0 ? (
                  filteredInterviews.map((iv) => (
                    <div key={iv.id} className="p-3 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-xl flex justify-between items-start gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{iv.candidateName} — {iv.roundName}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">{iv.jobTitle} @ {iv.companyName}</p>
                        {iv.remarks && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">{iv.remarks}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-700 dark:text-purple-300 font-bold text-[10px]">
                          {iv.recommendation || iv.status}{iv.averageScore ? ` (${iv.averageScore}/10)` : ''}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono">{formatActivityDate(iv.date)}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic p-6 text-center">No interviews or evaluations recorded in this timeframe.</p>
                )
              )}

              {modalActivityTab === 'placements' && (
                <>
                  {filteredPlacements.map((pl) => (
                    <div key={pl.candidateId} className="p-2.5 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-lg flex justify-between items-center text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{pl.candidateName} ({pl.candidateId})</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">{pl.jobTitle} @ {pl.companyName}</p>
                      </div>
                      <span className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded text-[10px]">
                        {pl.finalPlacementStatus || pl.pipelineStage}
                      </span>
                    </div>
                  ))}
                  {assignedPipelineCandidates.map(cand => (
                    <div key={cand.id} className="p-2.5 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-lg flex justify-between items-center text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{cand.name}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">{cand.id} • {cand.currentEmployer}</p>
                      </div>
                      <span className="bg-gold-500/20 text-gold-700 dark:text-gold-400 font-bold px-2 py-0.5 rounded text-[10px] uppercase">
                        {cand.stage}
                      </span>
                    </div>
                  ))}
                  {filteredPlacements.length === 0 && assignedPipelineCandidates.length === 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 italic p-6 text-center">No placement or pipeline candidates recorded in this timeframe.</p>
                  )}
                </>
              )}

              {modalActivityTab === 'verifications' && (
                filteredFollowUps.length > 0 ? (
                  filteredFollowUps.map((fv) => (
                    <div key={fv.id} className="p-3 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-xl flex justify-between items-start gap-2 text-xs">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[9px] font-bold uppercase">{fv.kind}</span>
                          <p className="font-bold text-slate-900 dark:text-white">{fv.title}</p>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{fv.target}</p>
                        {fv.notes && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">{fv.notes}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">{fv.status}</span>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono">{formatActivityDate(fv.date)}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic p-6 text-center">No verifications or follow-up actions in this timeframe.</p>
                )
              )}

              {modalActivityTab === 'reports' && (
                filteredReports.length > 0 ? (
                  filteredReports.map((rep) => (
                    <div key={rep.id} className="p-3.5 bg-slate-50 dark:bg-[#070e20] border border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5 text-xs">
                      <div className="flex justify-between font-bold">
                        <span className="text-gold-600 dark:text-gold-400">
                          EOD Report — {rep.reportDate} ({rep.workingHoursAtReport || '0h 00m'} logged)
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">{formatActivityDate(rep.submittedAt)}</span>
                      </div>
                      <p className="text-slate-800 dark:text-slate-200"><strong>Work Completed:</strong> {rep.workCompleted}</p>
                      {rep.tasksCompleted && <p className="text-slate-600 dark:text-slate-300 text-[11px]"><strong>Tasks Completed:</strong> {rep.tasksCompleted}</p>}
                      {rep.workInProgress && <p className="text-slate-600 dark:text-slate-300 text-[11px]"><strong>In Progress:</strong> {rep.workInProgress}</p>}
                      {rep.issuesBlockers && <p className="text-rose-600 dark:text-rose-400 text-[11px]"><strong>Blockers:</strong> {rep.issuesBlockers}</p>}
                      {rep.plannedNextSteps && <p className="text-slate-600 dark:text-slate-300 text-[11px]"><strong>Next Steps:</strong> {rep.plannedNextSteps}</p>}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic p-6 text-center">No Daily Work Reports submitted in this timeframe.</p>
                )
              )}
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => {
                  setSelectedRecruiter(viewRecruiterModal.name);
                  setViewRecruiterModal(null);
                }}
                className="px-4 py-2 bg-gold-500 text-navy-950 font-bold text-xs rounded-xl shadow-gold-glow hover:opacity-95 transition cursor-pointer"
              >
                Filter Pipeline to {viewRecruiterModal.name}
              </button>
              <button
                onClick={() => setViewRecruiterModal(null)}
                className="px-4 py-2 bg-slate-200 dark:bg-navy-800 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl hover:bg-slate-300 transition cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </div>
        );
      })()}

    </div>
  );
};
