import React, { useState, useEffect, useCallback, useMemo } from 'react';
import ScrollReveal from '../../components/ScrollReveal';
import { useCrm } from '../context/CrmContext';
import {
  Users,
  Clock,
  Calendar,
  CheckCircle2,
  Award,
  XCircle,
  PauseCircle,
  RotateCcw,
  Search,
  Eye,
  CalendarPlus,
  Play,
  ClipboardCheck,
  History,
  X,
  FileText,
  Briefcase,
  UserCheck,
  Bell,
  ExternalLink,
  ShieldCheck,
  MapPin,
  Link2
} from 'lucide-react';

const INTERVIEW_MODES = ['Online', 'Offline', 'Phone'];
const INTERVIEW_STATUSES = [
  'Scheduling Pending',
  'Confirmation Pending',
  'Confirmed',
  'Scheduled',
  'Rescheduled',
  'Completed',
  'Candidate No-Show',
  'Feedback Pending'
];
const FINAL_RECOMMENDATIONS = [
  'Selected',
  'Rejected',
  'On Hold',
  'Next Round Recommended'
];

const STATUS_BADGE_MAP = {
  Pending: 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30',
  'Scheduling Pending': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30',
  'Confirmation Pending': 'bg-yellow-100 dark:bg-yellow-500/20 text-yellow-800 dark:text-yellow-300 border-yellow-300 dark:border-yellow-500/30',
  Scheduled: 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-500/30',
  Confirmed: 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-500/30',
  Completed: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
  Selected: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
  Rejected: 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30',
  'On Hold': 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600',
  'Next Round Recommended': 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-500/30',
  'Second Round Required': 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-500/30',
  'Re-interview Required': 'bg-orange-100 dark:bg-orange-500/20 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-500/30',
  Rescheduled: 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 border-cyan-300 dark:border-cyan-500/30',
  'Feedback Pending': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30',
  'Candidate No-Show': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30',
  'Candidate Absent': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30'
};

const getLatestRound = (cand) => {
  const rounds = cand?.interviewRounds || [];
  if (rounds.length === 0) return null;
  const pending = rounds.slice().reverse().find((r) => !r.finalRecommendation);
  return pending || rounds[rounds.length - 1];
};

const isNextRoundRec = (rec) =>
  ['Next Round Recommended', 'Second Round Required', 'Re-interview Required'].includes(rec);

export const CrmInterviewManagement = ({ initialTab = 'queue' }) => {
  const { crmToken, setCrmToken, currentRole, currentEmployee, user, employees } = useCrm();
  const [candidates, setCandidates] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  // Modals
  const [profileCandidate, setProfileCandidate] = useState(null);
  const [scheduleCandidate, setScheduleCandidate] = useState(null);
  const [evaluateTarget, setEvaluateTarget] = useState(null);
  const [historyCandidate, setHistoryCandidate] = useState(null);

  const isExecutiveOverride = currentRole === 'Super Admin' || currentRole === 'Admin' || currentRole === 'HR Lead';
  const isInterviewerOnly = currentRole === 'Interviewer';

  const [scheduleForm, setScheduleForm] = useState({
    roundNumber: 1,
    roundName: 'Round 1 — Technical Assessment',
    interviewerId: '',
    interviewerName: '',
    interviewDate: new Date().toISOString().slice(0, 10),
    interviewTime: '11:00',
    interviewMode: 'Online',
    meetingLink: '',
    officeLocation: 'Revival International Hub',
    instructions: '',
    status: 'Scheduled'
  });

  const [evalForm, setEvalForm] = useState({
    scoreTechnical: 4,
    scoreCommunication: 4,
    scoreProblemSolving: 4,
    scoreJobKnowledge: 4,
    scoreOverall: 4,
    strengths: '',
    areasOfImprovement: '',
    interviewerRemarks: '',
    finalRecommendation: 'Selected'
  });

  const ensureToken = useCallback(async () => {
    if (crmToken) return crmToken;
    try {
      const res = await fetch('/api/crm/auth/preview-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole: currentRole || 'Interviewer',
          targetEmail: user?.email || currentEmployee?.email,
          employeeId: currentEmployee?.employeeId || user?.employeeId || user?.id
        })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success && json.token) {
        setCrmToken?.(json.token);
        return json.token;
      }
    } catch (_) {}
    return '';
  }, [crmToken, currentRole, user, currentEmployee, setCrmToken]);

  const buildHeaders = useCallback(async () => {
    const token = await ensureToken();
    const h = {
      'Content-Type': 'application/json',
      'x-crm-user': currentEmployee?.name || user?.name || 'Interviewer',
      'x-crm-role': currentRole || 'Interviewer',
      'x-crm-employee-id': currentEmployee?.employeeId || user?.employeeId || currentEmployee?.id || '',
      'x-crm-email': currentEmployee?.email || user?.email || ''
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [ensureToken, currentEmployee, user, currentRole]);

  const interviewersList = useMemo(() => {
    return (employees || []).filter((e) => e.role === 'Interviewer');
  }, [employees]);

  const loadData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const headers = await buildHeaders();
      const params = new URLSearchParams();
      params.set('role', currentRole || 'Interviewer');
      if (currentEmployee?.employeeId || user?.employeeId || currentEmployee?.id) {
        params.set('employeeId', currentEmployee?.employeeId || user?.employeeId || currentEmployee?.id);
      }
      if (currentEmployee?.name || user?.name) {
        params.set('employeeName', currentEmployee?.name || user?.name);
      }

      const [candRes, actRes] = await Promise.all([
        fetch(`/api/interview-placement/candidates?${params.toString()}`, { cache: 'no-store', headers }),
        fetch('/api/interview-placement/activity', { cache: 'no-store', headers })
      ]);
      const candData = await candRes.json().catch(() => ({}));
      const actData = await actRes.json().catch(() => ({}));
      if (candRes.ok && candData.success) {
        setCandidates(candData.candidates || []);
      }
      if (actRes.ok && actData.success) {
        const assignedIds = new Set((candData.candidates || []).map((c) => c.candidateId));
        const rawLogs = actData.logs || [];
        const rawNotifs = actData.notifications || [];
        setActivityLogs(isInterviewerOnly ? rawLogs.filter((l) => assignedIds.has(l.candidateId)) : rawLogs);
        setNotifications(
          isInterviewerOnly
            ? rawNotifs.filter((n) => n.targetRole === 'Interviewer' || n.targetRole === 'All' || assignedIds.has(n.candidateId))
            : rawNotifs
        );
      }
    } catch (err) {
      console.error('Failed to load Interview Management data:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [buildHeaders, currentRole, currentEmployee, user, isInterviewerOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleSync = () => loadData(true);
    window.addEventListener('focus', handleSync);
    window.addEventListener('sir-interview-queue-updated', handleSync);
    const timer = setInterval(handleSync, 12000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('sir-interview-queue-updated', handleSync);
    };
  }, [loadData]);

  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const allScheduledRounds = useMemo(() => {
    const list = [];
    for (const c of candidates) {
      for (const r of (c.interviewRounds || [])) {
        list.push({
          ...r,
          candidateName: c.name,
          candidateEmail: c.email,
          candidatePhone: c.phone,
          candidateObj: c
        });
      }
    }
    return list.sort((a, b) => `${a.interviewDate} ${a.interviewTime}`.localeCompare(`${b.interviewDate} ${b.interviewTime}`));
  }, [candidates]);

  // Real DB KPIs matching Section 1 requirements strictly
  const kpis = useMemo(() => {
    const totalAssignedInterviews = allScheduledRounds.length > 0
      ? Math.max(allScheduledRounds.length, candidates.length)
      : candidates.length;
    const interviewsToday = allScheduledRounds.filter((r) => r.interviewDate === todayISO).length;
    const upcomingInterviews = allScheduledRounds.filter(
      (r) =>
        r.interviewDate &&
        r.interviewDate > todayISO &&
        r.status !== 'Completed' &&
        !r.finalRecommendation
    ).length;
    const completedInterviews = allScheduledRounds.filter(
      (r) => r.status === 'Completed' || Boolean(r.finalRecommendation)
    ).length;
    const pendingEvaluations = candidates.filter((c) => {
      const latest = getLatestRound(c);
      if (latest) return !latest.finalRecommendation;
      return !c.latestInterviewResult;
    }).length;
    const selectedCandidates = candidates.filter(
      (c) => c.latestInterviewResult === 'Selected' || (c.interviewRounds || []).some((r) => r.finalRecommendation === 'Selected')
    ).length;
    const rejectedCandidates = candidates.filter(
      (c) => c.latestInterviewResult === 'Rejected' || (c.interviewRounds || []).some((r) => r.finalRecommendation === 'Rejected')
    ).length;
    const nextRoundCandidates = candidates.filter(
      (c) =>
        isNextRoundRec(c.latestInterviewResult) ||
        isNextRoundRec(c.interviewStatus) ||
        (c.interviewRounds || []).some((r) => isNextRoundRec(r.finalRecommendation))
    ).length;

    return {
      totalAssignedInterviews,
      interviewsToday,
      upcomingInterviews,
      completedInterviews,
      pendingEvaluations,
      selectedCandidates,
      rejectedCandidates,
      nextRoundCandidates
    };
  }, [candidates, allScheduledRounds, todayISO]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return candidates.filter((c) => {
      const latestRound = getLatestRound(c);
      if (activeTab === 'evaluations') {
        const needsEval = latestRound ? !latestRound.finalRecommendation : !c.latestInterviewResult;
        if (!needsEval) return false;
      }
      if (activeTab === 'history') {
        const hasDone = Boolean(c.latestInterviewResult) || (c.interviewRounds || []).some((r) => Boolean(r.finalRecommendation));
        if (!hasDone) return false;
      }
      const matchesSearch = !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.candidateId || '').toLowerCase().includes(q) ||
        (c.jobTitle || '').toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q);

      const effStatus = latestRound?.status || c.interviewStatus || 'Pending';
      const matchesStatus =
        statusFilter === 'all' ||
        effStatus === statusFilter ||
        c.interviewStatus === statusFilter ||
        c.latestInterviewResult === statusFilter ||
        (statusFilter === 'Today' && latestRound?.interviewDate === todayISO) ||
        (statusFilter === 'Pending Evaluation' && (!latestRound ? !c.latestInterviewResult : !latestRound.finalRecommendation));

      const matchesScope = scopeFilter === 'all' || c.domesticOrInternational === scopeFilter;
      return matchesSearch && matchesStatus && matchesScope;
    });
  }, [candidates, activeTab, searchQuery, statusFilter, scopeFilter, todayISO]);

  const handleAssignInterviewer = async (candidateId, interviewerName) => {
    const emp = interviewersList.find((e) => e.name === interviewerName);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/candidates/${encodeURIComponent(candidateId)}/assign`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          assignedInterviewerId: emp?.employeeId || emp?.id || '',
          assignedInterviewerName: interviewerName
        })
      });
      if (res.ok) {
        setFeedbackBanner({ type: 'success', text: `Assigned ${interviewerName || 'Unassigned'} to candidate.` });
        await loadData();
      } else {
        const d = await res.json().catch(() => ({}));
        setFeedbackBanner({ type: 'error', text: d.message || 'Failed to assign interviewer.' });
      }
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Failed to assign interviewer.' });
    }
  };

  const handleUpdateAttendanceStatus = async (cand, nextStatus) => {
    const round = getLatestRound(cand);
    if (!round?.id) {
      setFeedbackBanner({ type: 'error', text: 'Interview round must be scheduled first before updating attendance status.' });
      return;
    }
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/interviews/${encodeURIComponent(round.id)}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: nextStatus, candidateName: cand.name })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setFeedbackBanner({ type: 'error', text: data.message || 'Unable to update status.' });
        return;
      }
      setFeedbackBanner({ type: 'success', text: `Updated interview status for ${cand.name} to ${nextStatus}.` });
      await loadData(true);
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Failed to update interview status.' });
    }
  };

  const openScheduleModal = (cand) => {
    const nextRoundNum = (cand.interviewRounds?.length || 0) + 1;
    setScheduleCandidate(cand);
    setScheduleForm({
      roundNumber: nextRoundNum,
      roundName: `Round ${nextRoundNum} — ${nextRoundNum > 1 ? 'Technical Deep-Dive' : 'Technical Assessment'}`,
      interviewerId: cand.assignedInterviewerId || '',
      interviewerName: cand.assignedInterviewerName || '',
      interviewDate: new Date().toISOString().slice(0, 10),
      interviewTime: '11:00',
      interviewMode: 'Online',
      meetingLink: '',
      officeLocation: 'Revival International Hub',
      instructions: '',
      status: 'Scheduled'
    });
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleCandidate) return;
    try {
      const headers = await buildHeaders();
      const emp = interviewersList.find((x) => x.name === scheduleForm.interviewerName || (x.employeeId || x.id) === scheduleForm.interviewerId);
      const res = await fetch('/api/interview-placement/interviews/schedule', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...scheduleForm,
          interviewerId: emp?.employeeId || emp?.id || scheduleForm.interviewerId,
          interviewerName: emp?.name || scheduleForm.interviewerName,
          candidateId: scheduleCandidate.candidateId,
          candidateName: scheduleCandidate.name,
          jobId: scheduleCandidate.jobId,
          jobTitle: scheduleCandidate.jobTitle,
          companyName: scheduleCandidate.companyName
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setFeedbackBanner({ type: 'error', text: data.message || 'Failed to schedule interview.' });
        return;
      }
      setScheduleCandidate(null);
      setFeedbackBanner({ type: 'success', text: `Interview scheduled for ${scheduleCandidate.name}.` });
      await loadData();
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Network error while scheduling interview.' });
    }
  };

  const openEvaluateModal = async (cand, specificRound = null) => {
    let targetRound = specificRound || getLatestRound(cand);
    if (!targetRound) {
      if (isExecutiveOverride) {
        const headers = await buildHeaders();
        const res = await fetch('/api/interview-placement/interviews/schedule', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            candidateId: cand.candidateId,
            candidateName: cand.name,
            jobId: cand.jobId,
            jobTitle: cand.jobTitle,
            companyName: cand.companyName,
            roundNumber: 1,
            roundName: 'Round 1 — Live Interview',
            interviewerId: cand.assignedInterviewerId || currentEmployee?.employeeId || '',
            interviewerName: cand.assignedInterviewerName || currentEmployee?.name || user?.name || 'Interviewer',
            interviewDate: new Date().toISOString().slice(0, 10),
            interviewTime: new Date().toTimeString().slice(0, 5),
            interviewMode: 'Online',
            status: 'Confirmed'
          })
        });
        const data = await res.json().catch(() => ({}));
        targetRound = data.round;
      } else {
        setFeedbackBanner({
          type: 'error',
          text: `No scheduled interview round found for ${cand.name} yet. Wait for Placement Coordinator to schedule the interview session.`
        });
        return;
      }
    }
    setEvaluateTarget({ candidate: cand, round: targetRound });
    setEvalForm({
      scoreTechnical: targetRound?.scoreTechnical || 4,
      scoreCommunication: targetRound?.scoreCommunication || 4,
      scoreProblemSolving: targetRound?.scoreProblemSolving || 4,
      scoreJobKnowledge: targetRound?.scoreJobKnowledge || 4,
      scoreOverall: targetRound?.scoreOverall || 4,
      strengths: targetRound?.strengths || '',
      areasOfImprovement: targetRound?.areasOfImprovement || '',
      interviewerRemarks: targetRound?.interviewerRemarks || '',
      finalRecommendation:
        FINAL_RECOMMENDATIONS.includes(targetRound?.finalRecommendation)
          ? targetRound.finalRecommendation
          : 'Selected'
    });
  };

  const handleSubmitEvaluation = async (e) => {
    e.preventDefault();
    if (!evaluateTarget?.round?.id) return;
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/interviews/${encodeURIComponent(evaluateTarget.round.id)}/evaluate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...evalForm,
          candidateName: evaluateTarget.candidate.name
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setFeedbackBanner({ type: 'error', text: data.message || 'Failed to submit evaluation.' });
        return;
      }
      setEvaluateTarget(null);
      window.dispatchEvent(new Event('sir-interview-queue-updated'));
      setFeedbackBanner({
        type: 'success',
        text:
          evalForm.finalRecommendation === 'Selected'
            ? `${evaluateTarget.candidate.name} marked Selected! Evaluation shared with Placement Coordinator, HR Operations & Super Admin.`
            : `Evaluation submitted for ${evaluateTarget.candidate.name} (${evalForm.finalRecommendation}). Visible to Placement Coordinator, HR Operations & Super Admin.`
      });
      await loadData();
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Network error while submitting evaluation.' });
    }
  };

  const evalAverage = (
    (Number(evalForm.scoreTechnical) +
      Number(evalForm.scoreCommunication) +
      Number(evalForm.scoreProblemSolving) +
      Number(evalForm.scoreJobKnowledge) +
      Number(evalForm.scoreOverall)) / 5
  ).toFixed(2);

  return (
    <ScrollReveal>
      <div className="space-y-6 text-xs font-sans">
        {/* Header */}
        <div className="bg-white dark:bg-navy-950 p-6 rounded-3xl border border-slate-200 dark:border-navy-800 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-gold-500/15 text-gold-700 dark:text-gold-400 border border-gold-500/30 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
                {isInterviewerOnly ? 'Interviewer Role Workspace' : 'Interview Oversight • Technical Panel'}
              </span>
              {isInterviewerOnly && (
                <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[10px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Assigned Interviews Only
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
              {isInterviewerOnly ? 'Interviewer Dashboard & Candidate Evaluations' : 'Interview Management & Evaluation Oversight'}
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              {isInterviewerOnly
                ? 'Review candidate profiles & resumes, conduct assigned interviews, and submit evaluations. Offer letters & placement tracking are handled separately by the Placement Coordinator.'
                : 'Monitor assigned interviews, upcoming interview schedules, and submitted evaluation outcomes across the recruitment pipeline.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'queue', label: `Assigned Interviews (${candidates.length})` },
              { id: 'evaluations', label: `Pending Evaluations (${kpis.pendingEvaluations})` },
              { id: 'history', label: `Completed (${kpis.completedInterviews})` },
              { id: 'calendar', label: `Calendar (${allScheduledRounds.length})`, icon: Calendar },
              { id: 'notifications', label: `Alerts (${notifications.length})`, icon: Bell }
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                    activeTab === t.id
                      ? 'bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950'
                      : 'bg-slate-100 dark:bg-navy-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-800'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" />}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {feedbackBanner && (
          <div className={`p-3.5 rounded-2xl border font-bold flex items-center justify-between ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}>
            <span>{feedbackBanner.text}</span>
            <button type="button" onClick={() => setFeedbackBanner(null)} className="underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* 8 Exact Live DB KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { label: 'Total Assigned Interviews', value: kpis.totalAssignedInterviews, icon: Users, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'Interviews Today', value: kpis.interviewsToday, icon: Clock, color: 'text-indigo-600 dark:text-indigo-400' },
            { label: 'Upcoming Interviews', value: kpis.upcomingInterviews, icon: Calendar, color: 'text-cyan-600 dark:text-cyan-400' },
            { label: 'Completed Interviews', value: kpis.completedInterviews, icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Pending Evaluations', value: kpis.pendingEvaluations, icon: ClipboardCheck, color: 'text-amber-600 dark:text-amber-400' },
            { label: 'Selected Candidates', value: kpis.selectedCandidates, icon: Award, color: 'text-emerald-700 dark:text-emerald-300' },
            { label: 'Rejected Candidates', value: kpis.rejectedCandidates, icon: XCircle, color: 'text-rose-600 dark:text-rose-400' },
            { label: 'Next Round Candidates', value: kpis.nextRoundCandidates, icon: RotateCcw, color: 'text-purple-600 dark:text-purple-400' }
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 p-4 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 leading-tight">{k.label}</span>
                  <Icon className={`w-4 h-4 shrink-0 ${k.color}`} />
                </div>
                <p className={`font-serif text-2xl font-bold ${k.color}`}>{k.value}</p>
              </div>
            );
          })}
        </div>

        {/* TABLE VIEW: Assigned Interviews / Pending Evaluations / Completed History */}
        {['queue', 'evaluations', 'history'].includes(activeTab) && (
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search candidate name, email, contact, job position, company..."
                  className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold focus:outline-none focus:border-gold-500"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="all">All Interview Statuses</option>
                  <option value="Today">Interviews Today</option>
                  <option value="Pending Evaluation">Pending Evaluation</option>
                  {INTERVIEW_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                  {FINAL_RECOMMENDATIONS.map((r) => (
                    <option key={r} value={r}>Result: {r}</option>
                  ))}
                </select>
                <select
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="all">Domestic &amp; International</option>
                  <option value="Domestic">Domestic</option>
                  <option value="International">International</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="py-10 text-center text-slate-500 font-bold">Loading assigned interviews from database...</div>
            ) : filteredCandidates.length === 0 ? (
              <div className="py-12 text-center bg-slate-50 dark:bg-navy-950 rounded-2xl border border-dashed border-slate-300 dark:border-navy-800 space-y-1">
                <p className="font-serif text-base font-bold text-slate-700 dark:text-slate-200">
                  {activeTab === 'evaluations'
                    ? 'No Pending Evaluations Right Now'
                    : activeTab === 'history'
                    ? 'No Completed Interview Evaluations Yet'
                    : 'No Assigned Interviews Found'}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {isInterviewerOnly
                    ? 'Only interviews explicitly assigned to your Interviewer account appear here.'
                    : 'Candidates assigned to Interviewers appear here with full live status tracking.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                      <th className="p-3 whitespace-nowrap">Candidate Name</th>
                      <th className="p-3 whitespace-nowrap">Candidate Email</th>
                      <th className="p-3 whitespace-nowrap">Contact Number</th>
                      <th className="p-3 whitespace-nowrap">Job Position</th>
                      <th className="p-3 whitespace-nowrap">Company Name</th>
                      <th className="p-3 whitespace-nowrap">Interview Round</th>
                      <th className="p-3 whitespace-nowrap">Interview Date</th>
                      <th className="p-3 whitespace-nowrap">Interview Time</th>
                      <th className="p-3 whitespace-nowrap">Interview Mode</th>
                      <th className="p-3 whitespace-nowrap">Interview Status</th>
                      <th className="p-3 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {filteredCandidates.map((c) => {
                      const latestRound = getLatestRound(c);
                      const effStatus = latestRound?.status || c.interviewStatus || 'Pending';
                      const statusBadge = STATUS_BADGE_MAP[c.latestInterviewResult || effStatus] || STATUS_BADGE_MAP.Pending;
                      const roundEvaluated = Boolean(latestRound?.finalRecommendation || c.latestInterviewResult);
                      return (
                        <tr key={c.candidateId} className="hover:bg-slate-50 dark:hover:bg-navy-950/60 transition">
                          <td className="p-3 whitespace-nowrap">
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            <p className="text-[10px] font-mono text-gold-700 dark:text-gold-400">{c.candidateId}</p>
                          </td>
                          <td className="p-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">{c.email || '—'}</td>
                          <td className="p-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{c.phone || '—'}</td>
                          <td className="p-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">{c.jobTitle || '—'}</td>
                          <td className="p-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">{c.companyName || '—'}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {latestRound?.roundName || 'Awaiting Schedule'}
                            </span>
                            {!isInterviewerOnly && c.assignedInterviewerName && (
                              <p className="text-[10px] text-slate-500">Panel: {c.assignedInterviewerName}</p>
                            )}
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {latestRound?.interviewDate || 'Not Set'}
                          </td>
                          <td className="p-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {latestRound?.interviewTime || '—'}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="inline-flex px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-navy-800 font-bold text-slate-700 dark:text-slate-300">
                              {latestRound?.interviewMode || 'Online'}
                            </span>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <div className="space-y-1">
                              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${statusBadge}`}>
                                {c.latestInterviewResult || effStatus}
                              </span>
                              {c.latestInterviewScore && (
                                <p className="text-[10px] font-bold text-gold-700 dark:text-gold-400">
                                  Score: {c.latestInterviewScore}/5
                                </p>
                              )}
                              {latestRound && !latestRound.finalRecommendation && (
                                <select
                                  value={effStatus}
                                  onChange={(e) => handleUpdateAttendanceStatus(c, e.target.value)}
                                  className="block mt-1 bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-lg px-2 py-0.5 text-[10px] font-bold"
                                  title="Update Interview Attendance / Progress"
                                >
                                  {['Confirmed', 'Scheduled', 'Candidate No-Show', 'Feedback Pending'].map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </td>
                          <td className="p-3 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setProfileCandidate(c)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                title="Open Candidate Interview Profile & Resume"
                              >
                                <Eye className="w-3.5 h-3.5" /> Profile
                              </button>
                              {isExecutiveOverride && (
                                <button
                                  type="button"
                                  onClick={() => openScheduleModal(c)}
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-100 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Schedule Interview Round"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5" /> Schedule
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEvaluateModal(c, latestRound)}
                                className={`px-2.5 py-1.5 rounded-lg font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                                  roundEvaluated
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : 'bg-gold-500 text-navy-950 hover:opacity-90'
                                }`}
                                title={roundEvaluated ? 'View / Update Evaluation' : 'Conduct Interview & Submit Evaluation'}
                              >
                                <ClipboardCheck className="w-3.5 h-3.5" /> {roundEvaluated ? 'Evaluated' : 'Evaluate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setHistoryCandidate(c)}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                title="Previous Interview History"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: INTERVIEW CALENDAR */}
        {activeTab === 'calendar' && (
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Assigned Interview Schedule &amp; Calendar</h3>
            {allScheduledRounds.length === 0 ? (
              <p className="text-slate-500 py-6 text-center">No scheduled interviews yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {allScheduledRounds.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white text-sm">{r.candidateName}</span>
                        {r.interviewDate === todayISO && (
                          <span className="ml-2 px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">TODAY</span>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE_MAP[r.finalRecommendation || r.status] || STATUS_BADGE_MAP.Scheduled}`}>
                        {r.finalRecommendation || r.status}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 font-semibold">{r.roundName} • {r.jobTitle}</p>
                    <p className="text-slate-500">{r.companyName}</p>
                    <p className="font-mono text-gold-700 dark:text-gold-400 font-bold">
                      {r.interviewDate} at {r.interviewTime} ({r.interviewMode})
                    </p>
                    {r.meetingLink && (
                      <a href={r.meetingLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 underline inline-flex items-center gap-1">
                        <Link2 className="w-3 h-3" /> Join Meeting Link <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {r.officeLocation && (
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {r.officeLocation}
                      </p>
                    )}
                    <div className="pt-2 flex justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setProfileCandidate(r.candidateObj)}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-navy-800 font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" /> Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => openEvaluateModal(r.candidateObj, r)}
                        className="px-3 py-1.5 rounded-xl bg-gold-500 text-navy-950 font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" /> {r.finalRecommendation ? 'View Evaluation' : 'Conduct & Evaluate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: NOTIFICATIONS & ACTIVITY */}
        {activeTab === 'notifications' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 space-y-3">
              <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Interview Alerts &amp; Notifications</h3>
              {notifications.length === 0 ? (
                <p className="text-slate-500">No interview notifications yet.</p>
              ) : notifications.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <p className="font-bold text-slate-900 dark:text-white">{n.title}</p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 space-y-3">
              <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Assigned Interview Activity</h3>
              {activityLogs.length === 0 ? (
                <p className="text-slate-500">No activity recorded yet.</p>
              ) : activityLogs.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <div className="flex justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{a.action}</span>
                    <span className="text-[10px] text-slate-400">{new Date(a.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">
                    {a.candidateName} • By {a.employeeName} ({a.employeeRole})
                  </p>
                  {a.remarks && <p className="text-[11px] text-slate-500 mt-0.5">{a.remarks}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* CANDIDATE INTERVIEW PROFILE MODAL */}
      {profileCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">{profileCandidate.name}</h2>
                <p className="text-slate-500">{profileCandidate.candidateId} • {profileCandidate.jobTitle} at {profileCandidate.companyName}</p>
              </div>
              <button type="button" onClick={() => setProfileCandidate(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Candidate Basic Information */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                <h4 className="font-extrabold uppercase text-[11px] text-gold-700 dark:text-gold-400 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Candidate Basic Information</h4>
                <p><strong>Full Name:</strong> {profileCandidate.name}</p>
                <p><strong>Email:</strong> {profileCandidate.email || '—'}</p>
                <p><strong>Contact Number:</strong> {profileCandidate.phone || '—'}</p>
                <p><strong>Nationality / Location:</strong> {profileCandidate.nationality || '—'} • {profileCandidate.currentLocation || '—'}</p>
                <p><strong>Total Experience:</strong> {profileCandidate.totalExperience || '—'}</p>
                <p><strong>Notice Period:</strong> {profileCandidate.noticePeriod || '—'}</p>
              </div>

              {/* Applied Job Position & Relevant Skills */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                <h4 className="font-extrabold uppercase text-[11px] text-gold-700 dark:text-gold-400 flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" /> Applied Job Position &amp; Relevant Skills</h4>
                <p><strong>Applied Job Position:</strong> {profileCandidate.jobTitle}</p>
                <p><strong>Company Name:</strong> {profileCandidate.companyName}</p>
                <p><strong>Job Location:</strong> {profileCandidate.jobLocation} ({profileCandidate.domesticOrInternational})</p>
                <p><strong>Education:</strong> {profileCandidate.education || '—'}</p>
                <div>
                  <strong>Relevant Skills:</strong>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {String(profileCandidate.skills || 'Not specified')
                      .split(',')
                      .map((sk) => sk.trim())
                      .filter(Boolean)
                      .map((sk, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-full bg-gold-500/15 text-gold-800 dark:text-gold-300 text-[10px] font-bold border border-gold-500/30">
                          {sk}
                        </span>
                      ))}
                  </div>
                </div>
              </div>

              {/* Resume & Verified Docs (Read-Only) */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-2">
                <h4 className="font-extrabold uppercase text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Resume &amp; HR Verification (Read-Only)</h4>
                <p><strong>HR Screening Result:</strong> {profileCandidate.hrScreeningResult}</p>
                <p><strong>Document Verification:</strong> {profileCandidate.docVerificationStatus}</p>
                <p><strong>HR Remarks:</strong> {profileCandidate.hrRemarks}</p>
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {profileCandidate.resumeUrl ? (
                    <a href={profileCandidate.resumeUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                      Open Resume ({profileCandidate.resumeName || 'CV'}) <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-500 italic">No resume URL uploaded yet</span>
                  )}
                  {(profileCandidate.verifiedDocuments || []).map((doc) => (
                    <a key={doc.id} href={doc.fileUrl || '#'} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                      {doc.documentType || doc.fileName} <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              </div>

              {/* Interview Schedule & Assigned Round */}
              <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 space-y-2">
                <h4 className="font-extrabold uppercase text-[11px] text-blue-700 dark:text-blue-300 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Assigned Interview Round &amp; Schedule</h4>
                {getLatestRound(profileCandidate) ? (() => {
                  const lr = getLatestRound(profileCandidate);
                  return (
                    <>
                      <p><strong>Assigned Round:</strong> {lr.roundName}</p>
                      <p><strong>Schedule:</strong> {lr.interviewDate} at {lr.interviewTime} ({lr.interviewMode})</p>
                      <p><strong>Status:</strong> {lr.finalRecommendation || lr.status}</p>
                      {lr.meetingLink && (
                        <p>
                          <strong>Meeting Link:</strong>{' '}
                          <a href={lr.meetingLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline inline-flex items-center gap-1">
                            Open Link <ExternalLink className="w-3 h-3" />
                          </a>
                        </p>
                      )}
                      {lr.officeLocation && <p><strong>Venue / Location:</strong> {lr.officeLocation}</p>}
                      {lr.instructions && <p><strong>Coordinator Instructions:</strong> {lr.instructions}</p>}
                    </>
                  );
                })() : (
                  <p className="text-slate-500">Not scheduled yet. Coordinator will share date, time &amp; link.</p>
                )}
              </div>
            </div>

            {/* Previous Interview History */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
              <h4 className="font-extrabold uppercase text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5"><History className="w-3.5 h-3.5" /> Previous Interview History ({(profileCandidate.interviewRounds || []).length})</h4>
              {(profileCandidate.interviewRounds || []).length === 0 ? (
                <p className="text-slate-500">No interview rounds recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {profileCandidate.interviewRounds.map((r) => (
                    <div key={r.id} className="p-3 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold">{r.roundName} • {r.interviewDate} {r.interviewTime} ({r.interviewMode})</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE_MAP[r.finalRecommendation || r.status] || STATUS_BADGE_MAP.Scheduled}`}>
                          {r.finalRecommendation || r.status}
                        </span>
                      </div>
                      <p className="text-slate-500">Interviewer: {r.interviewerName || 'Assigned Panel'}</p>
                      {r.averageScore && <p className="font-bold text-gold-700 dark:text-gold-400">Overall Average: {r.averageScore} / 5</p>}
                      {r.interviewerRemarks && <p><strong>Feedback:</strong> {r.interviewerRemarks}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADMIN / HR LEAD SCHEDULE INTERVIEW MODAL */}
      {scheduleCandidate && isExecutiveOverride && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Schedule Interview — {scheduleCandidate.name}</h3>
              <button type="button" onClick={() => setScheduleCandidate(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveSchedule} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Interview Round *</label>
                <input required value={scheduleForm.roundName} onChange={(e) => setScheduleForm({ ...scheduleForm, roundName: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Assign Interviewer *</label>
                <select required value={scheduleForm.interviewerName} onChange={(e) => setScheduleForm({ ...scheduleForm, interviewerName: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  <option value="">Select Interviewer</option>
                  {interviewersList.map((emp) => (
                    <option key={emp.id} value={emp.name}>{emp.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Interview Date *</label>
                <input required type="date" value={scheduleForm.interviewDate} onChange={(e) => setScheduleForm({ ...scheduleForm, interviewDate: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Interview Time *</label>
                <input required type="time" value={scheduleForm.interviewTime} onChange={(e) => setScheduleForm({ ...scheduleForm, interviewTime: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Interview Mode</label>
                <select value={scheduleForm.interviewMode} onChange={(e) => setScheduleForm({ ...scheduleForm, interviewMode: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  {INTERVIEW_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Interview Status</label>
                <select value={scheduleForm.status} onChange={(e) => setScheduleForm({ ...scheduleForm, status: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  {INTERVIEW_STATUSES.filter((s) => s !== 'Completed').map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Meeting Link</label>
                <input type="url" placeholder="https://meet.google.com/..." value={scheduleForm.meetingLink} onChange={(e) => setScheduleForm({ ...scheduleForm, meetingLink: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Office / Venue Location</label>
                <input value={scheduleForm.officeLocation} onChange={(e) => setScheduleForm({ ...scheduleForm, officeLocation: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setScheduleCandidate(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer">Save &amp; Schedule</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INTERVIEW EVALUATION FORM MODAL */}
      {evaluateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Interview Evaluation Form</h3>
                <p className="text-slate-500">{evaluateTarget.candidate.name} • {evaluateTarget.round?.roundName} • Overall Avg: <strong>{evalAverage}/5</strong></p>
              </div>
              <button type="button" onClick={() => setEvaluateTarget(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitEvaluation} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ['scoreTechnical', 'Technical Knowledge (1-5)'],
                  ['scoreCommunication', 'Communication Skills (1-5)'],
                  ['scoreProblemSolving', 'Problem-Solving Skills (1-5)'],
                  ['scoreJobKnowledge', 'Job Role Knowledge (1-5)'],
                  ['scoreOverall', 'Overall Performance (1-5)']
                ].map(([field, label]) => (
                  <div key={field} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex items-center justify-between gap-2">
                    <span className="font-bold">{label}</span>
                    <select
                      value={evalForm[field]}
                      onChange={(e) => setEvalForm({ ...evalForm, [field]: Number(e.target.value) })}
                      className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-lg px-2.5 py-1 font-extrabold text-gold-700 dark:text-gold-400"
                    >
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <div>
                <label className="block font-bold mb-1">Strengths *</label>
                <textarea required rows={2} value={evalForm.strengths} onChange={(e) => setEvalForm({ ...evalForm, strengths: e.target.value })} placeholder="Key technical & domain strengths observed..." className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Areas of Improvement *</label>
                <textarea required rows={2} value={evalForm.areasOfImprovement} onChange={(e) => setEvalForm({ ...evalForm, areasOfImprovement: e.target.value })} placeholder="Skill gaps or areas needing improvement..." className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Interview Feedback *</label>
                <textarea required rows={2} value={evalForm.interviewerRemarks} onChange={(e) => setEvalForm({ ...evalForm, interviewerRemarks: e.target.value })} placeholder="Detailed assessment summary for HR Operations, Placement Coordinator & Super Admin..." className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Interview Recommendation / Result *</label>
                <select value={evalForm.finalRecommendation} onChange={(e) => setEvalForm({ ...evalForm, finalRecommendation: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-extrabold">
                  {FINAL_RECOMMENDATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEvaluateTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer">Submit Interview Evaluation</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INTERVIEW HISTORY MODAL */}
      {historyCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Interview History — {historyCandidate.name}</h3>
              <button type="button" onClick={() => setHistoryCandidate(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {(historyCandidate.interviewRounds || []).length === 0 ? (
              <p className="text-slate-500 py-6 text-center">No interview rounds recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {historyCandidate.interviewRounds.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-900 dark:text-white">{r.roundName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE_MAP[r.finalRecommendation || r.status] || STATUS_BADGE_MAP.Scheduled}`}>
                        {r.finalRecommendation || r.status}
                      </span>
                    </div>
                    <p className="text-slate-500">Interviewer: {r.interviewerName || 'Assigned Panel'} • {r.interviewDate} {r.interviewTime} ({r.interviewMode})</p>
                    {r.averageScore && <p className="font-bold text-gold-700 dark:text-gold-400">Average Score: {r.averageScore} / 5</p>}
                    {r.strengths && <p><strong>Strengths:</strong> {r.strengths}</p>}
                    {r.areasOfImprovement && <p><strong>Areas of Improvement:</strong> {r.areasOfImprovement}</p>}
                    {r.interviewerRemarks && <p><strong>Interview Feedback:</strong> {r.interviewerRemarks}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </ScrollReveal>
  );
};
