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
  History,
  Upload,
  Plus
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
  'Successfully Placed': 'bg-emerald-600 text-white border-emerald-700',
  New: 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-300',
  'Sent to Company': 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border-indigo-300',
  Selected: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300',
  Rejected: 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300',
  'On Hold': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300',
  Accepted: 'bg-teal-100 dark:bg-teal-500/20 text-teal-800 dark:text-teal-300 border-teal-300',
  Declined: 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300'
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

  // Modals & New Flow States
  const [scheduleCandidate, setScheduleCandidate] = useState(null);
  const [resultCommsCandidate, setResultCommsCandidate] = useState(null);
  const [placementCandidate, setPlacementCandidate] = useState(null);
  const [companiesList, setCompaniesList] = useState([]);
  const [coordSubTab, setCoordSubTab] = useState('new'); // 'new' | 'sent'
  const [resultsFilter, setResultsFilter] = useState('all'); // 'all' | 'awaiting' | 'rejected_hold'
  const [selectedIds, setSelectedIds] = useState([]);
  const [readOnlyProfile, setReadOnlyProfile] = useState(null);
  const [sendCompanyModal, setSendCompanyModal] = useState(null); // { candidateIds, label }
  const [sendCompanyForm, setSendCompanyForm] = useState({
    mode: 'existing',
    companyId: '',
    companyName: '',
    companyEmail: '',
    message: ''
  });
  const [responseModal, setResponseModal] = useState(null); // { candidate, response }
  const [responseForm, setResponseForm] = useState({
    company_response: 'Selected',
    response_date: new Date().toISOString().slice(0, 10),
    remarks: ''
  });
  const [releaseOfferModal, setReleaseOfferModal] = useState(null);
  const [releaseOfferForm, setReleaseOfferForm] = useState({
    company: '',
    position: '',
    salary: '',
    currency: 'AED',
    joiningDate: '',
    remarks: ''
  });
  const [offerLetterFile, setOfferLetterFile] = useState(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState('');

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

      const [candRes, intRes, actRes, compRes] = await Promise.all([
        fetch(`/api/interview-placement/candidates?${params.toString()}`, { cache: 'no-store', headers }),
        fetch('/api/interview-placement/interviewers', { cache: 'no-store', headers }),
        fetch(`/api/interview-placement/activity?${params.toString()}`, { cache: 'no-store', headers }),
        fetch('/api/interview-placement/placement/companies', { cache: 'no-store', headers })
      ]);
      const candData = await candRes.json().catch(() => ({}));
      const intData = await intRes.json().catch(() => ({}));
      const actData = await actRes.json().catch(() => ({}));
      const compData = await compRes.json().catch(() => ({}));

      if (candRes.ok && candData.success) {
        const list = candData.candidates || [];
        setAllCandidates(list);
        // Refresh open modal candidate object cleanly
        setResultCommsCandidate((prev) => (prev ? list.find((x) => x.candidateId === prev.candidateId) || prev : null));
        setPlacementCandidate((prev) => (prev ? list.find((x) => x.candidateId === prev.candidateId) || prev : null));
        setReadOnlyProfile((prev) => (prev ? list.find((x) => x.candidateId === prev.candidateId) || prev : null));
      }
      if (compRes.ok && compData.success) {
        setCompaniesList(compData.companies || []);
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

  const kpis = useMemo(() => {
    const newProfilesCount = allCandidates.filter((c) => !c.sent_date && (c.placement_status === 'New' || !c.placement_status)).length;
    const sentToCompanyCount = allCandidates.filter((c) => Boolean(c.sent_date || c.sent_company_name)).length;
    const selectedByCompanyCount = allCandidates.filter(
      (c) => c.company_response === 'Selected' || c.placement_status === 'Selected' || ['Offer Released', 'Accepted', 'Declined', 'Joined'].includes(c.placement_status)
    ).length;
    const offersCount = allCandidates.filter((c) => {
      const o = getLatestOffer(c);
      return Boolean(o) || ['Offer Released', 'Accepted', 'Declined', 'Joined'].includes(c.placement_status);
    }).length;
    const joinedCount = allCandidates.filter((c) => {
      const o = getLatestOffer(c);
      return c.placement_status === 'Joined' || c.pipelineStage === 'Joined' || c.finalPlacementStatus === 'Joined' || o?.offerStatus === 'Joined' || Boolean(o?.joiningConfirmedAt);
    }).length;

    return {
      newProfilesCount,
      sentToCompanyCount,
      selectedByCompanyCount,
      offersCount,
      joinedCount,
      totalAssignedCandidates: allCandidates.length,
      selectedCandidates: selectedByCompanyCount,
      offersReleased: offersCount,
      candidatesJoined: joinedCount
    };
  }, [allCandidates]);

  const coordNewProfiles = useMemo(
    () => allCandidates.filter((c) => !c.sent_date && (c.placement_status === 'New' || !c.placement_status)),
    [allCandidates]
  );

  const coordSentProfiles = useMemo(
    () => allCandidates.filter((c) => Boolean(c.sent_date || c.sent_company_name)),
    [allCandidates]
  );

  const offerEligibleCandidates = useMemo(
    () => allCandidates.filter((c) =>
      c.company_response === 'Selected' ||
      c.placement_status === 'Selected' ||
      ['Offer Released', 'Accepted', 'Declined', 'Joined'].includes(c.placement_status)
    ),
    [allCandidates]
  );

  const readFileAsBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const openSendToCompanyModal = (candidateIds, label) => {
    setActionError('');
    setSendCompanyModal({ candidateIds, label });
    const firstComp = companiesList[0];
    setSendCompanyForm({
      mode: companiesList.length > 0 ? 'existing' : 'new',
      companyId: firstComp?.id || '',
      companyName: firstComp?.name || '',
      companyEmail: firstComp?.email || '',
      message: ''
    });
  };

  const handleSendToCompanySubmit = async (e) => {
    e.preventDefault();
    if (!sendCompanyModal) return;
    setActionError('');
    const compName = sendCompanyForm.mode === 'existing'
      ? (companiesList.find((c) => c.id === sendCompanyForm.companyId)?.name || sendCompanyForm.companyName)
      : sendCompanyForm.companyName;
    const compEmail = sendCompanyForm.mode === 'existing'
      ? (companiesList.find((c) => c.id === sendCompanyForm.companyId)?.email || sendCompanyForm.companyEmail)
      : sendCompanyForm.companyEmail;
    if (!String(compName || '').trim()) {
      setActionError('Please select or enter a company name.');
      return;
    }
    setSubmittingAction(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch('/api/interview-placement/placement/send-to-company', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          candidateIds: sendCompanyModal.candidateIds,
          companyId: sendCompanyForm.mode === 'existing' ? sendCompanyForm.companyId : '',
          companyName: compName,
          companyEmail: compEmail,
          message: sendCompanyForm.message
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setActionError(data.message || 'Failed to send to company.');
        return;
      }
      setFeedbackBanner({ type: 'success', text: `Sent ${data.sentCount || sendCompanyModal.candidateIds.length} profile(s) to ${data.companyName}.` });
      setSendCompanyModal(null);
      setSelectedIds([]);
      await loadData(true);
    } catch (_) {
      setActionError('Network error while sending to company.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const openResponseModal = (cand, presetResponse = 'Selected') => {
    setActionError('');
    setResponseModal({ candidate: cand, response: presetResponse });
    setResponseForm({
      company_response: presetResponse,
      response_date: cand?.response_date || new Date().toISOString().slice(0, 10),
      remarks: cand?.company_remarks || ''
    });
  };

  const handleSaveCompanyResponse = async (e) => {
    e.preventDefault();
    if (!responseModal?.candidate) return;
    setActionError('');
    if (!responseForm.response_date) {
      setActionError('Response date is required.');
      return;
    }
    setSubmittingAction(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/placement/${encodeURIComponent(responseModal.candidate.candidateId)}/company-response`, {
        method: 'POST',
        headers,
        body: JSON.stringify(responseForm)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setActionError(data.message || 'Failed to save company response.');
        return;
      }
      setFeedbackBanner({ type: 'success', text: `${responseModal.candidate.name} marked as ${responseForm.company_response}.` });
      setResponseModal(null);
      await loadData(true);
    } catch (_) {
      setActionError('Network error while saving response.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const openReleaseOfferModal = (cand) => {
    setActionError('');
    setOfferLetterFile(null);
    setReleaseOfferModal(cand);
    setReleaseOfferForm({
      company: cand.sent_company_name || cand.companyName || '',
      position: cand.jobTitle || '',
      salary: cand.expectedSalary || '',
      currency: 'AED',
      joiningDate: '',
      remarks: ''
    });
  };

  const handleReleaseOfferSubmit = async (e) => {
    e.preventDefault();
    if (!releaseOfferModal) return;
    setActionError('');
    if (!releaseOfferForm.company || !releaseOfferForm.position || !releaseOfferForm.salary || !releaseOfferForm.joiningDate) {
      setActionError('Company, position, salary, and joining date are required.');
      return;
    }
    setSubmittingAction(true);
    try {
      let docPayload = {};
      if (offerLetterFile) {
        const fileData = await readFileAsBase64(offerLetterFile);
        docPayload = { docName: offerLetterFile.name, fileData, mimeType: offerLetterFile.type };
      }
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/placement/${encodeURIComponent(releaseOfferModal.candidateId)}/release-offer`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...releaseOfferForm, ...docPayload })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setActionError(data.message || 'Failed to release offer.');
        return;
      }
      setFeedbackBanner({ type: 'success', text: `Offer released for ${releaseOfferModal.name}.` });
      setReleaseOfferModal(null);
      setOfferLetterFile(null);
      await loadData(true);
    } catch (_) {
      setActionError('Network error while releasing offer.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleQuickOfferStatusUpdate = async (offerId, candName, status) => {
    const headers = await buildHeaders();
    const res = await fetch(`/api/interview-placement/placement/offers/${encodeURIComponent(offerId)}/status`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ status })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setFeedbackBanner({ type: 'success', text: `${candName} offer marked ${status}.` });
      await loadData(true);
    } else {
      setFeedbackBanner({ type: 'error', text: data.message || 'Failed to update offer status.' });
    }
  };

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
        c.placement_status === statusFilter ||
        c.company_response === statusFilter ||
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

          {/* 5 Real Summary Cards: New, Sent, Selected, Offers, Joined */}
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

        {/* 5 Real Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'New', value: kpis.newProfilesCount, icon: Users, color: 'text-blue-600 dark:text-blue-400', onClick: () => { setActiveTab('review'); setCoordSubTab('new'); } },
            { label: 'Sent', value: kpis.sentToCompanyCount, icon: Send, color: 'text-indigo-600 dark:text-indigo-400', onClick: () => { setActiveTab('review'); setCoordSubTab('sent'); } },
            { label: 'Selected', value: kpis.selectedByCompanyCount, icon: UserCheck, color: 'text-emerald-600 dark:text-emerald-400', onClick: () => setActiveTab('offers') },
            { label: 'Offers', value: kpis.offersCount, icon: Briefcase, color: 'text-amber-700 dark:text-gold-400', onClick: () => setActiveTab('offers') },
            { label: 'Joined', value: kpis.joinedCount, icon: Award, color: 'text-emerald-700 dark:text-emerald-300', onClick: () => setActiveTab('offers') }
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
        ) : activeTab === 'review' ? (
          /* CANDIDATE COORDINATION PAGE: New Profiles | Sent to Company */
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Candidate Coordination</h3>
                <p className="text-slate-500 dark:text-slate-400">Review interviewer-forwarded profiles and send them to partner companies (single or bulk).</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setCoordSubTab('new'); setSelectedIds([]); }}
                  className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${coordSubTab === 'new' ? 'bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950' : 'bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-800'}`}
                >
                  New Profiles ({coordNewProfiles.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setCoordSubTab('sent'); setSelectedIds([]); }}
                  className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${coordSubTab === 'sent' ? 'bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950' : 'bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-800'}`}
                >
                  Sent to Company ({coordSentProfiles.length})
                </button>
              </div>
            </div>

            {coordSubTab === 'new' && selectedIds.length > 0 && (
              <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-indigo-800 dark:text-indigo-300">{selectedIds.length} candidate(s) selected</span>
                <button
                  type="button"
                  onClick={() => openSendToCompanyModal(selectedIds, `${selectedIds.length} Selected Candidates`)}
                  className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Send Selected to Company
                </button>
              </div>
            )}

            {loading ? (
              <div className="py-10 text-center text-slate-500 font-bold">Loading profiles...</div>
            ) : coordSubTab === 'new' ? (
              coordNewProfiles.length === 0 ? (
                <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-navy-950 border border-dashed border-slate-300 dark:border-navy-800 text-slate-500">
                  No new profiles awaiting coordination. Forwarded candidates from Interviewers appear here.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                        <th className="p-3 w-8">
                          <input
                            type="checkbox"
                            checked={selectedIds.length === coordNewProfiles.length && coordNewProfiles.length > 0}
                            onChange={(e) => setSelectedIds(e.target.checked ? coordNewProfiles.map((c) => c.candidateId) : [])}
                          />
                        </th>
                        <th className="p-3">Name</th>
                        <th className="p-3">Skills</th>
                        <th className="p-3">Experience</th>
                        <th className="p-3">Job</th>
                        <th className="p-3">Interviewer</th>
                        <th className="p-3">Verification Summary</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                      {coordNewProfiles.map((c) => {
                        const checked = selectedIds.includes(c.candidateId);
                        return (
                          <tr
                            key={c.candidateId}
                            onClick={() => setReadOnlyProfile(c)}
                            className="hover:bg-slate-50 dark:hover:bg-navy-950/60 transition cursor-pointer"
                          >
                            <td className="p-3" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedIds((prev) =>
                                    e.target.checked ? [...prev, c.candidateId] : prev.filter((id) => id !== c.candidateId)
                                  )
                                }
                              />
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                              <p className="text-[10px] text-slate-500">{c.email} • {c.phone}</p>
                            </td>
                            <td className="p-3 max-w-[200px] truncate text-slate-600 dark:text-slate-300">{c.skills || '—'}</td>
                            <td className="p-3 whitespace-nowrap">{c.totalExperience || '—'}</td>
                            <td className="p-3 whitespace-nowrap font-semibold text-slate-900 dark:text-white">{c.jobTitle}</td>
                            <td className="p-3 whitespace-nowrap">{c.assignedInterviewerName || 'Interviewer'}</td>
                            <td className="p-3 whitespace-nowrap text-[10px]">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                BGV: {c.background_status || c.verificationGate?.bgvStatus || 'Verified'} • Visa: {c.visa_status || c.verificationGate?.visaStatus || 'Verified'}
                              </span>
                            </td>
                            <td className="p-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => openSendToCompanyModal([c.candidateId], c.name)}
                                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" /> Send to Company
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : coordSentProfiles.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-navy-950 border border-dashed border-slate-300 dark:border-navy-800 text-slate-500">
                No candidates have been sent to companies yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                      <th className="p-3">Candidate</th>
                      <th className="p-3">Job</th>
                      <th className="p-3">Company</th>
                      <th className="p-3">Sent Date</th>
                      <th className="p-3">Message</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {coordSentProfiles.map((c) => (
                      <tr key={c.candidateId} onClick={() => setReadOnlyProfile(c)} className="hover:bg-slate-50 dark:hover:bg-navy-950/60 cursor-pointer">
                        <td className="p-3 font-bold text-slate-900 dark:text-white">{c.name}</td>
                        <td className="p-3">{c.jobTitle}</td>
                        <td className="p-3">
                          <p className="font-bold text-slate-900 dark:text-white">{c.sent_company_name || c.companyName}</p>
                          <p className="text-[10px] text-slate-500">{c.sent_company_email || '—'}</p>
                        </td>
                        <td className="p-3 font-mono">{c.sent_date || '—'}</td>
                        <td className="p-3 max-w-xs truncate text-slate-500">{c.sent_message || '—'}</td>
                        <td className="p-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[c.placement_status || 'Sent to Company'] || STATUS_BADGE_MAP['Sent to Company']}`}>
                            {c.placement_status || 'Sent to Company'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === 'submissions' ? (
          /* RESULTS & FOLLOW-UP PAGE */
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Results &amp; Follow-up</h3>
                <p className="text-slate-500 dark:text-slate-400">Record company responses (Selected / Rejected / On Hold) for sent candidates.</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `All Sent (${coordSentProfiles.length})` },
                  { id: 'awaiting', label: `Awaiting Response (${coordSentProfiles.filter((c) => !c.company_response).length})` },
                  { id: 'rejected_hold', label: `Rejected / On Hold (${coordSentProfiles.filter((c) => ['Rejected', 'On Hold'].includes(c.company_response)).length})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setResultsFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${resultsFilter === f.id ? 'bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950' : 'bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-800'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const list = coordSentProfiles.filter((c) => {
                if (resultsFilter === 'awaiting') return !c.company_response;
                if (resultsFilter === 'rejected_hold') return ['Rejected', 'On Hold'].includes(c.company_response);
                return true;
              });
              if (list.length === 0) {
                return (
                  <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-navy-950 border border-dashed border-slate-300 dark:border-navy-800 text-slate-500">
                    No candidates match this filter.
                  </div>
                );
              }
              return (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                        <th className="p-3">Candidate</th>
                        <th className="p-3">Company &amp; Job</th>
                        <th className="p-3">Sent Date</th>
                        <th className="p-3">Company Response</th>
                        <th className="p-3">Remarks</th>
                        <th className="p-3 text-right">Update Response</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                      {list.map((c) => (
                        <tr key={c.candidateId} className="hover:bg-slate-50 dark:hover:bg-navy-950/60">
                          <td className="p-3 font-bold text-slate-900 dark:text-white">{c.name}</td>
                          <td className="p-3">
                            <p className="font-bold">{c.sent_company_name || c.companyName}</p>
                            <p className="text-[11px] text-slate-500">{c.jobTitle}</p>
                          </td>
                          <td className="p-3 font-mono">{c.sent_date || '—'}</td>
                          <td className="p-3">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[c.company_response || 'Sent to Company'] || STATUS_BADGE_MAP['Sent to Company']}`}>
                              {c.company_response || 'Awaiting Response'}
                            </span>
                            {c.response_date && <p className="text-[10px] text-slate-500 mt-0.5">{c.response_date}</p>}
                          </td>
                          <td className="p-3 max-w-xs truncate text-slate-500">{c.company_remarks || '—'}</td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            <button type="button" onClick={() => openResponseModal(c, 'Selected')} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer">
                              Selected
                            </button>
                            <button type="button" onClick={() => openResponseModal(c, 'On Hold')} className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold text-[11px] cursor-pointer">
                              On Hold
                            </button>
                            <button type="button" onClick={() => openResponseModal(c, 'Rejected')} className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] cursor-pointer">
                              Rejected
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        ) : activeTab === 'offers' ? (
          /* PLACEMENT & OFFERS PAGE (ONLY Selected Candidates) */
          <div className="space-y-6">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Placement &amp; Offers — Selected Candidates ({offerEligibleCandidates.length})</h3>
                <p className="text-slate-500 dark:text-slate-400">Release offers for Selected candidates and track Accepted, Declined, and Joined status.</p>
              </div>
              {offerEligibleCandidates.length === 0 ? (
                <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-navy-950 border border-dashed border-slate-300 dark:border-navy-800 text-slate-500">
                  No Selected candidates yet. Mark a candidate as <strong>Selected</strong> in <strong>Results &amp; Follow-up</strong> to release an offer.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                        <th className="p-3">Candidate</th>
                        <th className="p-3">Company &amp; Position</th>
                        <th className="p-3">Salary &amp; Joining Date</th>
                        <th className="p-3">Offer Letter</th>
                        <th className="p-3">Offer Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                      {offerEligibleCandidates.map((c) => {
                        const lo = getLatestOffer(c);
                        const statusText = lo?.offerStatus || c.placement_status || 'Selected';
                        return (
                          <tr key={c.candidateId} className="hover:bg-slate-50 dark:hover:bg-navy-950/60">
                            <td className="p-3">
                              <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                              <p className="text-[10px] text-slate-500">{c.email} • {c.phone}</p>
                            </td>
                            <td className="p-3">
                              <p className="font-bold">{lo?.companyName || c.sent_company_name || c.companyName}</p>
                              <p className="text-[11px] text-slate-500">{lo?.offeredJobRole || c.jobTitle}</p>
                            </td>
                            <td className="p-3">
                              <p className="font-bold">{lo?.salary ? `${lo.currency || 'AED'} ${lo.salary}` : '—'}</p>
                              <p className="text-[10px] text-slate-500">Joining: {lo?.joiningDate || '—'}</p>
                            </td>
                            <td className="p-3">
                              {lo?.offer_letter_url ? (
                                <a href={lo.offer_letter_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-bold inline-flex items-center gap-1">
                                  {lo.offer_letter_name || 'Offer Letter'} <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-slate-400">Not Uploaded</span>
                              )}
                            </td>
                            <td className="p-3">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[statusText] || STATUS_BADGE_MAP.Selected}`}>
                                {statusText}
                              </span>
                              {lo?.accepted_at && <p className="text-[10px] text-slate-400 mt-0.5">Accepted: {String(lo.accepted_at).slice(0, 10)}</p>}
                              {lo?.declined_at && <p className="text-[10px] text-rose-500 mt-0.5">Declined: {String(lo.declined_at).slice(0, 10)}</p>}
                              {lo?.joiningConfirmedAt && <p className="text-[10px] text-emerald-600 mt-0.5">Joined: {String(lo.joiningConfirmedAt).slice(0, 10)}</p>}
                            </td>
                            <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                              {!lo ? (
                                <button
                                  type="button"
                                  onClick={() => openReleaseOfferModal(c)}
                                  className="px-3 py-1.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold text-[11px] cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Award className="w-3.5 h-3.5" /> Offer
                                </button>
                              ) : (
                                <>
                                  <button type="button" onClick={() => handleQuickOfferStatusUpdate(lo.id, c.name, 'Accepted')} className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-[11px] cursor-pointer">
                                    Accepted
                                  </button>
                                  <button type="button" onClick={() => handleQuickOfferStatusUpdate(lo.id, c.name, 'Declined')} className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] cursor-pointer">
                                    Declined
                                  </button>
                                  <button type="button" onClick={() => handleQuickOfferStatusUpdate(lo.id, c.name, 'Joined')} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer">
                                    Joined
                                  </button>
                                </>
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
                <option value="all">All Placement &amp; Interview Statuses</option>
                {['New', 'Sent to Company', 'Selected', 'Rejected', 'On Hold', 'Offer Released', 'Accepted', 'Declined', 'Joined'].map((s) => (
                  <option key={`st-${s}`} value={s}>Status: {s}</option>
                ))}
                {INTERVIEW_STATUS_OPTIONS.map((s) => (
                  <option key={`int-${s}`} value={s}>Interview: {s}</option>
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

      {/* READ-ONLY FULL PROFILE MODAL (Candidate Coordination) */}
      {readOnlyProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">{readOnlyProfile.name}</h3>
                <p className="text-slate-500">{readOnlyProfile.jobTitle} • {readOnlyProfile.email} • {readOnlyProfile.phone}</p>
              </div>
              <button type="button" onClick={() => setReadOnlyProfile(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-1.5">
                <h4 className="font-extrabold uppercase text-[10px] text-gold-700 dark:text-gold-400">Profile &amp; Skills</h4>
                <p><strong>Experience:</strong> {readOnlyProfile.totalExperience || '—'}</p>
                <p><strong>Skills:</strong> {readOnlyProfile.skills || '—'}</p>
                <p><strong>Education:</strong> {readOnlyProfile.education || '—'}</p>
                <p><strong>Interviewer:</strong> {readOnlyProfile.assignedInterviewerName || '—'}</p>
                <p><strong>Interviewer Notes:</strong> {readOnlyProfile.interview_notes || readOnlyProfile.notes || '—'}</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                <h4 className="font-extrabold uppercase text-[10px] text-emerald-700 dark:text-emerald-400">Resume &amp; Verification Documents</h4>
                <p><strong>BGV:</strong> {readOnlyProfile.background_status || readOnlyProfile.verificationGate?.bgvStatus || 'Pending'}</p>
                <p><strong>Visa:</strong> {readOnlyProfile.visa_status || readOnlyProfile.verificationGate?.visaStatus || 'Pending'}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {readOnlyProfile.resumeUrl ? (
                    <a href={readOnlyProfile.resumeUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold inline-flex items-center gap-1">
                      Open Resume <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-400">No resume uploaded</span>
                  )}
                  {readOnlyProfile.background_doc_url && (
                    <a href={readOnlyProfile.background_doc_url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold inline-flex items-center gap-1">
                      BGV Doc <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {readOnlyProfile.visa_doc_url && (
                    <a href={readOnlyProfile.visa_doc_url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold inline-flex items-center gap-1">
                      Visa Doc <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
              <h4 className="font-extrabold uppercase text-[10px] text-slate-500">Stage History</h4>
              {[...(readOnlyProfile.placementStageHistory || []), ...(readOnlyProfile.stageHistory || [])].length === 0 ? (
                <p className="text-slate-500">No stage history recorded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {[...(readOnlyProfile.placementStageHistory || []), ...(readOnlyProfile.stageHistory || [])]
                    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
                    .map((h) => (
                      <div key={h.id} className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 flex justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{h.stage}: {h.status}</p>
                          {(h.remarks || h.notes) && <p className="text-[11px] text-slate-500">{h.remarks || h.notes}</p>}
                          <p className="text-[10px] text-slate-400">By {h.actorName} ({h.actorRole})</p>
                        </div>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">{new Date(h.createdAt).toLocaleString()}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReadOnlyProfile(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Close</button>
              {!readOnlyProfile.sent_date && (
                <button
                  type="button"
                  onClick={() => {
                    const target = readOnlyProfile;
                    setReadOnlyProfile(null);
                    openSendToCompanyModal([target.candidateId], target.name);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Send to Company
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SEND TO COMPANY MODAL (Single or Bulk) */}
      {sendCompanyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Send to Company</h3>
                <p className="text-slate-500">{sendCompanyModal.label}</p>
              </div>
              <button type="button" onClick={() => setSendCompanyModal(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSendToCompanySubmit} className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSendCompanyForm({ ...sendCompanyForm, mode: 'existing' })}
                  className={`flex-1 py-2 rounded-xl font-bold cursor-pointer border ${sendCompanyForm.mode === 'existing' ? 'bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950 border-transparent' : 'bg-slate-50 dark:bg-navy-950 border-slate-300 dark:border-navy-700'}`}
                >
                  Select Company
                </button>
                <button
                  type="button"
                  onClick={() => setSendCompanyForm({ ...sendCompanyForm, mode: 'new', companyId: '', companyName: '', companyEmail: '' })}
                  className={`flex-1 py-2 rounded-xl font-bold cursor-pointer border inline-flex items-center justify-center gap-1 ${sendCompanyForm.mode === 'new' ? 'bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950 border-transparent' : 'bg-slate-50 dark:bg-navy-950 border-slate-300 dark:border-navy-700'}`}
                >
                  <Plus className="w-3.5 h-3.5" /> Add New Company
                </button>
              </div>

              {sendCompanyForm.mode === 'existing' ? (
                <div>
                  <label className="block font-bold mb-1">Choose Company *</label>
                  <select
                    required
                    value={sendCompanyForm.companyId}
                    onChange={(e) => {
                      const found = companiesList.find((c) => c.id === e.target.value);
                      setSendCompanyForm({
                        ...sendCompanyForm,
                        companyId: e.target.value,
                        companyName: found?.name || '',
                        companyEmail: found?.email || ''
                      });
                    }}
                    className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                  >
                    <option value="">Select company...</option>
                    {companiesList.map((comp) => (
                      <option key={comp.id} value={comp.id}>
                        {comp.name}{comp.email ? ` (${comp.email})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold mb-1">Company Name *</label>
                    <input
                      required
                      value={sendCompanyForm.companyName}
                      onChange={(e) => setSendCompanyForm({ ...sendCompanyForm, companyName: e.target.value })}
                      placeholder="e.g. ADNOC Offshore"
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Company Email</label>
                    <input
                      type="email"
                      value={sendCompanyForm.companyEmail}
                      onChange={(e) => setSendCompanyForm({ ...sendCompanyForm, companyEmail: e.target.value })}
                      placeholder="hr@company.com"
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold mb-1">Optional Message</label>
                <textarea
                  rows={2}
                  value={sendCompanyForm.message}
                  onChange={(e) => setSendCompanyForm({ ...sendCompanyForm, message: e.target.value })}
                  placeholder="Optional cover message for the company..."
                  className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                />
              </div>

              {actionError && <p className="text-rose-600 font-bold">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSendCompanyModal(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={submittingAction} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold cursor-pointer disabled:opacity-50">
                  {submittingAction ? 'Sending...' : 'Send to Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COMPANY RESPONSE MODAL (Results & Follow-up) */}
      {responseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Record Company Response</h3>
                <p className="text-slate-500">{responseModal.candidate.name} • {responseModal.candidate.sent_company_name || responseModal.candidate.companyName}</p>
              </div>
              <button type="button" onClick={() => setResponseModal(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveCompanyResponse} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Response *</label>
                <select
                  value={responseForm.company_response}
                  onChange={(e) => setResponseForm({ ...responseForm, company_response: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                >
                  <option value="Selected">Selected</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Response Date *</label>
                <input
                  required
                  type="date"
                  value={responseForm.response_date}
                  onChange={(e) => setResponseForm({ ...responseForm, response_date: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={responseForm.remarks}
                  onChange={(e) => setResponseForm({ ...responseForm, remarks: e.target.value })}
                  placeholder="Company feedback or follow-up remarks..."
                  className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                />
              </div>
              {actionError && <p className="text-rose-600 font-bold">{actionError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setResponseModal(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={submittingAction} className="px-5 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer disabled:opacity-50">
                  {submittingAction ? 'Saving...' : 'Save Response'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RELEASE OFFER MODAL (Placement & Offers) */}
      {releaseOfferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Release Offer — {releaseOfferModal.name}</h3>
                <p className="text-slate-500">{releaseOfferModal.email} • {releaseOfferModal.phone}</p>
              </div>
              <button type="button" onClick={() => setReleaseOfferModal(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleReleaseOfferSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Company *</label>
                <input required value={releaseOfferForm.company} onChange={(e) => setReleaseOfferForm({ ...releaseOfferForm, company: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Position *</label>
                <input required value={releaseOfferForm.position} onChange={(e) => setReleaseOfferForm({ ...releaseOfferForm, position: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Salary *</label>
                <div className="flex gap-1.5">
                  <select value={releaseOfferForm.currency} onChange={(e) => setReleaseOfferForm({ ...releaseOfferForm, currency: e.target.value })} className="bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl px-2 font-bold">
                    <option value="AED">AED</option>
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="SAR">SAR</option>
                  </select>
                  <input required value={releaseOfferForm.salary} onChange={(e) => setReleaseOfferForm({ ...releaseOfferForm, salary: e.target.value })} placeholder="e.g. 8500 / month" className="flex-1 bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Joining Date *</label>
                <input required type="date" value={releaseOfferForm.joiningDate} onChange={(e) => setReleaseOfferForm({ ...releaseOfferForm, joiningDate: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Offer Letter Upload</label>
                <label className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 cursor-pointer inline-flex items-center gap-2">
                  <Upload className="w-4 h-4" />
                  <span>{offerLetterFile ? offerLetterFile.name : 'Choose offer letter file (PDF/DOC)...'}</span>
                  <input type="file" className="hidden" onChange={(e) => setOfferLetterFile(e.target.files?.[0] || null)} />
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Remarks</label>
                <textarea rows={2} value={releaseOfferForm.remarks} onChange={(e) => setReleaseOfferForm({ ...releaseOfferForm, remarks: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              {actionError && <p className="sm:col-span-2 text-rose-600 font-bold">{actionError}</p>}
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReleaseOfferModal(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={submittingAction} className="px-5 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer disabled:opacity-50">
                  {submittingAction ? 'Releasing...' : 'Release Offer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ScrollReveal>
  );
};
