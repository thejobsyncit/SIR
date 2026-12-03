import React, { useState, useEffect, useCallback, useMemo } from 'react';
import ScrollReveal from '../../components/ScrollReveal';
import { useCrm } from '../context/CrmContext';
import {
  Users,
  Clock,
  CheckCircle2,
  Send,
  Calendar,
  Award,
  Briefcase,
  Search,
  Eye,
  FileCheck,
  Building2,
  X,
  ExternalLink,
  AlertTriangle,
  Bell,
  Phone,
  MessageSquare,
  CalendarPlus,
  Lock,
  UserCheck,
  History
} from 'lucide-react';

const INTERVIEW_STATUS_OPTIONS = [
  'Scheduling Pending',
  'Confirmation Pending',
  'Confirmed',
  'Scheduled',
  'Rescheduled',
  'Completed',
  'Candidate No-Show',
  'Feedback Pending'
];

const PLACEMENT_STATUS_OPTIONS = [
  'Selection Confirmed',
  'Offer Processing',
  'Offer Released',
  'Offer Accepted',
  'Offer Declined',
  'Joining Pending',
  'Joined',
  'Placement Completed'
];

const OFFER_LETTER_STATUSES = ['Processing', 'Released', 'Accepted', 'Declined', 'Pending'];
const ACCEPTANCE_STATUSES = ['Pending', 'Accepted', 'Declined'];

const STATUS_BADGE_MAP = {
  'Scheduling Pending': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300',
  'Confirmation Pending': 'bg-yellow-100 dark:bg-yellow-500/20 text-yellow-800 dark:text-yellow-300 border-yellow-300',
  Confirmed: 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border-indigo-300',
  Scheduled: 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-300',
  Rescheduled: 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 border-cyan-300',
  Completed: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300',
  'Candidate No-Show': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300',
  'Feedback Pending': 'bg-orange-100 dark:bg-orange-500/20 text-orange-800 dark:text-orange-300 border-orange-300',
  'Visa & Verification Pending': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300',
  'Selection Confirmed': 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300',
  'Offer Processing': 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border-indigo-300',
  'Offer Released': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300',
  'Offer Accepted': 'bg-teal-100 dark:bg-teal-500/20 text-teal-800 dark:text-teal-300 border-teal-300',
  'Offer Declined': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300',
  'Joining Pending': 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border-purple-300',
  Joined: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300',
  'Placement Completed': 'bg-emerald-600 text-white border-emerald-700',
  'Successfully Placed': 'bg-emerald-600 text-white border-emerald-700'
};

const getLatestRound = (cand) => {
  const rounds = cand?.interviewRounds || [];
  if (rounds.length === 0) return null;
  return rounds[rounds.length - 1];
};

const getLatestOffer = (cand) => {
  const offers = cand?.placementOffers || [];
  if (offers.length === 0) return null;
  return offers[0];
};

const isPlacementCompletedState = (c) => {
  const offer = getLatestOffer(c);
  const stages = ['Joined', 'Placement Completed', 'Successfully Placed'];
  return stages.includes(c.finalPlacementStatus) || stages.includes(c.pipelineStage) || stages.includes(offer?.finalPlacementStatus);
};

export const CrmPlacementCoordinator = ({ initialTab = 'queue' }) => {
  const { crmToken, setCrmToken, currentRole, currentEmployee, user, employees } = useCrm();
  const [allCandidates, setAllCandidates] = useState([]);
  const [interviewersList, setInterviewersList] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  useEffect(() => {
    setActiveTab(initialTab);
    setStatusFilter('all');
  }, [initialTab]);

  // Modals
  const [scheduleCandidate, setScheduleCandidate] = useState(null);
  const [resultCommsCandidate, setResultCommsCandidate] = useState(null);
  const [placementCandidate, setPlacementCandidate] = useState(null);

  const isExecutiveOverride = currentRole === 'Super Admin' || currentRole === 'Admin';
  const isCoordinatorOnly = currentRole === 'Placement Coordinator';

  const [scheduleForm, setScheduleForm] = useState({
    id: '',
    roundNumber: 1,
    roundName: 'Round 1 — Technical & Competency',
    interviewerId: '',
    interviewerName: '',
    interviewDate: new Date().toISOString().slice(0, 10),
    interviewTime: '11:00',
    interviewMode: 'Online',
    meetingLink: '',
    officeLocation: 'Revival International Hub',
    instructions: '',
    status: 'Scheduled',
    availabilityConfirmed: true,
    sendDetailsToCandidate: true
  });

  const [commForm, setCommForm] = useState({
    communicationType: 'Candidate Availability & Schedule Confirmation',
    channel: 'Phone & WhatsApp',
    notes: '',
    sendReminder: false
  });

  const [subForm, setSubForm] = useState({
    companyName: '',
    employerContactName: '',
    employerEmail: '',
    jobTitle: '',
    jobLocation: '',
    proposedSalary: '',
    submissionDate: new Date().toISOString().slice(0, 10),
    submissionRemarks: '',
    consentRecorded: true,
    status: 'Submitted'
  });

  const [offerForm, setOfferForm] = useState({
    editOfferId: '',
    companyName: '',
    offeredJobRole: '',
    salary: '',
    currency: 'AED',
    benefits: '',
    offerStatus: 'Released',
    offerReleaseDate: new Date().toISOString().slice(0, 10),
    candidateAcceptance: 'Pending',
    joiningDate: '',
    actualJoiningDate: '',
    joiningConfirmed: false,
    finalPlacementStatus: 'Offer Released',
    offerLetterRef: ''
  });

  const ensureToken = useCallback(async () => {
    if (crmToken) return crmToken;
    try {
      const res = await fetch('/api/crm/auth/preview-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole: currentRole || 'Placement Coordinator',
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
      'x-crm-user': currentEmployee?.name || user?.name || 'Placement Coordinator',
      'x-crm-role': currentRole || 'Placement Coordinator',
      'x-crm-employee-id': currentEmployee?.employeeId || user?.employeeId || currentEmployee?.id || '',
      'x-crm-email': currentEmployee?.email || user?.email || ''
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [ensureToken, currentEmployee, user, currentRole]);

  const coordinatorsList = useMemo(() => {
    return (employees || []).filter((e) => e.role === 'Placement Coordinator');
  }, [employees]);

  const loadData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const headers = await buildHeaders();
      const params = new URLSearchParams();
      params.set('role', currentRole || 'Placement Coordinator');
      if (currentEmployee?.employeeId || user?.employeeId || currentEmployee?.id) {
        params.set('employeeId', currentEmployee?.employeeId || user?.employeeId || currentEmployee?.id);
      }
      if (currentEmployee?.name || user?.name) {
        params.set('employeeName', currentEmployee?.name || user?.name);
      }

      const [candRes, intRes, actRes] = await Promise.all([
        fetch(`/api/interview-placement/candidates?${params.toString()}`, { cache: 'no-store', headers }),
        fetch('/api/interview-placement/interviewers', { cache: 'no-store', headers }),
        fetch('/api/interview-placement/activity', { cache: 'no-store', headers })
      ]);
      const candData = await candRes.json().catch(() => ({}));
      const intData = await intRes.json().catch(() => ({}));
      const actData = await actRes.json().catch(() => ({}));

      if (candRes.ok && candData.success) {
        const list = candData.candidates || [];
        setAllCandidates(list);
        // Refresh open modal candidate object cleanly
        setResultCommsCandidate((prev) => (prev ? list.find((x) => x.candidateId === prev.candidateId) || prev : null));
        setPlacementCandidate((prev) => (prev ? list.find((x) => x.candidateId === prev.candidateId) || prev : null));
      }
      if (intRes.ok && intData.success) {
        setInterviewersList(intData.interviewers || []);
      }
      if (actRes.ok && actData.success) {
        const assignedIds = new Set((candData.candidates || []).map((c) => c.candidateId));
        setActivityLogs(isCoordinatorOnly ? (actData.logs || []).filter((l) => assignedIds.has(l.candidateId)) : (actData.logs || []));
        setNotifications(
          isCoordinatorOnly
            ? (actData.notifications || []).filter((n) => n.targetRole === 'Placement Coordinator' || n.targetRole === 'All' || assignedIds.has(n.candidateId))
            : (actData.notifications || [])
        );
      }
    } catch (err) {
      console.error('Failed to load Placement Coordinator data:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [buildHeaders, currentRole, currentEmployee, user, isCoordinatorOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleSync = () => loadData(true);
    window.addEventListener('focus', handleSync);
    window.addEventListener('sir-interview-queue-updated', handleSync);
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') handleSync();
    }, 45000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('sir-interview-queue-updated', handleSync);
    };
  }, [loadData]);

  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // All 12 Exact Live DB KPIs from Section 2
  const kpis = useMemo(() => {
    const totalAssignedCandidates = allCandidates.length;
    const allRounds = allCandidates.flatMap((c) => c.interviewRounds || []);
    const interviewsScheduled = allCandidates.filter((c) =>
      ['Scheduled', 'Rescheduled', 'Confirmed'].includes(getLatestRound(c)?.status || c.interviewStatus)
    ).length;
    const interviewsConfirmed = allCandidates.filter((c) =>
      (getLatestRound(c)?.status || c.interviewStatus) === 'Confirmed'
    ).length;
    const interviewsToday = allRounds.filter((r) => r.interviewDate === todayISO).length;
    const interviewsCompleted = allCandidates.filter((c) =>
      c.interviewStatus === 'Completed' || Boolean(c.latestInterviewResult) || (c.interviewRounds || []).some((r) => r.status === 'Completed' || Boolean(r.finalRecommendation))
    ).length;
    const candidatesAwaitingResults = allCandidates.filter((c) => {
      const lr = getLatestRound(c);
      return lr && !lr.finalRecommendation && !c.latestInterviewResult;
    }).length;
    const selectedCandidates = allCandidates.filter((c) => c.latestInterviewResult === 'Selected').length;
    const offersReleased = allCandidates.filter((c) => {
      const o = getLatestOffer(c);
      return o && ['Released', 'Offer Released', 'Accepted', 'Offer Accepted'].includes(o.offerStatus);
    }).length;
    const offersAccepted = allCandidates.filter((c) => {
      const o = getLatestOffer(c);
      return o && (o.candidateAcceptance === 'Accepted' || o.offerStatus === 'Accepted' || c.pipelineStage === 'Offer Accepted');
    }).length;
    const joiningPending = allCandidates.filter((c) => {
      const o = getLatestOffer(c);
      return ['Joining Pending', 'Offer Accepted'].includes(c.pipelineStage) || o?.finalPlacementStatus === 'Joining Pending';
    }).length;
    const candidatesJoined = allCandidates.filter((c) => {
      const o = getLatestOffer(c);
      return c.pipelineStage === 'Joined' || c.finalPlacementStatus === 'Joined' || o?.finalPlacementStatus === 'Joined' || Boolean(o?.joiningConfirmedAt);
    }).length;
    const successfulPlacements = allCandidates.filter((c) => isPlacementCompletedState(c)).length;

    return {
      totalAssignedCandidates,
      interviewsScheduled,
      interviewsConfirmed,
      interviewsToday,
      interviewsCompleted,
      candidatesAwaitingResults,
      selectedCandidates,
      offersReleased,
      offersAccepted,
      joiningPending,
      candidatesJoined,
      successfulPlacements
    };
  }, [allCandidates, todayISO]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCandidates.filter((c) => {
      if (activeTab === 'review') {
        // Pending scheduling / coordination before result
        if (c.latestInterviewResult === 'Selected' && !['Scheduling Pending', 'Confirmation Pending', 'Rescheduled'].includes(c.interviewStatus)) {
          // Still show if statusFilter explicitly asks, else focus on coordination candidates or all
        }
      } else if (activeTab === 'interviews') {
        const lr = getLatestRound(c);
        if (!lr && !['Scheduling Pending', 'Confirmation Pending', 'Scheduled', 'Confirmed', 'Rescheduled', 'Candidate No-Show', 'Feedback Pending'].includes(c.interviewStatus)) {
          return false;
        }
      } else if (activeTab === 'submissions') {
        if (!c.latestInterviewResult && (c.employerSubmissions || []).length === 0) return false;
      } else if (activeTab === 'offers') {
        if (c.latestInterviewResult !== 'Selected' && (c.placementOffers || []).length === 0 && !['Selection Confirmed', 'Offer Processing', 'Offer Released', 'Offer Accepted', 'Offer Declined', 'Joining Pending', 'Joined', 'Placement Completed', 'Successfully Placed'].includes(c.pipelineStage)) {
          return false;
        }
      }

      const matchesSearch = !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.candidateId || '').toLowerCase().includes(q) ||
        (c.jobTitle || '').toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q);

      const lr = getLatestRound(c);
      const effIntStatus = lr?.status || c.interviewStatus || 'Scheduling Pending';
      const effPlaceStatus = getLatestOffer(c)?.finalPlacementStatus || c.finalPlacementStatus || c.pipelineStage || '';
      const matchesStatus =
        statusFilter === 'all' ||
        effIntStatus === statusFilter ||
        effPlaceStatus === statusFilter ||
        c.pipelineStage === statusFilter ||
        c.latestInterviewResult === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [allCandidates, activeTab, searchQuery, statusFilter]);

  const handleAssignCoordinator = async (candidateId, coordName) => {
    const emp = coordinatorsList.find((e) => e.name === coordName);
    const headers = await buildHeaders();
    const res = await fetch(`/api/interview-placement/candidates/${encodeURIComponent(candidateId)}/assign`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        assignedCoordinatorId: emp?.employeeId || emp?.id || '',
        assignedCoordinatorName: coordName
      })
    });
    if (res.ok) {
      setFeedbackBanner({ type: 'success', text: `Assigned ${coordName || 'Unassigned'} as Placement Coordinator.` });
      await loadData();
    } else {
      const d = await res.json().catch(() => ({}));
      setFeedbackBanner({ type: 'error', text: d.message || 'Failed to assign coordinator.' });
    }
  };

  const openScheduleModal = (cand, isNextRound = false) => {
    const latest = getLatestRound(cand);
    const useExisting = !isNextRound && latest && !latest.finalRecommendation;
    const roundNum = useExisting ? latest.roundNumber || 1 : (cand.interviewRounds?.length || 0) + 1;
    setScheduleCandidate(cand);
    setScheduleForm({
      id: useExisting ? latest.id : '',
      roundNumber: roundNum,
      roundName: useExisting ? latest.roundName : `Round ${roundNum} — ${roundNum > 1 ? 'Next Interview Round' : 'Technical & Competency'}`,
      interviewerId: useExisting ? latest.interviewerId : (cand.assignedInterviewerId || ''),
      interviewerName: useExisting ? latest.interviewerName : (cand.assignedInterviewerName || ''),
      interviewDate: (useExisting && latest.interviewDate) || new Date().toISOString().slice(0, 10),
      interviewTime: (useExisting && latest.interviewTime) || '11:00',
      interviewMode: (useExisting && latest.interviewMode) || 'Online',
      meetingLink: (useExisting && latest.meetingLink) || '',
      officeLocation: (useExisting && latest.officeLocation) || 'Revival International Hub',
      instructions: (useExisting && latest.instructions) || '',
      status: useExisting ? 'Rescheduled' : 'Scheduled',
      availabilityConfirmed: true,
      sendDetailsToCandidate: true
    });
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleCandidate) return;
    const headers = await buildHeaders();
    const selectedInt = interviewersList.find(
      (i) => (i.employeeId || i.id) === scheduleForm.interviewerId || i.name === scheduleForm.interviewerName
    );
    const res = await fetch('/api/interview-placement/interviews/schedule', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...scheduleForm,
        interviewerId: selectedInt?.employeeId || selectedInt?.id || scheduleForm.interviewerId,
        interviewerName: selectedInt?.name || scheduleForm.interviewerName,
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
    window.dispatchEvent(new Event('sir-interview-queue-updated'));
    setFeedbackBanner({
      type: 'success',
      text: `Interview ${scheduleForm.id ? 'rescheduled' : 'scheduled'} for ${scheduleCandidate.name} with ${selectedInt?.name || scheduleForm.interviewerName}.`
    });
    await loadData();
  };

  const handleSendQuickReminder = async (cand) => {
    const lr = getLatestRound(cand);
    const headers = await buildHeaders();
    const res = await fetch(`/api/interview-placement/placement/${encodeURIComponent(cand.candidateId)}/communication`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        candidateName: cand.name,
        communicationType: 'Interview Reminder Sent',
        channel: 'Email & WhatsApp',
        notes: lr
          ? `Sent reminder for ${lr.roundName} on ${lr.interviewDate} at ${lr.interviewTime} (${lr.interviewMode})${lr.meetingLink ? ` • ${lr.meetingLink}` : ''}.`
          : `Sent interview coordination follow-up reminder to ${cand.name}.`,
        sendReminder: true
      })
    });
    if (res.ok) {
      setFeedbackBanner({ type: 'success', text: `Interview reminder sent & logged for ${cand.name}.` });
      await loadData(true);
    }
  };

  const handleQuickInterviewStatus = async (cand, nextStatus) => {
    const lr = getLatestRound(cand);
    if (!lr?.id) {
      setFeedbackBanner({ type: 'error', text: 'Schedule an interview first before updating status.' });
      return;
    }
    const headers = await buildHeaders();
    const res = await fetch(`/api/interview-placement/interviews/${encodeURIComponent(lr.id)}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: nextStatus, candidateName: cand.name })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setFeedbackBanner({ type: 'error', text: data.message || 'Failed to update interview status.' });
      return;
    }
    setFeedbackBanner({ type: 'success', text: `Interview status updated to "${nextStatus}" for ${cand.name}.` });
    await loadData(true);
  };

  const openResultCommsModal = (cand) => {
    setResultCommsCandidate(cand);
    setCommForm({
      communicationType: cand.latestInterviewResult ? 'Inform Candidate About Interview Result' : 'Candidate Availability & Schedule Confirmation',
      channel: 'Phone & Email',
      notes: '',
      sendReminder: false
    });
    setSubForm({
      companyName: cand.companyName || '',
      employerContactName: '',
      employerEmail: '',
      jobTitle: cand.jobTitle || '',
      jobLocation: cand.jobLocation || '',
      proposedSalary: cand.expectedSalary || '',
      submissionDate: new Date().toISOString().slice(0, 10),
      submissionRemarks: '',
      consentRecorded: true,
      status: 'Submitted'
    });
  };

  const handleLogCommunication = async (e) => {
    e.preventDefault();
    if (!resultCommsCandidate) return;
    const headers = await buildHeaders();
    const res = await fetch(`/api/interview-placement/placement/${encodeURIComponent(resultCommsCandidate.candidateId)}/communication`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        candidateName: resultCommsCandidate.name,
        ...commForm
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setFeedbackBanner({ type: 'error', text: data.message || 'Failed to save communication record.' });
      return;
    }
    setCommForm((p) => ({ ...p, notes: '', sendReminder: false }));
    setFeedbackBanner({ type: 'success', text: `Communication history updated for ${resultCommsCandidate.name}.` });
    await loadData(true);
  };

  const handleSubmitToCompany = async (e) => {
    e.preventDefault();
    if (!resultCommsCandidate) return;
    const headers = await buildHeaders();
    const res = await fetch(`/api/interview-placement/placement/${encodeURIComponent(resultCommsCandidate.candidateId)}/submissions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...subForm,
        candidateName: resultCommsCandidate.name
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setFeedbackBanner({ type: 'error', text: data.message || 'Failed to submit to company.' });
      return;
    }
    setFeedbackBanner({ type: 'success', text: `${resultCommsCandidate.name} submitted to ${subForm.companyName}.` });
    await loadData(true);
  };

  const openPlacementModal = (cand) => {
    const latestOffer = getLatestOffer(cand);
    const latestSub = (cand.employerSubmissions || [])[0];
    setPlacementCandidate(cand);
    setOfferForm({
      editOfferId: latestOffer?.id || '',
      companyName: latestOffer?.companyName || latestSub?.companyName || cand.companyName || '',
      offeredJobRole: latestOffer?.offeredJobRole || latestSub?.jobTitle || cand.jobTitle || '',
      salary: latestOffer?.salary || latestSub?.proposedSalary || cand.expectedSalary || '',
      currency: latestOffer?.currency || 'AED',
      benefits: latestOffer?.benefits || 'Visa, Medical Insurance, Annual Ticket',
      offerStatus: latestOffer?.offerStatus || 'Released',
      offerReleaseDate: latestOffer?.offerReleaseDate || new Date().toISOString().slice(0, 10),
      candidateAcceptance: latestOffer?.candidateAcceptance || 'Pending',
      joiningDate: latestOffer?.joiningDate || '',
      actualJoiningDate: latestOffer?.actualJoiningDate || '',
      joiningConfirmed: Boolean(latestOffer?.joiningConfirmedAt),
      finalPlacementStatus:
        PLACEMENT_STATUS_OPTIONS.includes(latestOffer?.finalPlacementStatus)
          ? latestOffer.finalPlacementStatus
          : (PLACEMENT_STATUS_OPTIONS.includes(cand.finalPlacementStatus) ? cand.finalPlacementStatus : 'Selection Confirmed'),
      offerLetterRef: latestOffer?.offerLetterRef || `OFF-${Date.now().toString().slice(-6)}`
    });
  };

  const handleSavePlacementOffer = async (e) => {
    e.preventDefault();
    if (!placementCandidate) return;
    const headers = await buildHeaders();
    const isUpdate = Boolean(offerForm.editOfferId);
    const url = isUpdate
      ? `/api/interview-placement/offers/${encodeURIComponent(offerForm.editOfferId)}`
      : `/api/interview-placement/placement/${encodeURIComponent(placementCandidate.candidateId)}/offers`;
    const res = await fetch(url, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers,
      body: JSON.stringify({
        ...offerForm,
        candidateName: placementCandidate.name
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setFeedbackBanner({ type: 'error', text: data.message || 'Failed to save placement & offer details.' });
      return;
    }
    setFeedbackBanner({
      type: 'success',
      text: offerForm.joiningConfirmed
        ? `${placementCandidate.name} joining confirmed — Placement Status: ${data.finalPlacementStatus || 'Placement Completed'}!`
        : `Placement tracking saved for ${placementCandidate.name}.`
    });
    await loadData(true);
  };

  const handleQuickConfirmJoining = async (offer) => {
    if (!placementCandidate) return;
    const headers = await buildHeaders();
    const actualDate = offerForm.actualJoiningDate || new Date().toISOString().slice(0, 10);
    const res = await fetch(`/api/interview-placement/offers/${encodeURIComponent(offer.id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        offerStatus: 'Accepted',
        candidateAcceptance: 'Accepted',
        actualJoiningDate: actualDate,
        joiningConfirmed: true,
        finalPlacementStatus: 'Placement Completed',
        candidateName: placementCandidate.name
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setOfferForm((p) => ({
        ...p,
        offerStatus: 'Accepted',
        candidateAcceptance: 'Accepted',
        actualJoiningDate: actualDate,
        joiningConfirmed: true,
        finalPlacementStatus: 'Placement Completed'
      }));
      setFeedbackBanner({ type: 'success', text: `${placementCandidate.name} confirmed as Joined — Placement Completed!` });
      await loadData(true);
    } else {
      setFeedbackBanner({ type: 'error', text: data.message || 'Failed to confirm joining.' });
    }
  };

  return (
    <ScrollReveal>
      <div className="space-y-6 text-xs font-sans">
        {/* Header */}
        <div className="bg-white dark:bg-navy-950 p-6 rounded-3xl border border-slate-200 dark:border-navy-800 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-gold-500/15 text-gold-700 dark:text-gold-400 border border-gold-500/30 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
                {isCoordinatorOnly ? 'Placement Coordinator Role Workspace' : 'Placement Coordination Oversight'}
              </span>
              {isCoordinatorOnly && (
                <span className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 text-[10px] font-bold px-2.5 py-1 rounded-full">
                  Assigned Candidates Only • Read-Only Evaluations
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
              Placement Coordinator Dashboard &amp; Candidate Tracking
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Coordinate interview schedules with candidates, companies &amp; interviewers, track read-only interview evaluations, manage offers, and confirm joining until placement completion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'queue', label: `All Assigned (${allCandidates.length})` },
              { id: 'interviews', label: `Interview Scheduling` },
              { id: 'submissions', label: `Results & Comms` },
              { id: 'offers', label: `Placement & Offers (${kpis.selectedCandidates})` },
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

        {/* 12 Exact Live DB KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Assigned Candidates', value: kpis.totalAssignedCandidates, icon: Users, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'Interviews Scheduled', value: kpis.interviewsScheduled, icon: Calendar, color: 'text-indigo-600 dark:text-indigo-400' },
            { label: 'Interviews Confirmed', value: kpis.interviewsConfirmed, icon: CheckCircle2, color: 'text-cyan-600 dark:text-cyan-400' },
            { label: 'Interviews Today', value: kpis.interviewsToday, icon: Clock, color: 'text-purple-600 dark:text-purple-400' },
            { label: 'Interviews Completed', value: kpis.interviewsCompleted, icon: FileCheck, color: 'text-teal-600 dark:text-teal-400' },
            { label: 'Candidates Awaiting Results', value: kpis.candidatesAwaitingResults, icon: Clock, color: 'text-amber-600 dark:text-amber-400' },
            { label: 'Selected Candidates', value: kpis.selectedCandidates, icon: UserCheck, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Offers Released', value: kpis.offersReleased, icon: Send, color: 'text-amber-700 dark:text-gold-400' },
            { label: 'Offers Accepted', value: kpis.offersAccepted, icon: Briefcase, color: 'text-teal-700 dark:text-teal-300' },
            { label: 'Joining Pending', value: kpis.joiningPending, icon: AlertTriangle, color: 'text-orange-600 dark:text-orange-400' },
            { label: 'Candidates Joined', value: kpis.candidatesJoined, icon: Building2, color: 'text-emerald-700 dark:text-emerald-300' },
            { label: 'Successful Placements', value: kpis.successfulPlacements, icon: Award, color: 'text-emerald-800 dark:text-emerald-200' }
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 p-3.5 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 leading-tight">{k.label}</span>
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${k.color}`} />
                </div>
                <p className={`font-serif text-xl font-bold ${k.color}`}>{k.value}</p>
              </div>
            );
          })}
        </div>

        {/* ALERTS & COMMUNICATION TAB */}
        {activeTab === 'notifications' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 space-y-3">
              <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Placement &amp; Interview Alerts</h3>
              {notifications.length === 0 ? (
                <p className="text-slate-500">No placement notifications yet.</p>
              ) : notifications.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <p className="font-bold text-slate-900 dark:text-white">{n.title}</p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 space-y-3">
              <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Candidate Coordination Activity</h3>
              {activityLogs.length === 0 ? (
                <p className="text-slate-500">No activity recorded yet.</p>
              ) : activityLogs.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <div className="flex justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{a.action}</span>
                    <span className="text-[10px] text-slate-400">{new Date(a.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">{a.candidateName} • By {a.employeeName} ({a.employeeRole})</p>
                  {a.remarks && <p className="text-[11px] text-slate-500 mt-0.5">{a.remarks}</p>}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* CANDIDATE COORDINATION TABLE */
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search candidate name, phone, email, company, job position..."
                  className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold focus:outline-none focus:border-gold-500"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl px-3 py-2 font-semibold"
              >
                <option value="all">All Interview &amp; Placement Statuses</option>
                {INTERVIEW_STATUS_OPTIONS.map((s) => (
                  <option key={`int-${s}`} value={s}>Interview: {s}</option>
                ))}
                {PLACEMENT_STATUS_OPTIONS.map((s) => (
                  <option key={`plc-${s}`} value={s}>Placement: {s}</option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="py-10 text-center text-slate-500 font-bold">Loading assigned candidates from database...</div>
            ) : filteredCandidates.length === 0 ? (
              <div className="py-12 text-center bg-slate-50 dark:bg-navy-950 rounded-2xl border border-dashed border-slate-300 dark:border-navy-800 space-y-1">
                <p className="font-serif text-base font-bold text-slate-700 dark:text-slate-200">
                  No Assigned Candidates in This View
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Candidates assigned to you by HR Operations (or Super Admin) appear here automatically for scheduling, result follow-up, and placement tracking.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                      <th className="p-3 whitespace-nowrap">Candidate Name</th>
                      <th className="p-3 whitespace-nowrap">Contact Number</th>
                      <th className="p-3 whitespace-nowrap">Email</th>
                      <th className="p-3 whitespace-nowrap">Company Name</th>
                      <th className="p-3 whitespace-nowrap">Job Position</th>
                      <th className="p-3 whitespace-nowrap">Interviewer Name</th>
                      <th className="p-3 whitespace-nowrap">Interview Date</th>
                      <th className="p-3 whitespace-nowrap">Interview Status</th>
                      <th className="p-3 whitespace-nowrap">Visa &amp; Verification</th>
                      <th className="p-3 whitespace-nowrap">Placement Status</th>
                      {isExecutiveOverride && <th className="p-3 whitespace-nowrap">Coordinator</th>}
                      <th className="p-3 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {filteredCandidates.map((c) => {
                      const lr = getLatestRound(c);
                      const lo = getLatestOffer(c);
                      const effIntStatus = lr?.status || c.interviewStatus || 'Scheduling Pending';
                      const effPlaceStatus =
                        lo?.finalPlacementStatus ||
                        (c.latestInterviewResult === 'Selected'
                          ? (c.verificationGate?.clearedForPlacement
                              ? (c.pipelineStage === 'Visa & Verification Pending' ? 'Selection Confirmed' : (c.pipelineStage || 'Selection Confirmed'))
                              : 'Visa & Verification Pending')
                          : c.finalPlacementStatus || c.pipelineStage);
                      const isSelectedCand =
                        c.latestInterviewResult === 'Selected' ||
                        (c.placementOffers || []).length > 0 ||
                        PLACEMENT_STATUS_OPTIONS.includes(c.pipelineStage) ||
                        c.pipelineStage === 'Successfully Placed';
                      const isVerificationCleared = Boolean(c.verificationGate?.clearedForPlacement);
                      const canOpenOfferModal = isSelectedCand && isVerificationCleared;
                      return (
                        <tr key={c.candidateId} className="hover:bg-slate-50 dark:hover:bg-navy-950/60 transition">
                          <td className="p-3 whitespace-nowrap">
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            <p className="text-[10px] font-mono text-gold-700 dark:text-gold-400">{c.candidateId}</p>
                          </td>
                          <td className="p-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{c.phone || '—'}</td>
                          <td className="p-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">{c.email || '—'}</td>
                          <td className="p-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{lo?.companyName || c.companyName || '—'}</td>
                          <td className="p-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">{lo?.offeredJobRole || c.jobTitle || '—'}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {lr?.interviewerName || c.assignedInterviewerName || 'Unassigned'}
                            </span>
                          </td>
                          <td className="p-3 font-mono whitespace-nowrap">
                            {lr?.interviewDate ? (
                              <span>{lr.interviewDate} <span className="text-slate-500">{lr.interviewTime}</span></span>
                            ) : (
                              <span className="text-slate-400">Not Scheduled</span>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <div className="space-y-1">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[effIntStatus] || STATUS_BADGE_MAP['Scheduling Pending']}`}>
                                {effIntStatus}
                              </span>
                              {c.latestInterviewResult && (
                                <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                  Result: {c.latestInterviewResult}{c.latestInterviewScore ? ` (${c.latestInterviewScore}/5)` : ''}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            {c.verificationGate ? (
                              <div className="space-y-1">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                    isVerificationCleared
                                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300'
                                      : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300'
                                  }`}
                                  title={(c.verificationGate.blockers || []).join(' • ')}
                                >
                                  {c.verificationGate.statusLabel}
                                </span>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                  Docs: {c.verificationGate.docStatus} • BGV: {c.verificationGate.bgvStatus}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Not Initiated</span>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[effPlaceStatus] || 'bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border-slate-300'}`}>
                              {effPlaceStatus || 'Coordination Pending'}
                            </span>
                          </td>
                          {isExecutiveOverride && (
                            <td className="p-3 whitespace-nowrap">
                              <select
                                value={c.assignedCoordinatorName || ''}
                                onChange={(e) => handleAssignCoordinator(c.candidateId, e.target.value)}
                                className="bg-slate-100 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-lg px-2 py-1 text-[11px] font-bold"
                              >
                                <option value="">Unassigned</option>
                                {coordinatorsList.map((emp) => (
                                  <option key={emp.id} value={emp.name}>{emp.name}</option>
                                ))}
                              </select>
                            </td>
                          )}
                          <td className="p-3 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openScheduleModal(c)}
                                className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                title="Coordinate & Schedule / Reschedule Interview"
                              >
                                <CalendarPlus className="w-3.5 h-3.5" /> {lr ? 'Schedule / Edit' : 'Schedule'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSendQuickReminder(c)}
                                className="px-2 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                title="Send Interview Reminder to Candidate"
                              >
                                <Bell className="w-3.5 h-3.5" /> Remind
                              </button>
                              <button
                                type="button"
                                onClick={() => openResultCommsModal(c)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                title="View Read-Only Evaluation & Log Communication"
                              >
                                <Eye className="w-3.5 h-3.5" /> Result &amp; Comms
                              </button>
                              <button
                                type="button"
                                disabled={!canOpenOfferModal}
                                onClick={() => openPlacementModal(c)}
                                className={`px-2.5 py-1.5 rounded-lg font-extrabold text-[11px] inline-flex items-center gap-1 ${
                                  canOpenOfferModal
                                    ? 'bg-gold-500 text-navy-950 cursor-pointer hover:opacity-90'
                                    : 'bg-slate-100 dark:bg-navy-800 text-slate-400 cursor-not-allowed'
                                }`}
                                title={
                                  canOpenOfferModal
                                    ? 'Manage Offer Letter & Joining Confirmation'
                                    : !isSelectedCand
                                    ? 'Available once candidate is Selected'
                                    : `Blocked until Visa & Verification clears: ${(c.verificationGate?.blockers || ['Pending check']).join(', ')}`
                                }
                              >
                                <Award className="w-3.5 h-3.5" /> Offer &amp; Joining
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
      </div>

      {/* INTERVIEW SCHEDULING & COORDINATION MODAL */}
      {scheduleCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
                  Coordinate &amp; Schedule Interview — {scheduleCandidate.name}
                </h3>
                <p className="text-slate-500">{scheduleCandidate.companyName} • {scheduleCandidate.jobTitle} • {scheduleCandidate.phone}</p>
              </div>
              <button type="button" onClick={() => setScheduleCandidate(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {/* Quick Attendance / Progress Updater */}
            {getLatestRound(scheduleCandidate) && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">Track Current Attendance / Progress:</span>
                <select
                  value={getLatestRound(scheduleCandidate)?.status || 'Scheduled'}
                  onChange={(e) => handleQuickInterviewStatus(scheduleCandidate, e.target.value)}
                  className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-lg px-2.5 py-1 font-bold"
                >
                  {INTERVIEW_STATUS_OPTIONS.filter((s) => s !== 'Completed').map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={handleSaveSchedule} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Interview Round *</label>
                <input required value={scheduleForm.roundName} onChange={(e) => setScheduleForm({ ...scheduleForm, roundName: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Coordinate Available Interviewer *</label>
                <select required value={scheduleForm.interviewerName} onChange={(e) => setScheduleForm({ ...scheduleForm, interviewerName: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  <option value="">Select Interviewer</option>
                  {interviewersList.map((emp) => (
                    <option key={emp.id} value={emp.name}>
                      {emp.name} ({emp.activeAssignedCount || 0} active)
                    </option>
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
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                  <option value="Phone">Phone</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Interview Status</label>
                <select value={scheduleForm.status} onChange={(e) => setScheduleForm({ ...scheduleForm, status: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  {INTERVIEW_STATUS_OPTIONS.filter((s) => s !== 'Completed').map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Share Meeting Link</label>
                <input type="url" placeholder="https://meet.google.com/..." value={scheduleForm.meetingLink} onChange={(e) => setScheduleForm({ ...scheduleForm, meetingLink: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Share Venue / Office Information</label>
                <input value={scheduleForm.officeLocation} onChange={(e) => setScheduleForm({ ...scheduleForm, officeLocation: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Instructions &amp; Company Coordination Notes</label>
                <textarea rows={2} value={scheduleForm.instructions} onChange={(e) => setScheduleForm({ ...scheduleForm, instructions: e.target.value })} placeholder="Candidate prep instructions & company coordinator notes..." className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-4">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={scheduleForm.availabilityConfirmed} onChange={(e) => setScheduleForm({ ...scheduleForm, availabilityConfirmed: e.target.checked })} />
                  <span>Candidate availability confirmed</span>
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={scheduleForm.sendDetailsToCandidate} onChange={(e) => setScheduleForm({ ...scheduleForm, sendDetailsToCandidate: e.target.checked })} />
                  <span>Send interview details &amp; link/venue to candidate</span>
                </label>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setScheduleCandidate(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer">
                  {scheduleForm.id ? 'Update & Reschedule Interview' : 'Assign & Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* READ-ONLY EVALUATION VIEW + COMMUNICATION HISTORY + RESULT FOLLOW-UP MODAL */}
      {resultCommsCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
                  Interview Result Tracking &amp; Communication — {resultCommsCandidate.name}
                </h3>
                <p className="text-slate-500">{resultCommsCandidate.jobTitle} • {resultCommsCandidate.companyName} • {resultCommsCandidate.phone}</p>
              </div>
              <button type="button" onClick={() => setResultCommsCandidate(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {/* Read-Only Interviewer Evaluation */}
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-extrabold uppercase text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Interviewer Submitted Evaluation (Read-Only)
                </h4>
                {resultCommsCandidate.latestInterviewResult && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-white dark:bg-navy-900 border border-emerald-300">
                    Result: {resultCommsCandidate.latestInterviewResult} ({resultCommsCandidate.latestInterviewScore || '—'}/5)
                  </span>
                )}
              </div>

              {(resultCommsCandidate.interviewRounds || []).filter((r) => r.finalRecommendation).length === 0 ? (
                <p className="text-slate-600 dark:text-slate-400">
                  No interview evaluation submitted yet by the assigned Interviewer.
                </p>
              ) : (
                <div className="space-y-3">
                  {resultCommsCandidate.interviewRounds.filter((r) => r.finalRecommendation).map((r) => (
                    <div key={r.id} className="p-3.5 rounded-xl bg-white dark:bg-navy-900 border border-emerald-200 dark:border-navy-700 space-y-2">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <span className="font-bold">{r.roundName} • Evaluated by {r.evaluatedBy || r.interviewerName}</span>
                        <span className="font-extrabold text-gold-700 dark:text-gold-400">Avg: {r.averageScore}/5 • {r.finalRecommendation}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                        <div><strong>Technical:</strong> {r.scoreTechnical}/5</div>
                        <div><strong>Communication:</strong> {r.scoreCommunication}/5</div>
                        <div><strong>Problem Solving:</strong> {r.scoreProblemSolving}/5</div>
                        <div><strong>Job Knowledge:</strong> {r.scoreJobKnowledge}/5</div>
                        <div><strong>Overall:</strong> {r.scoreOverall}/5</div>
                      </div>
                      <p><strong>Strengths:</strong> {r.strengths || '—'}</p>
                      <p><strong>Areas of Improvement:</strong> {r.areasOfImprovement || '—'}</p>
                      <p><strong>Interview Feedback:</strong> {r.interviewerRemarks || '—'}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Next Round or Proceed to Placement actions */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = resultCommsCandidate;
                    setResultCommsCandidate(null);
                    openScheduleModal(target, true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <CalendarPlus className="w-3.5 h-3.5" /> Coordinate Next Interview Round
                </button>
                {resultCommsCandidate.latestInterviewResult === 'Selected' && (
                  resultCommsCandidate.verificationGate?.clearedForPlacement ? (
                    <button
                      type="button"
                      onClick={() => {
                        const target = resultCommsCandidate;
                        setResultCommsCandidate(null);
                        openPlacementModal(target);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Award className="w-3.5 h-3.5" /> Open Placement &amp; Offer Tracking
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 font-bold inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Placement Locked — {resultCommsCandidate.verificationGate?.statusLabel || 'Visa & Verification Pending'}
                      {(resultCommsCandidate.verificationGate?.blockers || []).length > 0 && ` (${resultCommsCandidate.verificationGate.blockers.join('; ')})`}
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Candidate & Company Communication Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form onSubmit={handleLogCommunication} className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-3">
                <h4 className="font-serif text-base font-bold flex items-center gap-1.5"><MessageSquare className="w-4 h-4 text-gold-500" /> Log Candidate / Company Communication</h4>
                <div>
                  <label className="block font-bold mb-1">Communication Purpose</label>
                  <select value={commForm.communicationType} onChange={(e) => setCommForm({ ...commForm, communicationType: e.target.value })} className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold">
                    <option value="Candidate Availability & Schedule Confirmation">Candidate Availability &amp; Schedule Confirmation</option>
                    <option value="Inform Candidate About Interview Result">Inform Candidate About Interview Result</option>
                    <option value="Follow Up with Company">Follow Up with Company</option>
                    <option value="Coordinate Next Interview Round">Coordinate Next Interview Round</option>
                    <option value="Track Pending Decision">Track Pending Decision</option>
                    <option value="Offer & Joining Follow-up">Offer &amp; Joining Follow-up</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Channel</label>
                  <select value={commForm.channel} onChange={(e) => setCommForm({ ...commForm, channel: e.target.value })} className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold">
                    <option value="Phone & Email">Phone &amp; Email</option>
                    <option value="Phone Call">Phone Call</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Email">Email</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Communication Notes *</label>
                  <textarea required rows={3} value={commForm.notes} onChange={(e) => setCommForm({ ...commForm, notes: e.target.value })} placeholder="Record candidate response, company feedback follow-up, or next steps..." className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2" />
                </div>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={commForm.sendReminder} onChange={(e) => setCommForm({ ...commForm, sendReminder: e.target.checked })} />
                  <span>Also send interview reminder alert</span>
                </label>
                <button type="submit" className="w-full py-2 rounded-xl bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950 font-extrabold cursor-pointer">
                  Save Communication Log
                </button>
              </form>

              {/* Company Submission Mini-Form */}
              <form onSubmit={handleSubmitToCompany} className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-3">
                <h4 className="font-serif text-base font-bold flex items-center gap-1.5"><Building2 className="w-4 h-4 text-blue-500" /> Company Coordination / Submission</h4>
                <div className="grid grid-cols-2 gap-2">
                  <input required placeholder="Company Name *" value={subForm.companyName} onChange={(e) => setSubForm({ ...subForm, companyName: e.target.value })} className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold" />
                  <input required placeholder="Job Position *" value={subForm.jobTitle} onChange={(e) => setSubForm({ ...subForm, jobTitle: e.target.value })} className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold" />
                  <input placeholder="Employer Contact" value={subForm.employerContactName} onChange={(e) => setSubForm({ ...subForm, employerContactName: e.target.value })} className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2" />
                  <input placeholder="Proposed Salary" value={subForm.proposedSalary} onChange={(e) => setSubForm({ ...subForm, proposedSalary: e.target.value })} className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2" />
                </div>
                <textarea rows={2} placeholder="Company follow-up or submission notes..." value={subForm.submissionRemarks} onChange={(e) => setSubForm({ ...subForm, submissionRemarks: e.target.value })} className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2" />
                <button type="submit" className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold cursor-pointer">
                  Submit / Update Company Record
                </button>
              </form>
            </div>

            {/* Candidate Communication History List */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
              <h4 className="font-extrabold uppercase text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" /> Candidate Communication &amp; Coordination History ({(resultCommsCandidate.communicationLogs || []).length})
              </h4>
              {(resultCommsCandidate.communicationLogs || []).length === 0 ? (
                <p className="text-slate-500">No communication entries logged yet.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {resultCommsCandidate.communicationLogs.map((log) => (
                    <div key={log.id} className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <div className="flex justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{log.action}</span>
                        <span className="text-[10px] text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">{log.remarks}</p>
                      <p className="text-[10px] text-slate-400">Logged by {log.employeeName} ({log.employeeRole})</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PLACEMENT MANAGEMENT (OFFER & JOINING TRACKING) MODAL */}
      {placementCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Placement Management — {placementCandidate.name}</h3>
                <p className="text-slate-500">Track offers, acceptance, expected &amp; actual joining until Placement Completed.</p>
              </div>
              <button type="button" onClick={() => setPlacementCandidate(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {placementCandidate.verificationGate && (
              <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 font-bold ${
                placementCandidate.verificationGate.clearedForPlacement
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300'
              }`}>
                <span>
                  Visa &amp; Verification Gate: {placementCandidate.verificationGate.statusLabel} (Docs: {placementCandidate.verificationGate.docStatus}, BGV: {placementCandidate.verificationGate.bgvStatus}, Visa: {placementCandidate.verificationGate.visaStatus})
                </span>
                {!placementCandidate.verificationGate.clearedForPlacement && (
                  <span className="text-[11px]">
                    Pending: {(placementCandidate.verificationGate.blockers || []).join('; ')}
                  </span>
                )}
              </div>
            )}

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Actual Joining Confirmation is required before marking Placement Status as &ldquo;Joined&rdquo; or &ldquo;Placement Completed&rdquo;.</span>
            </div>

            <form onSubmit={handleSavePlacementOffer} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Company Name *</label>
                <input required value={offerForm.companyName} onChange={(e) => setOfferForm({ ...offerForm, companyName: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Job Position *</label>
                <input required value={offerForm.offeredJobRole} onChange={(e) => setOfferForm({ ...offerForm, offeredJobRole: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Offered Salary</label>
                <input value={offerForm.salary} onChange={(e) => setOfferForm({ ...offerForm, salary: e.target.value })} placeholder="e.g. 22,000" className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Currency</label>
                <input value={offerForm.currency} onChange={(e) => setOfferForm({ ...offerForm, currency: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Offer Letter Status</label>
                <select value={offerForm.offerStatus} onChange={(e) => setOfferForm({ ...offerForm, offerStatus: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  {OFFER_LETTER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Offer Release Date</label>
                <input type="date" value={offerForm.offerReleaseDate} onChange={(e) => setOfferForm({ ...offerForm, offerReleaseDate: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Offer Acceptance Status</label>
                <select value={offerForm.candidateAcceptance} onChange={(e) => setOfferForm({ ...offerForm, candidateAcceptance: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  {ACCEPTANCE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Expected Joining Date</label>
                <input type="date" value={offerForm.joiningDate} onChange={(e) => setOfferForm({ ...offerForm, joiningDate: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Actual Joining Date</label>
                <input type="date" value={offerForm.actualJoiningDate} onChange={(e) => setOfferForm({ ...offerForm, actualJoiningDate: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Placement Status *</label>
                <select value={offerForm.finalPlacementStatus} onChange={(e) => setOfferForm({ ...offerForm, finalPlacementStatus: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-extrabold">
                  {PLACEMENT_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input id="joining-conf-chk" type="checkbox" checked={offerForm.joiningConfirmed} onChange={(e) => setOfferForm({ ...offerForm, joiningConfirmed: e.target.checked })} />
                <label htmlFor="joining-conf-chk" className="font-bold cursor-pointer">
                  Joining Confirmation — Candidate has officially joined the company
                </label>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setPlacementCandidate(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Close</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer">
                  {offerForm.editOfferId ? 'Update Placement & Offer' : 'Save Offer & Placement Tracking'}
                </button>
              </div>
            </form>

            {/* Saved Offers */}
            {(placementCandidate.placementOffers || []).length > 0 && (
              <div className="space-y-2 border-t border-slate-200 dark:border-navy-800 pt-4">
                <h4 className="font-bold text-sm">Recorded Offers &amp; Joining Status ({placementCandidate.placementOffers.length})</h4>
                {placementCandidate.placementOffers.map((o) => (
                  <div key={o.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <p className="font-bold">{o.offeredJobRole} at {o.companyName} ({o.salary} {o.currency})</p>
                      <p className="text-[11px] text-slate-500">
                        Offer Letter: <strong>{o.offerStatus}</strong> • Acceptance: <strong>{o.candidateAcceptance}</strong> • Expected Joining: <strong>{o.joiningDate || 'TBD'}</strong>
                        {o.actualJoiningDate && <> • Actual Joining: <strong>{o.actualJoiningDate}</strong></>}
                      </p>
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">Placement Status: {o.finalPlacementStatus}</p>
                    </div>
                    {!['Placement Completed', 'Successfully Placed'].includes(o.finalPlacementStatus) ? (
                      <button
                        type="button"
                        onClick={() => handleQuickConfirmJoining(o)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                      >
                        Confirm Joining &amp; Complete Placement
                      </button>
                    ) : (
                      <span className="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold">
                        ✓ Placement Completed
                      </span>
                    )}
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
