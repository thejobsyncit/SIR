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
  Link2,
  ArrowRight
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
  return rounds[rounds.length - 1];
};

const isCandidatePendingEval = (cand) => {
  if (!cand) return false;
  if (['Selected', 'Rejected'].includes(cand.latestInterviewResult)) return false;
  const latest = getLatestRound(cand);
  if (latest) return !latest.finalRecommendation;
  return !cand.latestInterviewResult;
};

const isCandidateCompletedEval = (cand) => {
  if (!cand) return false;
  return Boolean(cand.latestInterviewResult) || (cand.interviewRounds || []).some((r) => Boolean(r.finalRecommendation));
};

const isAssignedToPlacement = (cand) =>
  Boolean(String(cand?.assignedCoordinatorId || '').trim() || String(cand?.assignedCoordinatorName || '').trim());

const isNextRoundRec = (rec) =>
  ['Next Round Recommended', 'Second Round Required', 'Re-interview Required'].includes(rec);

export const CrmInterviewManagement = ({ initialTab = 'queue' }) => {
  const { crmToken, setCrmToken, currentRole, currentEmployee, user, employees, isSuperAdmin, switchRole, setActiveModule } = useCrm();
  const [candidates, setCandidates] = useState([]);
  const [coordinatorsList, setCoordinatorsList] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
    setStatusFilter('all');
  }, [initialTab]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'ready' | 'sent'
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  // Modals
  const [profileCandidate, setProfileCandidate] = useState(null);
  const [verifyCheckTarget, setVerifyCheckTarget] = useState(null);
  const [liveSessionTarget, setLiveSessionTarget] = useState(null);
  const [liveSessionNotes, setLiveSessionNotes] = useState('');
  const [scheduleCandidate, setScheduleCandidate] = useState(null);
  const [evaluateTarget, setEvaluateTarget] = useState(null);
  const [historyCandidate, setHistoryCandidate] = useState(null);
  const [evalError, setEvalError] = useState('');
  const [submittingEval, setSubmittingEval] = useState(false);

  const [placementAssignCandidate, setPlacementAssignCandidate] = useState(null);
  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState('');
  const [placementAssignNotes, setPlacementAssignNotes] = useState('');
  const [placementAssignError, setPlacementAssignError] = useState('');
  const [submittingPlacementAssign, setSubmittingPlacementAssign] = useState(false);
  const [assigningPlacementId, setAssigningPlacementId] = useState('');

  const canJumpToPlacement = isSuperAdmin || ['Placement Coordinator', 'Super Admin', 'Admin'].includes(currentRole);
  const goToPlacementDashboard = useCallback(() => {
    if (['Placement Coordinator', 'Super Admin', 'Admin'].includes(currentRole)) {
      setActiveModule('plc-overview');
    } else if (isSuperAdmin) {
      switchRole('Placement Coordinator');
      setTimeout(() => setActiveModule('plc-overview'), 50);
    }
  }, [currentRole, isSuperAdmin, setActiveModule, switchRole]);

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
          employeeId: currentEmployee?.employeeId || user?.employeeId || currentEmployee?.id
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

      const [candRes, actRes, coordRes] = await Promise.all([
        fetch(`/api/interview-placement/candidates?${params.toString()}`, { cache: 'no-store', headers }),
        fetch('/api/interview-placement/activity', { cache: 'no-store', headers }),
        fetch('/api/interview-placement/coordinators', { cache: 'no-store', headers })
      ]);
      const candData = await candRes.json().catch(() => ({}));
      const actData = await actRes.json().catch(() => ({}));
      const coordData = await coordRes.json().catch(() => ({}));
      if (candRes.ok && candData.success) {
        setCandidates(candData.candidates || []);
      }
      if (coordRes.ok && coordData.success) {
        setCoordinatorsList(coordData.coordinators || []);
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
    const onStorage = (e) => {
      if (e.key === 'sir_interview_queue_updated_at') handleSync();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') handleSync();
    };
    window.addEventListener('focus', handleSync);
    window.addEventListener('sir-interview-queue-updated', handleSync);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibility);
    let bc = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('sir_interview_queue');
        bc.onmessage = handleSync;
      } catch (_) { }
    }
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        handleSync();
      }
    }, 45000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('sir-interview-queue-updated', handleSync);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
      try { bc?.close(); } catch (_) { }
    };
  }, [loadData]);

  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const allScheduledRounds = useMemo(() => {
    const dedupMap = new Map();
    for (const c of candidates) {
      if (isAssignedToPlacement(c)) continue;
      for (const r of (c.interviewRounds || [])) {
        const key = `${c.candidateId}::${r.roundNumber || r.roundName || r.id}`;
        const prev = dedupMap.get(key);
        if (!prev || (!prev.finalRecommendation && r.finalRecommendation)) {
          dedupMap.set(key, {
            ...r,
            candidateName: c.name,
            candidateEmail: c.email,
            candidatePhone: c.phone,
            candidateObj: c
          });
        }
      }
    }
    return Array.from(dedupMap.values()).sort((a, b) => `${a.interviewDate} ${a.interviewTime}`.localeCompare(`${b.interviewDate} ${b.interviewTime}`));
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
    const pendingEvaluations = candidates.filter((c) => isCandidatePendingEval(c)).length;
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

  const activeScheduledRounds = useMemo(
    () => allScheduledRounds.filter((r) => !r.finalRecommendation && r.status !== 'Completed'),
    [allScheduledRounds]
  );

  const activeQueueCount = useMemo(
    () => candidates.filter((c) => isCandidatePendingEval(c) && !isAssignedToPlacement(c)).length,
    [candidates]
  );

  const pendingHandoffHistoryCount = useMemo(
    () => candidates.filter((c) => isCandidateCompletedEval(c) && !isAssignedToPlacement(c)).length,
    [candidates]
  );

  const allCompletedCount = useMemo(
    () => candidates.filter((c) => isCandidateCompletedEval(c)).length,
    [candidates]
  );

  const sentToPlacementCount = useMemo(
    () => candidates.filter((c) => isAssignedToPlacement(c)).length,
    [candidates]
  );

  const completedHistoryCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return candidates.filter((c) => {
      if (!isCandidateCompletedEval(c)) return false;
      const inPlacement = isAssignedToPlacement(c);
      if (historyFilter === 'ready' && inPlacement) return false;
      if (historyFilter === 'sent' && !inPlacement) return false;
      const matchesSearch =
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.candidateId || '').toLowerCase().includes(q) ||
        (c.jobTitle || '').toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q);
      const matchesScope = scopeFilter === 'all' || c.domesticOrInternational === scopeFilter;
      return matchesSearch && matchesScope;
    });
  }, [candidates, historyFilter, searchQuery, scopeFilter]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return candidates.filter((c) => {
      const latestRound = getLatestRound(c);
      const alreadyInPlacement = isAssignedToPlacement(c);

      // Once a candidate is assigned to Placement, remove them from active Interviewer views (unless explicitly filtered)
      if (statusFilter === 'Sent to Placement') {
        if (!alreadyInPlacement) return false;
      } else if (alreadyInPlacement) {
        return false;
      }

      if (activeTab === 'queue' && statusFilter === 'all' && !isCandidatePendingEval(c)) {
        return false;
      }
      if (activeTab === 'evaluations' && !isCandidatePendingEval(c)) {
        return false;
      }
      if (activeTab === 'history' && !isCandidateCompletedEval(c)) {
        return false;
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
        statusFilter === 'Sent to Placement' ||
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

  const openLiveSessionModal = (cand, specificRound = null) => {
    const existingRound = specificRound || getLatestRound(cand);
    setLiveSessionNotes(existingRound?.interviewerRemarks || '');
    setLiveSessionTarget({ candidate: cand, round: existingRound });
  };

  const openEvaluateModal = (cand, specificRound = null) => {
    const existingRound = specificRound || getLatestRound(cand);
    const nextRoundNum = (cand.interviewRounds?.length || 0) + 1;
    const targetRound = existingRound || {
      id: '',
      isDraftLive: true,
      roundNumber: nextRoundNum,
      roundName: `Round ${nextRoundNum} — Live Interview`,
      interviewMode: 'Online'
    };
    setEvalError('');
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
    if (!evaluateTarget?.candidate?.candidateId || submittingEval) return;
    setEvalError('');
    setSubmittingEval(true);
    try {
      const headers = await buildHeaders();
      let roundId = evaluateTarget.round?.id || '';
      if (!roundId) {
        const startRes = await fetch('/api/interview-placement/interviews/start-live', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            candidateId: evaluateTarget.candidate.candidateId,
            roundName: evaluateTarget.round?.roundName || 'Round 1 — Live Interview',
            interviewMode: evaluateTarget.round?.interviewMode || 'Online'
          })
        });
        if (startRes.status === 404) {
          const msg = 'Backend server is running an older session. Please restart npm run dev (Ctrl+C, then npm run dev) and try again.';
          setEvalError(msg);
          setFeedbackBanner({ type: 'error', text: msg });
          return;
        }
        const startData = await startRes.json().catch(() => ({}));
        if (!startRes.ok || !startData.success || !startData.round?.id) {
          const msg = startData.message || `Could not start live interview session for ${evaluateTarget.candidate.name}.`;
          setEvalError(msg);
          setFeedbackBanner({ type: 'error', text: msg });
          return;
        }
        roundId = startData.round.id;
      }

      const res = await fetch(`/api/interview-placement/interviews/${encodeURIComponent(roundId)}/evaluate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...evalForm,
          candidateName: evaluateTarget.candidate.name
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        const msg = data.message || 'Failed to submit evaluation.';
        setEvalError(msg);
        setFeedbackBanner({ type: 'error', text: msg });
        return;
      }
      setEvaluateTarget(null);
      window.dispatchEvent(new Event('sir-interview-queue-updated'));
      setFeedbackBanner({
        type: 'success',
        text:
          evalForm.finalRecommendation === 'Selected'
            ? (data.verificationGate?.clearedForPlacement
                ? `${evaluateTarget.candidate.name} marked Selected & Visa/Documents are verified — Moved to Pending Placement Send!`
                : `${evaluateTarget.candidate.name} marked Selected! Moved to Pending Placement Send / Visa check.`)
            : `Evaluation submitted for ${evaluateTarget.candidate.name} (${evalForm.finalRecommendation}). Moved to Completed & History.`
      });
      await loadData(true);
      setHistoryFilter(evalForm.finalRecommendation === 'Selected' ? 'ready' : 'all');
      setActiveTab('history');
    } catch {
      const msg = 'Network error while submitting evaluation.';
      setEvalError(msg);
      setFeedbackBanner({ type: 'error', text: msg });
    } finally {
      setSubmittingEval(false);
    }
  };

  const handleAutoAssignPlacement = async (cand) => {
    if (!cand?.candidateId || assigningPlacementId) return;
    setAssigningPlacementId(cand.candidateId);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/candidates/${encodeURIComponent(cand.candidateId)}/assign`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          autoAssignCoordinator: true,
          remarks: 'One-click automatic assignment to Placement Coordinator from Interviewer Desk'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setFeedbackBanner({ type: 'error', text: data.message || 'Failed to automatically assign to Placement.' });
        return;
      }
      setCandidates((prev) =>
        prev.map((item) =>
          item.candidateId === cand.candidateId
            ? {
                ...item,
                assignedCoordinatorId: data.assignedCoordinatorId || 'assigned',
                assignedCoordinatorName: data.assignedCoordinatorName || 'Placement Coordinator',
                pipelineStage: data.pipelineStage || item.pipelineStage
              }
            : item
        )
      );
      window.dispatchEvent(new Event('sir-interview-queue-updated'));
      if (activeTab === 'history' && historyFilter === 'ready') {
        setHistoryFilter('sent');
      }
      setFeedbackBanner({
        type: 'success',
        showPlacementLink: true,
        text: `${cand.name} assigned to Placement Coordinator ${data.assignedCoordinatorName || ''} and moved out to Placement Dashboard (${data.pipelineStage || 'Routed'}).`
      });
      await loadData(true);
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Network error while assigning candidate to Placement.' });
    } finally {
      setAssigningPlacementId('');
    }
  };

  const openPlacementAssignModal = (cand) => {
    setPlacementAssignCandidate(cand);
    setPlacementAssignError('');
    setPlacementAssignNotes('');
    const pre =
      cand.assignedCoordinatorId ||
      (coordinatorsList[0] ? (coordinatorsList[0].employeeId || coordinatorsList[0].id) : '');
    setSelectedCoordinatorId(pre);
  };

  const handleConfirmPlacementAssign = async (openDashboardAfter = false) => {
    if (!placementAssignCandidate || !selectedCoordinatorId || submittingPlacementAssign) return;
    setSubmittingPlacementAssign(true);
    setPlacementAssignError('');
    try {
      const headers = await buildHeaders();
      const coord = coordinatorsList.find((x) => (x.employeeId || x.id) === selectedCoordinatorId);
      const res = await fetch(`/api/interview-placement/candidates/${encodeURIComponent(placementAssignCandidate.candidateId)}/assign`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          assignedCoordinatorId: coord?.employeeId || coord?.id || selectedCoordinatorId,
          assignedCoordinatorName: coord?.name || '',
          remarks: placementAssignNotes.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setPlacementAssignError(data.message || 'Failed to assign candidate to Placement.');
        return;
      }
      const targetId = placementAssignCandidate.candidateId;
      const candName = placementAssignCandidate.name;
      setCandidates((prev) =>
        prev.map((item) =>
          item.candidateId === targetId
            ? {
                ...item,
                assignedCoordinatorId: data.assignedCoordinatorId || coord?.employeeId || coord?.id || selectedCoordinatorId,
                assignedCoordinatorName: data.assignedCoordinatorName || coord?.name || 'Placement Coordinator',
                pipelineStage: data.pipelineStage || item.pipelineStage
              }
            : item
        )
      );
      setPlacementAssignCandidate(null);
      window.dispatchEvent(new Event('sir-interview-queue-updated'));
      if (activeTab === 'history' && historyFilter === 'ready') {
        setHistoryFilter('sent');
      }
      setFeedbackBanner({
        type: 'success',
        showPlacementLink: true,
        text: `${candName} sent to Placement Coordinator ${coord?.name || ''} and moved to Sent to Placement.`
      });
      await loadData(true);
      if (openDashboardAfter && canJumpToPlacement) {
        goToPlacementDashboard();
      }
    } catch {
      setPlacementAssignError('Network error while assigning candidate to Placement.');
    } finally {
      setSubmittingPlacementAssign(false);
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
              { id: 'overview', label: 'Dashboard Overview' },
              { id: 'queue', label: `Assigned Interviews (${activeQueueCount})` },
              { id: 'evaluations', label: `Pending Evaluations (${kpis.pendingEvaluations})` },
              { id: 'history', label: `Completed (${allCompletedCount})` },
              { id: 'calendar', label: `Calendar (${activeScheduledRounds.length})`, icon: Calendar },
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
          <div className={`p-3.5 rounded-2xl border font-bold flex flex-wrap items-center justify-between gap-2 ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}>
            <span>{feedbackBanner.text}</span>
            <div className="flex items-center gap-3">
              {feedbackBanner.type === 'success' && canJumpToPlacement && (feedbackBanner.showPlacementLink || String(feedbackBanner.text || '').includes('Placement')) && (
                <button
                  type="button"
                  onClick={goToPlacementDashboard}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  <span>Go to Placement Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button type="button" onClick={() => setFeedbackBanner(null)} className="underline cursor-pointer">Dismiss</button>
            </div>
          </div>
        )}

        {/* 8 Exact Live DB KPI Cards (Clickable Navigation) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { label: 'Total Assigned Interviews', value: kpis.totalAssignedInterviews, icon: Users, color: 'text-blue-600 dark:text-blue-400', onClick: () => { setActiveTab('queue'); setStatusFilter('all'); } },
            { label: 'Interviews Today', value: kpis.interviewsToday, icon: Clock, color: 'text-indigo-600 dark:text-indigo-400', onClick: () => { setActiveTab('queue'); setStatusFilter('Today'); } },
            { label: 'Upcoming Interviews', value: kpis.upcomingInterviews, icon: Calendar, color: 'text-cyan-600 dark:text-cyan-400', onClick: () => setActiveTab('calendar') },
            { label: 'Completed Interviews', value: kpis.completedInterviews, icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400', onClick: () => { setActiveTab('history'); setHistoryFilter('all'); } },
            { label: 'Pending Evaluations', value: kpis.pendingEvaluations, icon: ClipboardCheck, color: 'text-amber-600 dark:text-amber-400', onClick: () => setActiveTab('evaluations') },
            { label: 'Selected Candidates', value: kpis.selectedCandidates, icon: Award, color: 'text-emerald-700 dark:text-emerald-300', onClick: () => { setActiveTab('history'); setHistoryFilter('all'); } },
            { label: 'Rejected Candidates', value: kpis.rejectedCandidates, icon: XCircle, color: 'text-rose-600 dark:text-rose-400', onClick: () => { setActiveTab('history'); setHistoryFilter('all'); } },
            { label: 'Next Round Candidates', value: kpis.nextRoundCandidates, icon: RotateCcw, color: 'text-purple-600 dark:text-purple-400', onClick: () => setActiveTab('calendar') }
          ].map((k) => {
            const Icon = k.icon;
            return (
              <button
                type="button"
                key={k.label}
                onClick={k.onClick}
                className="text-left bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 hover:border-gold-400 p-4 rounded-2xl shadow-sm transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 leading-tight">{k.label}</span>
                  <Icon className={`w-4 h-4 shrink-0 ${k.color}`} />
                </div>
                <p className={`font-serif text-2xl font-bold ${k.color}`}>{k.value}</p>
              </button>
            );
          })}
        </div>

        {/* TAB 1: INTERVIEWER DASHBOARD OVERVIEW (Distinct Verification & Readiness Hub) */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Panel 1: Match, Resume & Pre-Interview Check */}
            <div className="lg:col-span-2 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                    Candidate Match, Resume &amp; Verification Readiness
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400">
                    Check job skill fit, uploaded CV, Visa, Doc &amp; BGV verification before evaluating and sending to Placement Coordinator.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('evaluations')}
                  className="px-3.5 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1"
                >
                  <ClipboardCheck className="w-4 h-4" /> Pending Evaluations ({kpis.pendingEvaluations})
                </button>
              </div>

              {loading ? (
                <p className="text-slate-500 py-8 text-center font-bold">Loading verification readiness...</p>
              ) : candidates.filter((c) => isCandidatePendingEval(c) && !isAssignedToPlacement(c)).length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-navy-950 border border-dashed border-slate-300 dark:border-navy-800 text-slate-500">
                  All candidates in this stage are evaluated! Check <strong>Placement Handoff</strong> or <strong>Completed ({allCompletedCount})</strong> for next steps.
                </div>
              ) : (
                <div className="space-y-3">
                  {candidates.filter((c) => isCandidatePendingEval(c) && !isAssignedToPlacement(c)).slice(0, 6).map((c) => {
                    const vg = c.verificationGate || {};
                    const pm = c.profileMatch || {};
                    return (
                      <div key={c.candidateId} className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">{c.name}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300">
                              Match: {pm.matchScore ?? 75}%
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${c.resumeUrl ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                              {c.resumeUrl ? 'Resume Uploaded' : 'Resume Missing'}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${vg.clearedForPlacement ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300'}`}>
                              Visa &amp; Docs: {vg.clearedForPlacement ? 'All Verified' : (vg.docStatus || 'Pending')}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400">
                            <strong>{c.jobTitle}</strong> at {c.companyName} ({c.domesticOrInternational}) • Exp: {c.totalExperience}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button type="button" onClick={() => setProfileCandidate(c)} className="px-3 py-1.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 font-bold cursor-pointer inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" /> Inspect Checks
                          </button>
                          {c.latestInterviewResult === 'Selected' ? (
                            <button type="button" onClick={() => openPlacementAssignModal(c)} className="px-3 py-1.5 rounded-xl bg-purple-600 text-white font-extrabold cursor-pointer inline-flex items-center gap-1">
                              <Award className="w-3.5 h-3.5" /> Send to Placement
                            </button>
                          ) : isCandidateCompletedEval(c) ? (
                            <button type="button" onClick={() => setHistoryCandidate(c)} className="px-3 py-1.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer inline-flex items-center gap-1">
                              <History className="w-3.5 h-3.5" /> View Result
                            </button>
                          ) : (
                            <button type="button" onClick={() => { setSearchQuery(c.name); setActiveTab('evaluations'); }} className="px-3 py-1.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1">
                              <ArrowRight className="w-3.5 h-3.5" /> Review in Evaluations
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Panel 2: Selected Candidates -> Send to Placement Coordinator */}
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-purple-600" /> Placement Coordinator Handoff
                </h3>
                <button type="button" onClick={() => { setHistoryFilter('sent'); setActiveTab('history'); }} className="text-xs font-bold text-gold-700 dark:text-gold-400 hover:underline cursor-pointer">
                  Sent ({sentToPlacementCount}) →
                </button>
              </div>
              {candidates.filter((c) => c.latestInterviewResult === 'Selected' && !isAssignedToPlacement(c)).length === 0 ? (
                <p className="text-slate-500 py-8 text-center">No pending Selected candidates awaiting handoff. Sent records appear under <strong>Completed → Sent to Placement ({sentToPlacementCount})</strong>.</p>
              ) : (
                <div className="space-y-3">
                  {candidates.filter((c) => c.latestInterviewResult === 'Selected' && !isAssignedToPlacement(c)).map((c) => {
                    const vg = c.verificationGate || {};
                    return (
                      <div key={c.candidateId} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            <p className="text-[11px] text-slate-500">{c.jobTitle} • Score: {c.latestInterviewScore || '—'}/5</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${vg.clearedForPlacement ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'}`}>
                            {vg.clearedForPlacement ? 'Verified' : 'Check Visa/Docs'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openPlacementAssignModal(c)}
                          className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" /> Send to Placement Coordinator
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ASSIGNED INTERVIEWS QUEUE (With Job Match, Resume & Visa/Verification Checks) */}
        {activeTab === 'queue' && (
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
                  <option value="Sent to Placement">Sent to Placement ({sentToPlacementCount})</option>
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
                <p className="font-serif text-base font-bold text-slate-700 dark:text-slate-200">No Assigned Candidates in Active Queue</p>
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
                      <th className="p-3 whitespace-nowrap">Candidate</th>
                      <th className="p-3 whitespace-nowrap">Job &amp; Profile Match</th>
                      <th className="p-3 whitespace-nowrap">Resume</th>
                      <th className="p-3 whitespace-nowrap">Visa &amp; Verification</th>
                      <th className="p-3 whitespace-nowrap">Interview Schedule</th>
                      <th className="p-3 whitespace-nowrap">Status</th>
                      <th className="p-3 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {filteredCandidates.map((c) => {
                      const latestRound = getLatestRound(c);
                      const effStatus = latestRound?.status || c.interviewStatus || 'Pending';
                      const statusBadge = STATUS_BADGE_MAP[c.latestInterviewResult || effStatus] || STATUS_BADGE_MAP.Pending;
                      const roundEvaluated = Boolean(latestRound?.finalRecommendation || c.latestInterviewResult);
                      const vg = c.verificationGate || {};
                      const pm = c.profileMatch || {};
                      return (
                        <tr key={c.candidateId} className="hover:bg-slate-50 dark:hover:bg-navy-950/60 transition">
                          <td className="p-3 whitespace-nowrap">
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            <p className="text-[10px] font-mono text-gold-700 dark:text-gold-400">{c.candidateId}</p>
                            <p className="text-[10px] text-slate-500">{c.email} • {c.phone || '—'}</p>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <p className="font-bold text-slate-900 dark:text-white">{c.jobTitle || '—'}</p>
                            <p className="text-[10px] text-slate-500">{c.companyName} • Exp: {c.totalExperience}</p>
                            <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              (pm.matchScore ?? 0) >= 70
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}>
                              Match Score: {pm.matchScore ?? 75}%
                            </span>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            {c.resumeUrl ? (
                              <a href={c.resumeUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 font-bold inline-flex items-center gap-1 hover:underline">
                                <FileText className="w-3 h-3" /> Open CV <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                                Not Uploaded
                              </span>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <div className="space-y-1 text-[10px]">
                              <span className={`inline-block px-2 py-0.5 rounded-full font-extrabold border ${vg.clearedForPlacement ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300'}`}>
                                {vg.clearedForPlacement ? 'Verified & Cleared' : (vg.statusLabel || 'Verification Pending')}
                              </span>
                              <p className="text-slate-500">
                                Docs: <strong>{vg.docStatus || c.docVerificationStatus || 'Pending'}</strong> • BGV: <strong>{vg.bgvStatus || 'Pending'}</strong> • Visa: <strong>{vg.visaStatus || 'Pending'}</strong>
                              </p>
                            </div>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <p className="font-semibold text-slate-800 dark:text-slate-200">{latestRound?.roundName || 'Awaiting Schedule'}</p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {latestRound?.interviewDate ? `${latestRound.interviewDate} ${latestRound.interviewTime || ''} (${latestRound.interviewMode})` : 'Not Set'}
                            </p>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <div className="space-y-1">
                              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${statusBadge}`}>
                                {c.latestInterviewResult || effStatus}
                              </span>
                              {c.latestInterviewScore && (
                                <p className="text-[10px] font-bold text-gold-700 dark:text-gold-400">Score: {c.latestInterviewScore}/5</p>
                              )}
                              {latestRound && !latestRound.finalRecommendation && (
                                <select
                                  value={effStatus}
                                  onChange={(e) => handleUpdateAttendanceStatus(c, e.target.value)}
                                  className="block mt-1 bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-lg px-2 py-0.5 text-[10px] font-bold"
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
                              <button type="button" onClick={() => setProfileCandidate(c)} className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer">
                                <Eye className="w-3.5 h-3.5" /> Match &amp; Visa
                              </button>
                              {isExecutiveOverride && (
                                <button type="button" onClick={() => openScheduleModal(c)} className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer">
                                  <CalendarPlus className="w-3.5 h-3.5" /> Schedule
                                </button>
                              )}
                              {roundEvaluated ? (
                                <button type="button" onClick={() => setHistoryCandidate(c)} className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer">
                                  <History className="w-3.5 h-3.5" /> Result
                                </button>
                              ) : (
                                <button type="button" onClick={() => setVerifyCheckTarget(c)} className="px-2.5 py-1.5 rounded-lg bg-gold-500 text-navy-950 hover:opacity-90 font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Pre-Check
                                </button>
                              )}
                              {c.latestInterviewResult === 'Selected' && (
                                <button
                                  type="button"
                                  disabled={assigningPlacementId === c.candidateId}
                                  onClick={() => openPlacementAssignModal(c)}
                                  className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <Award className="w-3.5 h-3.5" /> Send to Placement
                                </button>
                              )}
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

        {/* TAB 3: PENDING EVALUATIONS (Side-by-Side Details Match, Resume & Visa/Doc Checklist Cards) */}
        {activeTab === 'evaluations' && (
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Pending Evaluations — Pre-Interview Match &amp; Document Verification</h3>
                <p className="text-slate-500 dark:text-slate-400">Verify candidate skills match job requirements, inspect uploaded CV &amp; Visa/Doc readiness, then submit your technical scorecard.</p>
              </div>
            </div>
            {filteredCandidates.length === 0 ? (
              <div className="p-10 text-center rounded-2xl bg-slate-50 dark:bg-navy-950 border border-dashed border-slate-300 dark:border-navy-800 text-slate-500">
                All assigned candidates have been evaluated! Check <strong>Completed ({allCompletedCount})</strong> to review results or send selected candidates to Placement.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredCandidates.map((c) => {
                  const lr = getLatestRound(c);
                  const pm = c.profileMatch || {};
                  const vg = c.verificationGate || {};
                  return (
                    <div key={c.candidateId} className="p-5 rounded-3xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-4">
                      <div className="flex justify-between items-start gap-3">
                        <div>
                          <h4 className="font-serif text-base font-bold text-slate-900 dark:text-white">{c.name}</h4>
                          <p className="text-slate-500">{c.jobTitle} at {c.companyName} ({c.domesticOrInternational})</p>
                          <p className="text-[11px] font-mono text-gold-700 dark:text-gold-400 mt-0.5">
                            {lr ? `${lr.roundName} • ${lr.interviewDate} ${lr.interviewTime}` : 'Ready for Live Interview Evaluation'}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${(pm.matchScore ?? 0) >= 70 ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'}`}>
                          {pm.matchScore ?? 75}% Match
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white dark:bg-navy-900 p-3.5 rounded-2xl border border-slate-200 dark:border-navy-800">
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-extrabold uppercase text-slate-400">Details &amp; Skills Match</p>
                          <p><strong>Experience:</strong> {c.totalExperience} (Req: {c.requiredExperience})</p>
                          <p><strong>Education:</strong> {c.education}</p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {(pm.matchedSkills || []).slice(0, 4).map((sk) => (
                              <span key={sk} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">✓ {sk}</span>
                            ))}
                            {(pm.missingSkills || []).slice(0, 2).map((sk) => (
                              <span key={sk} className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">Check: {sk}</span>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[10px] font-extrabold uppercase text-slate-400">Resume, Visa &amp; Verification</p>
                          <p><strong>Resume:</strong> {c.resumeUrl ? <a href={c.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-bold">Open CV</a> : 'Missing'}</p>
                          <p><strong>Documents:</strong> {vg.docStatus || c.docVerificationStatus || 'Pending'}</p>
                          <p><strong>BGV Check:</strong> {vg.bgvStatus || 'Pending'}</p>
                          <p><strong>Visa Status:</strong> {vg.visaStatus || 'Pending'}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <button type="button" onClick={() => setProfileCandidate(c)} className="px-3.5 py-2 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 font-bold cursor-pointer inline-flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5" /> Full Match &amp; Visa Details
                        </button>
                        <button type="button" onClick={() => openEvaluateModal(c)} className="px-4 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                          <ClipboardCheck className="w-4 h-4" /> Conduct &amp; Submit Evaluation
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: COMPLETED & PLACEMENT HANDOVER TRACKER */}
        {activeTab === 'history' && (
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Completed Evaluations &amp; Placement Handoff ({allCompletedCount})</h3>
                <p className="text-slate-500 dark:text-slate-400">Review completed verdicts, verify Resume + Visa &amp; Verification clearance, and send Selected candidates to Placement Coordinator.</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `All Evaluated (${allCompletedCount})` },
                  { id: 'ready', label: `Pending Placement Send (${pendingHandoffHistoryCount})` },
                  { id: 'sent', label: `Sent to Placement (${sentToPlacementCount})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${
                      historyFilter === f.id
                        ? 'bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950'
                        : 'bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {completedHistoryCandidates.length === 0 ? (
              <p className="text-slate-500 py-8 text-center">No completed evaluation records match this filter.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                      <th className="p-3">Candidate &amp; Job</th>
                      <th className="p-3">Verdict &amp; Score</th>
                      <th className="p-3">Resume &amp; Visa Check</th>
                      <th className="p-3">Placement Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {completedHistoryCandidates.map((c) => {
                      const vg = c.verificationGate || {};
                      const sent = isAssignedToPlacement(c);
                      return (
                        <tr key={c.candidateId} className="hover:bg-slate-50 dark:hover:bg-navy-950/60">
                          <td className="p-3">
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            <p className="text-[11px] text-slate-500">{c.jobTitle} • {c.companyName}</p>
                          </td>
                          <td className="p-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[c.latestInterviewResult] || STATUS_BADGE_MAP.Completed}`}>
                              {c.latestInterviewResult || 'Evaluated'}
                            </span>
                            <p className="text-[11px] font-bold text-gold-700 dark:text-gold-400 mt-0.5">Score: {c.latestInterviewScore || '—'}/5</p>
                          </td>
                          <td className="p-3 text-[11px]">
                            <p>Resume: <strong>{c.resumeUrl ? 'Verified Link' : 'Missing'}</strong></p>
                            <p>Visa/Docs/BGV: <strong className={vg.clearedForPlacement ? 'text-emerald-600' : 'text-amber-600'}>{vg.statusLabel || 'Pending'}</strong></p>
                          </td>
                          <td className="p-3">
                            {sent ? (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-extrabold">
                                ✓ Sent to {c.assignedCoordinatorName}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                {c.latestInterviewResult === 'Selected' ? 'Ready to Send to Placement' : c.pipelineStage}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            <button type="button" onClick={() => setProfileCandidate(c)} className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 font-bold text-[11px] cursor-pointer">
                              Inspect Checks
                            </button>
                            <button type="button" onClick={() => setHistoryCandidate(c)} className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 font-bold text-[11px] cursor-pointer">
                              Scorecard
                            </button>
                            {c.latestInterviewResult === 'Selected' && (
                              <button
                                type="button"
                                onClick={() => openPlacementAssignModal(c)}
                                className={`px-3 py-1.5 rounded-lg font-extrabold text-[11px] cursor-pointer text-white ${sent ? 'bg-emerald-700 hover:bg-emerald-600' : 'bg-purple-600 hover:bg-purple-500'}`}
                              >
                                {sent ? 'Reassign Placement' : 'Send to Placement Coordinator'}
                              </button>
                            )}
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
            {activeScheduledRounds.length === 0 ? (
              <p className="text-slate-500 py-6 text-center">No active upcoming interview sessions. Completed sessions have moved to <strong>Completed ({allCompletedCount})</strong>.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeScheduledRounds.map((r) => (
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
                      {r.finalRecommendation ? (
                        <button
                          type="button"
                          onClick={() => setHistoryCandidate(r.candidateObj)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <History className="w-3 h-3" /> View Evaluation
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openLiveSessionModal(r.candidateObj, r)}
                          className="px-3 py-1.5 rounded-xl bg-gold-500 text-navy-950 font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" /> Live Session
                        </button>
                      )}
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

              {/* Resume, Visa & Verification Gate Check (Read-Only) */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-2">
                <h4 className="font-extrabold uppercase text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Resume, Visa &amp; Verification Check</h4>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 rounded-xl bg-white dark:bg-navy-900 border border-emerald-200 dark:border-emerald-500/20">
                    <span className="text-slate-400 block text-[10px]">Documents</span>
                    <strong className={profileCandidate.verificationGate?.docCleared ? 'text-emerald-600' : 'text-amber-600'}>
                      {profileCandidate.verificationGate?.docStatus || profileCandidate.docVerificationStatus}
                    </strong>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-navy-900 border border-emerald-200 dark:border-emerald-500/20">
                    <span className="text-slate-400 block text-[10px]">BGV</span>
                    <strong className={profileCandidate.verificationGate?.bgvCleared ? 'text-emerald-600' : 'text-amber-600'}>
                      {profileCandidate.verificationGate?.bgvStatus || 'Pending'}
                    </strong>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-navy-900 border border-emerald-200 dark:border-emerald-500/20">
                    <span className="text-slate-400 block text-[10px]">Visa</span>
                    <strong className={profileCandidate.verificationGate?.visaCleared ? 'text-emerald-600' : 'text-amber-600'}>
                      {profileCandidate.verificationGate?.visaStatus || 'Pending'}
                    </strong>
                  </div>
                </div>
                {profileCandidate.profileMatch && (
                  <p>
                    <strong>Job Match Score:</strong> {profileCandidate.profileMatch.matchScore}% • <strong>Exp Required:</strong> {profileCandidate.requiredExperience} (Candidate: {profileCandidate.totalExperience})
                  </p>
                )}
                <p><strong>HR Remarks:</strong> {profileCandidate.hrRemarks}</p>
                {profileCandidate.verificationGate && !profileCandidate.verificationGate.clearedForPlacement && (profileCandidate.verificationGate.blockers || []).length > 0 && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                    Pending Blockers: {profileCandidate.verificationGate.blockers.join(' • ')}
                  </p>
                )}
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {profileCandidate.resumeUrl ? (
                    <a href={profileCandidate.resumeUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                      Open Resume ({profileCandidate.resumeName || 'CV'}) <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-rose-600 font-bold">No resume uploaded yet</span>
                  )}
                  {(profileCandidate.verifiedDocuments || []).map((doc) => (
                    <a key={doc.id} href={doc.fileUrl || '#'} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                      {doc.documentType || doc.fileName} <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
                {profileCandidate.latestInterviewResult === 'Selected' && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = profileCandidate;
                        setProfileCandidate(null);
                        openPlacementAssignModal(target);
                      }}
                      className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Award className="w-4 h-4" /> Send to Placement Coordinator
                    </button>
                  </div>
                )}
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

      {/* ASSIGNED INTERVIEWS -> PRE-CHECK & READINESS MODAL */}
      {verifyCheckTarget && (() => {
        const c = verifyCheckTarget;
        const pm = c.profileMatch || {};
        const vg = c.verificationGate || {};
        const lr = getLatestRound(c);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
              <div className="flex justify-between items-start border-b border-slate-200 dark:border-navy-800 pb-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300">
                    Assigned Pre-Check &amp; Match Audit
                  </span>
                  <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white mt-1">{c.name}</h3>
                  <p className="text-slate-500">{c.jobTitle} • {c.companyName} ({c.domesticOrInternational})</p>
                </div>
                <button type="button" onClick={() => setVerifyCheckTarget(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-extrabold text-xs uppercase text-slate-500">1. Job &amp; Skill Fit</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${(pm.matchScore ?? 75) >= 70 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                      {pm.matchScore ?? 75}% Match
                    </span>
                  </div>
                  <p className="text-xs"><strong>Experience:</strong> {c.totalExperience || '—'} (Required: {c.requiredExperience || '—'})</p>
                  <p className="text-xs"><strong>Education:</strong> {c.education || '—'}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(pm.matchedSkills || []).map((sk) => (
                      <span key={sk} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">✓ {sk}</span>
                    ))}
                    {(pm.missingSkills || []).map((sk) => (
                      <span key={sk} className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">Gap: {sk}</span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                  <span className="font-extrabold text-xs uppercase text-slate-500 block">2. Resume, Visa &amp; Verification</span>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Resume CV:</span>
                      {c.resumeUrl ? (
                        <a href={c.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 font-bold underline inline-flex items-center gap-1">
                          Open CV <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : <span className="text-rose-600 font-bold">Missing</span>}
                    </div>
                    <div className="flex justify-between"><span>Documents:</span><strong className={vg.docCleared ? 'text-emerald-600' : 'text-amber-600'}>{vg.docStatus || c.docVerificationStatus || 'Pending'}</strong></div>
                    <div className="flex justify-between"><span>BGV Record:</span><strong className={vg.bgvCleared ? 'text-emerald-600' : 'text-amber-600'}>{vg.bgvStatus || 'Pending'}</strong></div>
                    <div className="flex justify-between"><span>Visa Status:</span><strong className={vg.visaCleared ? 'text-emerald-600' : 'text-amber-600'}>{vg.visaStatus || 'Needs Assessment'}</strong></div>
                  </div>
                  {!vg.clearedForPlacement && (vg.blockers || []).length > 0 && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold pt-1">
                      Blockers: {vg.blockers.join(' • ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 flex flex-wrap justify-between items-center gap-3">
                <div className="text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {lr ? `${lr.roundName} • ${lr.interviewDate} at ${lr.interviewTime} (${lr.interviewMode})` : 'Interview round awaiting schedule'}
                  </p>
                  <p className="text-slate-500">Current Attendance / Status: <strong>{lr?.status || c.stage || 'Pending'}</strong></p>
                </div>
                {lr && (
                  <select
                    value={lr.status || 'Scheduled'}
                    onChange={async (e) => {
                      await handleUpdateAttendanceStatus(c, e.target.value);
                      setVerifyCheckTarget(null);
                    }}
                    className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl px-3 py-1.5 text-xs font-bold"
                  >
                    {['Confirmed', 'Scheduled', 'Candidate No-Show', 'Feedback Pending'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
                <button type="button" onClick={() => setVerifyCheckTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                  Close
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyCheckTarget(null);
                      setActiveTab(lr ? 'calendar' : 'evaluations');
                      setSearchQuery(c.name);
                    }}
                    className="px-4 py-2 rounded-xl bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <ArrowRight className="w-4 h-4" /> {lr ? 'Go to Calendar Session' : 'Open in Pending Evaluations'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* INTERVIEW CALENDAR -> LIVE INTERVIEW SESSION CONSOLE MODAL */}
      {liveSessionTarget && (() => {
        const c = liveSessionTarget.candidate;
        const r = liveSessionTarget.round;
        const vg = c?.verificationGate || {};
        const pm = c?.profileMatch || {};
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
              <div className="flex justify-between items-start border-b border-slate-200 dark:border-navy-800 pb-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    Live Interview Session Console
                  </span>
                  <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white mt-1">{c?.name}</h3>
                  <p className="text-slate-500">{r?.roundName} • {c?.jobTitle} ({c?.companyName})</p>
                </div>
                <button type="button" onClick={() => setLiveSessionTarget(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-xs">
                <div className="space-y-1.5">
                  <p><strong>Scheduled Slot:</strong> {r?.interviewDate} at {r?.interviewTime}</p>
                  <p><strong>Mode:</strong> {r?.interviewMode || 'Online'}</p>
                  <p><strong>Current Status:</strong> {r?.status || 'Confirmed'}</p>
                  {r?.meetingLink && (
                    <a href={r.meetingLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 mt-1 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-500">
                      <Link2 className="w-3.5 h-3.5" /> Launch Live Meeting <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {r?.officeLocation && <p><strong>Venue:</strong> {r.officeLocation}</p>}
                </div>
                <div className="space-y-1.5">
                  <p><strong>Skill Match:</strong> {pm.matchScore ?? 75}%</p>
                  <p><strong>Resume:</strong> {c?.resumeUrl ? <a href={c.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-bold">Open CV</a> : 'Missing'}</p>
                  <p><strong>Docs / BGV / Visa:</strong> {vg.docStatus || 'Pending'} / {vg.bgvStatus || 'Pending'} / {vg.visaStatus || 'Pending'}</p>
                </div>
              </div>

              <div>
                <label className="block font-bold text-xs mb-1">Session Notes &amp; Key Topics Covered</label>
                <textarea
                  rows={3}
                  value={liveSessionNotes}
                  onChange={(e) => setLiveSessionNotes(e.target.value)}
                  placeholder="Record candidate responses, technical accuracy, communication clarity, or slot attendance notes during the live call..."
                  className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleUpdateAttendanceStatus(c, 'Candidate No-Show');
                      setLiveSessionTarget(null);
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 font-bold text-xs cursor-pointer"
                  >
                    Mark No-Show
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleUpdateAttendanceStatus(c, 'Feedback Pending');
                      setLiveSessionTarget(null);
                    }}
                    className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-bold text-xs cursor-pointer"
                  >
                    Save Session &amp; Queue Feedback
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const targetCand = c;
                    const targetRound = r;
                    const carriedNotes = liveSessionNotes;
                    setLiveSessionTarget(null);
                    setActiveTab('evaluations');
                    openEvaluateModal(targetCand, targetRound);
                    if (carriedNotes) {
                      setEvalForm((prev) => ({ ...prev, interviewerRemarks: carriedNotes }));
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold text-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <ClipboardCheck className="w-4 h-4" /> Finish Call &amp; Score in Evaluations
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-[11px]">
              <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 font-extrabold">
                Match: {evaluateTarget.candidate.profileMatch?.matchScore ?? 75}%
              </span>
              <span className="font-semibold">
                Resume: {evaluateTarget.candidate.resumeUrl ? <a href={evaluateTarget.candidate.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-bold">Open CV</a> : 'Missing'}
              </span>
              <span className="font-semibold">
                • Docs: <strong>{evaluateTarget.candidate.verificationGate?.docStatus || 'Pending'}</strong>
              </span>
              <span className="font-semibold">
                • BGV: <strong>{evaluateTarget.candidate.verificationGate?.bgvStatus || 'Pending'}</strong>
              </span>
              <span className="font-semibold">
                • Visa: <strong>{evaluateTarget.candidate.verificationGate?.visaStatus || 'Pending'}</strong>
              </span>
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
              {evalError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 font-bold">
                  {evalError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEvaluateTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={submittingEval} className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer disabled:opacity-60">
                  {submittingEval ? 'Submitting...' : 'Submit Interview Evaluation'}
                </button>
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

      {/* ASSIGN COMPLETED CANDIDATE TO PLACEMENT COORDINATOR MODAL */}
      {placementAssignCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-purple-600" />
                  <span>Assign to Placement</span>
                </h3>
                <p className="text-slate-500">{placementAssignCandidate.name} • {placementAssignCandidate.jobTitle} • Score: {placementAssignCandidate.latestInterviewScore || '—'}/5</p>
              </div>
              <button type="button" onClick={() => setPlacementAssignCandidate(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {placementAssignCandidate.verificationGate && (
              <div className={`p-3 rounded-xl border text-xs font-bold ${
                placementAssignCandidate.verificationGate.clearedForPlacement
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
              }`}>
                <div>Visa &amp; Verification: {placementAssignCandidate.verificationGate.statusLabel}</div>
                {!placementAssignCandidate.verificationGate.clearedForPlacement && (placementAssignCandidate.verificationGate.blockers || []).length > 0 && (
                  <div className="text-[11px] font-normal mt-0.5">
                    Pending before Offer/Submission: {placementAssignCandidate.verificationGate.blockers.join('; ')}
                  </div>
                )}
              </div>
            )}

            {placementAssignError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 font-bold">
                {placementAssignError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block font-bold">Select Placement Coordinator *</label>
              {coordinatorsList.length === 0 ? (
                <p className="text-amber-700 dark:text-amber-300 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30">
                  No active Placement Coordinator accounts found.
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {coordinatorsList.map((coord) => {
                    const idVal = coord.employeeId || coord.id;
                    const checked = selectedCoordinatorId === idVal;
                    return (
                      <label
                        key={idVal}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'border-purple-500 bg-purple-50/70 dark:bg-purple-950/20'
                            : 'border-slate-200 dark:border-navy-800 hover:bg-slate-50 dark:hover:bg-navy-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="plcCoordId"
                            value={idVal}
                            checked={checked}
                            onChange={() => setSelectedCoordinatorId(idVal)}
                            className="accent-purple-600"
                          />
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{coord.name}</div>
                            <div className="text-[10px] text-slate-500">{coord.designation} • {coord.department}</div>
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400">Active: {coord.activeAssignedCount ?? 0}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block font-bold mb-1">Handover Remarks (Optional)</label>
              <textarea
                rows={2}
                value={placementAssignNotes}
                onChange={(e) => setPlacementAssignNotes(e.target.value)}
                placeholder="Notes for Placement Coordinator..."
                className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPlacementAssignCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedCoordinatorId || submittingPlacementAssign}
                onClick={() => handleConfirmPlacementAssign(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {submittingPlacementAssign ? 'Assigning...' : 'Assign Coordinator'}
              </button>
              {canJumpToPlacement && (
                <button
                  type="button"
                  disabled={!selectedCoordinatorId || submittingPlacementAssign}
                  onClick={() => handleConfirmPlacementAssign(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <span>{submittingPlacementAssign ? 'Opening...' : 'Assign & Go to Placement Dashboard'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </ScrollReveal>
  );
};
