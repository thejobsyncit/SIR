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
  ArrowRight,
  Upload,
  Lock,
  Phone,
  Video,
  Trash2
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
  'Candidate Absent': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30',
  Assigned: 'bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-navy-700',
  'Application Confirmed': 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-500/30',
  'Background Pending': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30',
  'Background Verified': 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
  'Background Failed': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30',
  'Visa Pending': 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30',
  'Visa Cleared': 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
  'Visa Failed': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30',
  'Interview Scheduled': 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-500/30',
  'Interview Passed': 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
  'Interview Failed': 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30',
  Forwarded: 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-500/30',
  Verified: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
  Failed: 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30',
  'Not Required': 'bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-navy-700',
  Pass: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
  Fail: 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30'
};

const getLatestRound = (cand) => {
  const rounds = cand?.interviewRounds || [];
  if (rounds.length === 0) return null;
  return rounds[rounds.length - 1];
};

const isAssignedToPlacement = (cand) =>
  Boolean(
    cand?.interviewer_status === 'Forwarded' ||
    String(cand?.forwarded_to || '').trim() ||
    String(cand?.assignedCoordinatorId || '').trim() ||
    String(cand?.assignedCoordinatorName || '').trim()
  );

const isCandidateRejected = (cand) =>
  Boolean(
    !isAssignedToPlacement(cand) &&
    (cand?.interviewer_status === 'Rejected' ||
      cand?.pipelineStage === 'Rejected' ||
      Boolean(cand?.rejected_at) ||
      cand?.interview_result === 'Fail')
  );

const getWorkflowBucket = (cand) => {
  if (!cand) return 'Not Started';
  if (isAssignedToPlacement(cand)) return 'Forwarded';
  if (isCandidateRejected(cand)) return 'Rejected';
  const hasStarted = Boolean(
    cand.application_confirmed ||
    (cand.background_status && cand.background_status !== 'Pending') ||
    (cand.visa_status && cand.visa_status !== 'Pending') ||
    cand.interview_date ||
    (cand.interview_result && cand.interview_result !== 'Pending')
  );
  return hasStarted ? 'In Progress' : 'Not Started';
};

const getCurrentStepNumber = (cand) => {
  if (!cand?.application_confirmed) return 1;
  if (cand?.background_status !== 'Verified') return 2;
  if (!['Verified', 'Not Required'].includes(cand?.visa_status)) return 3;
  return 4;
};

const STEP_LABELS = {
  1: 'Job Application',
  2: 'Background Verification',
  3: 'Visa Verification',
  4: 'Short Interview'
};

const getStepProgressInfo = (cand) => {
  const s1 = Boolean(cand?.application_confirmed);
  const s2 = cand?.background_status === 'Verified';
  const s3 = ['Verified', 'Not Required'].includes(cand?.visa_status);
  const s4 = cand?.interview_result === 'Pass';
  const doneCount = [s1, s2, s3, s4].filter(Boolean).length;
  const currentStep = getCurrentStepNumber(cand);
  return {
    doneCount,
    total: 4,
    currentStep,
    currentStepLabel: STEP_LABELS[currentStep]
  };
};

const getQualificationCheck = (cand) => {
  const missing = [];
  if (!cand?.resumeUrl) missing.push('Resume not uploaded');
  if (!cand?.application_confirmed) missing.push('Job Application not confirmed');
  if (cand?.background_status !== 'Verified') missing.push(`Background Verification is ${cand?.background_status || 'Pending'}`);
  if (!['Verified', 'Not Required'].includes(cand?.visa_status)) missing.push(`Visa Verification is ${cand?.visa_status || 'Pending'}`);
  if (cand?.interview_result !== 'Pass') missing.push(`Short Interview result is ${cand?.interview_result || 'Pending'} (change Result to Pass and save)`);
  return { qualified: missing.length === 0, missing };
};

const isCandidatePendingEval = (cand) => getWorkflowBucket(cand) === 'In Progress';
const isCandidateCompletedEval = (cand) => ['Forwarded', 'Rejected'].includes(getWorkflowBucket(cand));
const allInterviewerStepsPassed = (cand) => getQualificationCheck(cand).qualified;

const getLiveReadinessInfo = (cand) => {
  const vg = cand?.verificationGate || {};
  const hasResume = Boolean(cand?.resumeUrl);
  const hasAnyUploadedDoc = Boolean(
    hasResume ||
    cand?.background_doc_url ||
    cand?.visa_doc_url ||
    (cand?.verifiedDocuments || []).length > 0
  );
  const bgStatus = cand?.background_status || vg.bgvStatus || 'Pending';
  const visaStatus = cand?.visa_status || vg.visaStatus || 'Pending';
  const allCleared = Boolean(
    vg.clearedForPlacement ||
    (bgStatus === 'Verified' && ['Verified', 'Not Required'].includes(visaStatus))
  );
  const docLabel = allCleared
    ? 'All Verified'
    : bgStatus === 'Failed' || visaStatus === 'Failed'
      ? 'Verification Failed'
      : hasAnyUploadedDoc
        ? (vg.docStatus && vg.docStatus !== 'Pending Documents' ? vg.docStatus : 'Docs Uploaded')
        : (vg.docStatus || cand?.docVerificationStatus || 'Pending');

  return {
    hasResume,
    resumeLabel: hasResume ? 'Resume Uploaded' : hasAnyUploadedDoc ? 'Docs Attached (No CV)' : 'Resume Missing',
    bgStatus,
    visaStatus,
    allCleared,
    docLabel
  };
};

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
    setWorkflowCandidate(null);
  }, [initialTab]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [historyFilter, setHistoryFilter] = useState('sent'); // 'sent' | 'rejected'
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

  // Candidate Detail Linear Stepper & Full-Page Workflow State
  const [detailCandidate, setDetailCandidate] = useState(null);
  const [workflowCandidate, setWorkflowCandidate] = useState(null);
  const [workflowStep, setWorkflowStep] = useState(1);
  const [showCompleteDecision, setShowCompleteDecision] = useState(false);
  const [sendModalCandidate, setSendModalCandidate] = useState(null);
  const [sendRemark, setSendRemark] = useState('');
  const [deleteConfirmCandidate, setDeleteConfirmCandidate] = useState(null);
  const [deletingCandidate, setDeletingCandidate] = useState(false);
  const [stepperError, setStepperError] = useState('');
  const [savingStep, setSavingStep] = useState('');
  const [dossierData, setDossierData] = useState(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [requestingDocs, setRequestingDocs] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [bgDocFile, setBgDocFile] = useState(null);
  const [visaDocFile, setVisaDocFile] = useState(null);
  const [forwardCoordinatorId, setForwardCoordinatorId] = useState('');
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [stepperForm, setStepperForm] = useState({
    background_status: 'Pending',
    background_notes: '',
    visa_status: 'Pending',
    visa_type: '',
    visa_expiry_date: '',
    visa_notes: '',
    interview_mode: 'Google Meet',
    interview_link: '',
    interview_date: new Date().toISOString().slice(0, 10),
    interview_time: '11:00',
    interview_notes: '',
    interview_result: 'Pending',
    interview_score: 4
  });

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
    return (
      employees || []).filter((e) => e.role === 'Interviewer');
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
        fetch(`/api/interview-placement/activity?${params.toString()}`, { cache: 'no-store', headers }),
        fetch('/api/interview-placement/coordinators', { cache: 'no-store', headers })
      ]);
      const candData = await candRes.json().catch(() => ({}));
      const actData = await actRes.json().catch(() => ({}));
      const coordData = await coordRes.json().catch(() => ({}));
      if (candRes.ok && candData.success) {
        const nextCands = candData.candidates || [];
        setCandidates(nextCands);
        setDetailCandidate((prev) => (prev ? nextCands.find((x) => x.candidateId === prev.candidateId) || prev : null));
        setWorkflowCandidate((prev) => (prev ? nextCands.find((x) => x.candidateId === prev.candidateId) || prev : null));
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

  const readFileAsBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const hydrateStepperForm = useCallback((cand) => {
    setStepperError('');
    setResumeFile(null);
    setBgDocFile(null);
    setVisaDocFile(null);
    setShowRejectBox(false);
    setShowCompleteDecision(false);
    setRejectReasonInput(cand?.rejectionReason || '');
    setForwardCoordinatorId(
      cand?.forwarded_to ||
      cand?.assignedCoordinatorId ||
      (coordinatorsList[0]?.employeeId || coordinatorsList[0]?.id || '')
    );
    setStepperForm({
      background_status: cand?.background_status || 'Pending',
      background_notes: cand?.background_notes || '',
      visa_status: cand?.visa_status || 'Pending',
      visa_type: cand?.visa_type || '',
      visa_expiry_date: cand?.visa_expiry_date || '',
      visa_notes: cand?.visa_notes || '',
      interview_mode: ['Google Meet', 'Normal Call'].includes(cand?.interview_mode) ? cand.interview_mode : 'Google Meet',
      interview_link: cand?.interview_link || '',
      interview_date: cand?.interview_date || new Date().toISOString().slice(0, 10),
      interview_time: cand?.interview_time || '11:00',
      interview_notes: cand?.interview_notes || '',
      interview_result: ['Pass', 'Fail', 'Pending'].includes(cand?.interview_result) ? cand.interview_result : 'Pending',
      interview_score: cand?.interview_score ?? cand?.latestInterviewScore ?? 4
    });
  }, [coordinatorsList]);

  const openCandidateWorkflow = useCallback((cand, stepOverride = null) => {
    hydrateStepperForm(cand);
    setWorkflowCandidate(cand);
    setWorkflowStep(stepOverride ?? getCurrentStepNumber(cand));
  }, [hydrateStepperForm]);

  const openCandidateDetail = useCallback((cand) => {
    openCandidateWorkflow(cand);
  }, [openCandidateWorkflow]);

  const openSendModal = useCallback((cand) => {
    setStepperError('');
    setSendModalCandidate(cand);
    setSendRemark('');
    setForwardCoordinatorId(
      cand?.forwarded_to ||
      cand?.assignedCoordinatorId ||
      (coordinatorsList[0]?.employeeId || coordinatorsList[0]?.id || '')
    );
  }, [coordinatorsList]);

  const runInterviewerStepApi = useCallback(async (stepKey, url, payload, successText) => {
    setStepperError('');
    setFeedbackBanner(null);
    setSavingStep(stepKey);
    try {
      const headers = await buildHeaders();
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload || {})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        const errMsg = data?.message || data?.error || `Failed to save step (HTTP ${res.status}).`;
        console.error('[Interviewer Step Save Failed]', stepKey, res.status, data);
        setFeedbackBanner(null);
        setStepperError(errMsg);
        return false;
      }
      setStepperError('');
      setFeedbackBanner({ type: 'success', text: successText });
      await loadData(true);
      try {
        localStorage.setItem('sir_interview_queue_updated_at', String(Date.now()));
        window.dispatchEvent(new Event('sir-interview-queue-updated'));
      } catch (_) {}
      return true;
    } catch (err) {
      console.error('[Interviewer Step Network Error]', stepKey, err);
      setFeedbackBanner(null);
      setStepperError(err?.message || 'Network error while saving step.');
      return false;
    } finally {
      setSavingStep('');
    }
  }, [buildHeaders, loadData]);

  const handleConfirmApplication = async () => {
    const target = workflowCandidate || detailCandidate;
    if (!target) return;
    let docPayload = {};
    if (resumeFile) {
      const fileData = await readFileAsBase64(resumeFile);
      docPayload = { docName: resumeFile.name, fileData, mimeType: resumeFile.type, fileSize: resumeFile.size };
    }
    const ok = await runInterviewerStepApi(
      'confirm',
      `/api/interview-placement/interviewer/candidates/${encodeURIComponent(target.candidateId)}/confirm-application`,
      { notes: 'Confirmed by candidate', ...docPayload },
      `${target.name}: Job application confirmed.`
    );
    if (ok) {
      setResumeFile(null);
      setWorkflowStep(2);
    }
  };

  const loadDossier = useCallback(async (candId) => {
    if (!candId) return;
    setDossierLoading(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/interviewer/candidates/${encodeURIComponent(candId)}/dossier`, {
        cache: 'no-store',
        headers
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setDossierData(data.dossier || null);
      } else {
        console.error('[Interviewer Dossier Load Failed]', res.status, data);
      }
    } catch (err) {
      console.error('[Interviewer Dossier Error]', err);
    } finally {
      setDossierLoading(false);
    }
  }, [buildHeaders]);

  useEffect(() => {
    if (workflowCandidate?.candidateId) {
      loadDossier(workflowCandidate.candidateId);
    } else {
      setDossierData(null);
    }
  }, [workflowCandidate?.candidateId, loadDossier]);

  const handleRequestMissingDocs = async (missingItems = []) => {
    const target = workflowCandidate || detailCandidate;
    if (!target) return;
    setRequestingDocs(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/interviewer/candidates/${encodeURIComponent(target.candidateId)}/request-documents`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          documents: missingItems,
          missingItems,
          note: stepperForm.background_notes || ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setStepperError(data?.message || 'Failed to send document request.');
        return;
      }
      setFeedbackBanner({ type: 'success', text: data.message || `Document request sent to ${target.name}.` });
      loadDossier(target.candidateId);
    } catch (err) {
      console.error('[Request Docs Error]', err);
      setStepperError('Network error while requesting documents.');
    } finally {
      setRequestingDocs(false);
    }
  };

  const handleSaveBackgroundVerification = async (e) => {
    e.preventDefault();
    const target = workflowCandidate || detailCandidate;
    if (!target) return;
    if (['Rejected', 'Failed', 'Need More Info'].includes(stepperForm.background_status) && !String(stepperForm.background_notes || '').trim()) {
      setStepperError(`Please enter notes explaining why Background Verification is marked "${stepperForm.background_status}".`);
      return;
    }
    let docPayload = {};
    if (bgDocFile) {
      const fileData = await readFileAsBase64(bgDocFile);
      docPayload = { docName: bgDocFile.name, fileData, mimeType: bgDocFile.type, fileSize: bgDocFile.size };
    }
    const ok = await runInterviewerStepApi(
      'background',
      `/api/interview-placement/interviewer/candidates/${encodeURIComponent(target.candidateId)}/background-verification`,
      {
        background_status: stepperForm.background_status,
        background_notes: stepperForm.background_notes,
        ...docPayload
      },
      `${target.name}: Background Verification saved (${stepperForm.background_status}).`
    );
    if (ok) {
      setBgDocFile(null);
      loadDossier(target.candidateId);
      if (stepperForm.background_status === 'Verified') setWorkflowStep(3);
    }
  };

  const handleSaveVisaVerification = async (e) => {
    e.preventDefault();
    const target = workflowCandidate || detailCandidate;
    if (!target) return;
    if (['Rejected', 'Failed'].includes(stepperForm.visa_status) && !String(stepperForm.visa_notes || '').trim()) {
      setStepperError('Please enter notes explaining why Visa Verification is marked Rejected.');
      return;
    }
    let docPayload = {};
    if (visaDocFile) {
      const fileData = await readFileAsBase64(visaDocFile);
      docPayload = { docName: visaDocFile.name, fileData, mimeType: visaDocFile.type, fileSize: visaDocFile.size };
    }
    const ok = await runInterviewerStepApi(
      'visa',
      `/api/interview-placement/interviewer/candidates/${encodeURIComponent(target.candidateId)}/visa-verification`,
      {
        visa_status: stepperForm.visa_status,
        visa_type: stepperForm.visa_type,
        visa_expiry_date: stepperForm.visa_expiry_date,
        visa_notes: stepperForm.visa_notes,
        ...docPayload
      },
      `${target.name}: Visa Verification saved (${stepperForm.visa_status}).`
    );
    if (ok) {
      setVisaDocFile(null);
      loadDossier(target.candidateId);
      if (['Verified', 'Not Required'].includes(stepperForm.visa_status)) setWorkflowStep(4);
    }
  };

  const handleSaveShortInterview = async (e) => {
    e.preventDefault();
    const target = workflowCandidate || detailCandidate;
    if (!target) return;
    if (stepperForm.interview_mode === 'Google Meet' && !String(stepperForm.interview_link || '').trim()) {
      setStepperError('Meeting link is required when Google Meet is selected.');
      return;
    }
    if (!stepperForm.interview_date || !stepperForm.interview_time) {
      setStepperError('Date and time are required for Short Interview.');
      return;
    }
    const ok = await runInterviewerStepApi(
      'interview',
      `/api/interview-placement/interviewer/candidates/${encodeURIComponent(target.candidateId)}/short-interview`,
      {
        interview_mode: stepperForm.interview_mode,
        interview_link: stepperForm.interview_mode === 'Google Meet' ? stepperForm.interview_link : '',
        interview_date: stepperForm.interview_date,
        interview_time: stepperForm.interview_time,
        interview_notes: stepperForm.interview_notes,
        interview_result: stepperForm.interview_result,
        interview_score: stepperForm.interview_score
      },
      `${target.name}: Short Interview saved (${stepperForm.interview_result || 'Scheduled'}).`
    );
    if (ok && (stepperForm.interview_result === 'Pass' || stepperForm.interview_result === 'Fail')) {
      setShowCompleteDecision(true);
    }
  };

  const handleForwardToCoordinator = async () => {
    const target = sendModalCandidate || workflowCandidate || detailCandidate;
    if (!target) return;
    if (!forwardCoordinatorId) {
      setStepperError('Please select a Placement Coordinator.');
      return;
    }
    const ok = await runInterviewerStepApi(
      'forward',
      `/api/interview-placement/interviewer/candidates/${encodeURIComponent(target.candidateId)}/forward`,
      { coordinatorId: forwardCoordinatorId, remarks: sendRemark, notes: stepperForm.interview_notes },
      `${target.name} forwarded to Placement Coordinator.`
    );
    if (ok) {
      setSendModalCandidate(null);
      setSendRemark('');
      setWorkflowCandidate(null);
      setDetailCandidate(null);
    }
  };

  const handleRejectCandidate = async () => {
    const target = workflowCandidate || detailCandidate;
    if (!target) return;
    if (!String(rejectReasonInput || '').trim()) {
      setStepperError('Please enter a mandatory rejection reason.');
      return;
    }
    const ok = await runInterviewerStepApi(
      'reject',
      `/api/interview-placement/interviewer/candidates/${encodeURIComponent(target.candidateId)}/reject`,
      { reason: rejectReasonInput.trim() },
      `${target.name} marked as Rejected.`
    );
    if (ok) {
      setWorkflowCandidate(null);
      setDetailCandidate(null);
    }
  };

  const handleDeleteFromInterviewerQueue = (cand) => {
    if (!cand?.candidateId) return;
    setDeleteConfirmCandidate(cand);
  };

  const handleConfirmDelete = async () => {
    const cand = deleteConfirmCandidate;
    if (!cand?.candidateId) return;
    setDeletingCandidate(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/interview-placement/interviewer/candidates/${encodeURIComponent(cand.candidateId)}`, {
        method: 'DELETE',
        headers
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setFeedbackBanner({ type: 'error', text: data.message || 'Failed to delete candidate from queue.' });
        return;
      }
      if (workflowCandidate?.candidateId === cand.candidateId) setWorkflowCandidate(null);
      if (detailCandidate?.candidateId === cand.candidateId) setDetailCandidate(null);
      if (profileCandidate?.candidateId === cand.candidateId) setProfileCandidate(null);
      setDeleteConfirmCandidate(null);
      setFeedbackBanner({ type: 'success', text: `${cand.name} removed and returned to HR Lead Assign queue.` });
      await loadData(true);
      try {
        localStorage.setItem('sir_interview_queue_updated_at', String(Date.now()));
        window.dispatchEvent(new Event('sir-interview-queue-updated'));
      } catch (_) {}
    } catch (_) {
      setFeedbackBanner({ type: 'error', text: 'Network error while deleting candidate from queue.' });
    } finally {
      setDeletingCandidate(false);
    }
  };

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
    return (
      ) => {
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
      if (isAssignedToPlacement(c) || isCandidateRejected(c)) continue;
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
      if (c.interview_date && !dedupMap.has(`${c.candidateId}::1`) && !dedupMap.has(`${c.candidateId}::Short Interview`)) {
        dedupMap.set(`${c.candidateId}::Short Interview`, {
          id: `SHORT-${c.candidateId}`,
          candidateId: c.candidateId,
          roundName: 'Short Interview',
          jobTitle: c.jobTitle,
          companyName: c.companyName,
          interviewDate: c.interview_date,
          interviewTime: c.interview_time || '',
          interviewMode: c.interview_mode || 'Google Meet',
          meetingLink: c.interview_link || '',
          status: c.interview_result === 'Pass' || c.interview_result === 'Fail' ? 'Completed' : 'Scheduled',
          finalRecommendation: c.interview_result === 'Pass' ? 'Selected' : c.interview_result === 'Fail' ? 'Rejected' : '',
          candidateName: c.name,
          candidateEmail: c.email,
          candidatePhone: c.phone,
          candidateObj: c
        });
      }
    }
    return Array.from(dedupMap.values()).sort((a, b) => `${a.interviewDate} ${a.interviewTime}`.localeCompare(`${b.interviewDate} ${b.interviewTime}`));
  }, [candidates]);

  // Real DB KPIs strictly derived from the 4-bucket flow:
  // Total Assigned = Not Started + In Progress + Forwarded + Rejected
  const kpis = useMemo(() => {
    const notStartedCount = candidates.filter((c) => getWorkflowBucket(c) === 'Not Started').length;
    const inProgressCount = candidates.filter((c) => getWorkflowBucket(c) === 'In Progress').length;
    const forwardedCount = candidates.filter((c) => getWorkflowBucket(c) === 'Forwarded').length;
    const rejectedCountVal = candidates.filter((c) => getWorkflowBucket(c) === 'Rejected').length;
    const readyToSendCount = candidates.filter(
      (c) => getWorkflowBucket(c) === 'In Progress' && getQualificationCheck(c).qualified
    ).length;

    const totalAssignedInterviews = notStartedCount + inProgressCount + forwardedCount + rejectedCountVal;
    const interviewsToday = allScheduledRounds.filter((r) => r.interviewDate === todayISO).length;
    const upcomingInterviews = allScheduledRounds.filter(
      (r) =>
        r.interviewDate &&
        r.interviewDate > todayISO &&
        r.status !== 'Completed' &&
        !r.finalRecommendation
    ).length;
    const completedInterviews = forwardedCount + rejectedCountVal;

    return {
      totalAssignedInterviews,
      notStartedCount,
      interviewsToday,
      upcomingInterviews,
      completedInterviews,
      pendingEvaluations: inProgressCount,
      readyToSendCount,
      forwardedCount,
      rejectedCandidates: rejectedCountVal
    };
  }, [candidates, allScheduledRounds, todayISO]);

  const activeScheduledRounds = useMemo(
    () => allScheduledRounds.filter((r) => !r.finalRecommendation && r.status !== 'Completed'),
    [allScheduledRounds]
  );

  const notStartedQueueCount = kpis.notStartedCount;
  const allCompletedCount = kpis.completedInterviews;
  const sentToPlacementCount = kpis.forwardedCount;
  const rejectedCount = kpis.rejectedCandidates;

  const completedHistoryCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return candidates.filter((c) => {
      const bucket = getWorkflowBucket(c);
      if (bucket !== 'Forwarded' && bucket !== 'Rejected') return false;
      if (historyFilter === 'sent' && bucket !== 'Forwarded') return false;
      if (historyFilter === 'rejected' && bucket !== 'Rejected') return false;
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
      const bucket = getWorkflowBucket(c);

      if (activeTab === 'queue') {
        if (bucket !== 'Not Started') return false;
      } else if (activeTab === 'evaluations') {
        if (bucket !== 'In Progress') return false;
      } else if (activeTab === 'history') {
        if (bucket !== 'Forwarded' && bucket !== 'Rejected') return false;
      }
      const matchesSearch = !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.candidateId || '').toLowerCase().includes(q) ||
        (c.jobTitle || '').toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q);

      const matchesScope = scopeFilter === 'all' || c.domesticOrInternational === scopeFilter;
      return matchesSearch && matchesScope;
    });
  }, [candidates, activeTab, searchQuery, scopeFilter]);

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

  const sendToPlacementModalNode = sendModalCandidate ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
      <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
        <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
          <div>
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-purple-600" />
              <span>Send to Placement Coordinator</span>
            </h3>
            <p className="text-slate-500 text-xs">{sendModalCandidate.name} • {sendModalCandidate.jobTitle}</p>
          </div>
          <button type="button" onClick={() => setSendModalCandidate(null)} className="p-1 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block font-bold mb-1">Select Placement Coordinator *</label>
            <select
              value={forwardCoordinatorId}
              onChange={(e) => setForwardCoordinatorId(e.target.value)}
              className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
            >
              <option value="">Select Placement Coordinator...</option>
              {coordinatorsList.map((coord) => (
                <option key={coord.employeeId || coord.id} value={coord.employeeId || coord.id}>
                  {coord.name} ({coord.designation || 'Placement Coordinator'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">Optional Remark</label>
            <textarea
              rows={2}
              value={sendRemark}
              onChange={(e) => setSendRemark(e.target.value)}
              placeholder="Handover note for the Placement Coordinator..."
              className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
            />
          </div>
          {stepperError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs">
              {stepperError}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => setSendModalCandidate(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            disabled={savingStep === 'forward' || !forwardCoordinatorId}
            onClick={handleForwardToCoordinator}
            className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold cursor-pointer disabled:opacity-50"
          >
            {savingStep === 'forward' ? 'Sending...' : 'Confirm & Send'}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const deleteConfirmModalNode = deleteConfirmCandidate ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
      <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
        <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Remove from Interviewer Queue</h3>
          <button type="button" onClick={() => setDeleteConfirmCandidate(null)} className="p-1 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-slate-600 dark:text-slate-300 text-xs">
          Remove <strong>{deleteConfirmCandidate.name}</strong> from your Interviewer queue and return them to <strong>HR Lead → Interview Assign</strong>?
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => setDeleteConfirmCandidate(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            disabled={deletingCandidate}
            onClick={handleConfirmDelete}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold cursor-pointer disabled:opacity-50"
          >
            {deletingCandidate ? 'Removing...' : 'Confirm Delete'}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const profileCandidateModalNode = profileCandidate ? (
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
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
            <h4 className="font-extrabold uppercase text-[11px] text-gold-700 dark:text-gold-400 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Candidate Basic Information</h4>
            <p><strong>Full Name:</strong> {profileCandidate.name}</p>
            <p><strong>Email:</strong> {profileCandidate.email || '—'}</p>
            <p><strong>Contact Number:</strong> {profileCandidate.phone || '—'}</p>
            <p><strong>Nationality / Location:</strong> {profileCandidate.nationality || '—'} • {profileCandidate.currentLocation || '—'}</p>
            <p><strong>Total Experience:</strong> {profileCandidate.totalExperience || '—'}</p>
            <p><strong>Notice Period:</strong> {profileCandidate.noticePeriod || '—'}</p>
          </div>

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

          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-2">
            <h4 className="font-extrabold uppercase text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Resume, Visa &amp; Verification Check</h4>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="p-2 rounded-xl bg-white dark:bg-navy-900 border border-emerald-200 dark:border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">Job App</span>
                <strong className={profileCandidate.application_confirmed ? 'text-emerald-600' : 'text-amber-600'}>
                  {profileCandidate.application_confirmed ? 'Confirmed' : 'Pending'}
                </strong>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-navy-900 border border-emerald-200 dark:border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">BGV</span>
                <strong className={profileCandidate.background_status === 'Verified' ? 'text-emerald-600' : 'text-amber-600'}>
                  {profileCandidate.background_status || 'Pending'}
                </strong>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-navy-900 border border-emerald-200 dark:border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">Visa</span>
                <strong className={['Verified', 'Not Required'].includes(profileCandidate.visa_status) ? 'text-emerald-600' : 'text-amber-600'}>
                  {profileCandidate.visa_status || 'Pending'}
                </strong>
              </div>
            </div>
            <div className="pt-1 flex flex-wrap gap-1.5">
              {profileCandidate.resumeUrl ? (
                <a href={profileCandidate.resumeUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                  Open Resume ({profileCandidate.resumeName || 'CV'}) <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span className="text-rose-600 font-bold">No resume uploaded yet</span>
              )}
              {profileCandidate.background_doc_url && (
                <a href={profileCandidate.background_doc_url} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 font-bold inline-flex items-center gap-1">
                  BGV Doc <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {profileCandidate.visa_doc_url && (
                <a href={profileCandidate.visa_doc_url} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 font-bold inline-flex items-center gap-1">
                  Visa Doc <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 space-y-2">
            <h4 className="font-extrabold uppercase text-[11px] text-blue-700 dark:text-blue-300 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Short Interview &amp; Outcome</h4>
            <p><strong>Mode:</strong> {profileCandidate.interview_mode || '—'}</p>
            <p><strong>Schedule:</strong> {profileCandidate.interview_date ? `${profileCandidate.interview_date} ${profileCandidate.interview_time || ''}` : 'Not Scheduled'}</p>
            <p><strong>Result:</strong> {profileCandidate.interview_result || 'Pending'} {profileCandidate.interview_score ? `(${profileCandidate.interview_score}/5)` : ''}</p>
            {profileCandidate.interview_notes && <p><strong>Notes:</strong> {profileCandidate.interview_notes}</p>}
            {profileCandidate.rejectionReason && <p className="text-rose-600"><strong>Rejection Reason:</strong> {profileCandidate.rejectionReason}</p>}
            {profileCandidate.forwarded_to_name && <p className="text-emerald-700 font-bold"><strong>Forwarded To:</strong> {profileCandidate.forwarded_to_name}</p>}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
          <h4 className="font-extrabold uppercase text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" /> Stage History ({(profileCandidate.stageHistory || []).length})
          </h4>
          {(profileCandidate.stageHistory || []).length === 0 ? (
            <p className="text-slate-500">No stage history recorded yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {profileCandidate.stageHistory.map((log) => (
                <div key={log.id} className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 flex justify-between items-start gap-2">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{log.stage}: {log.status}</p>
                    {log.notes && <p className="text-[11px] text-slate-500">{log.notes}</p>}
                    <p className="text-[10px] text-slate-400">By {log.actorName} ({log.actorRole})</p>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;

  if (workflowCandidate) {
    const wc = workflowCandidate;
    const step1Done = Boolean(wc.application_confirmed);
    const step2Done = wc.background_status === 'Verified';
    const step3Done = ['Verified', 'Not Required'].includes(wc.visa_status);
    const step4Done = wc.interview_result === 'Pass';
    const qual = getQualificationCheck(wc);
    const isFinalized = ['Forwarded', 'Rejected'].includes(getWorkflowBucket(wc));
    const stepItems = [
      { num: 1, label: '1. Job Application', done: step1Done, unlocked: true },
      { num: 2, label: '2. Background Verification', done: step2Done, unlocked: step1Done },
      { num: 3, label: '3. Visa Verification', done: step3Done, unlocked: step1Done && step2Done },
      { num: 4, label: '4. Short Interview', done: step4Done, unlocked: step1Done && step2Done && step3Done }
    ];

    return (
      <ScrollReveal>
        <div className="space-y-6 text-xs font-sans">
          {/* Top Bar + Candidate Summary */}
          <div className="bg-white dark:bg-navy-950 p-6 rounded-3xl border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setWorkflowCandidate(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-navy-900 border border-slate-200 dark:border-navy-800 font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                ← Back
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setProfileCandidate(wc)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-navy-900 border border-slate-200 dark:border-navy-800 font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> Full Profile
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteFromInterviewerQueue(wc)}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-t border-slate-200 dark:border-navy-800 pt-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">{wc.name}</h1>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[wc.interviewer_status || 'Not Started'] || STATUS_BADGE_MAP.Pending}`}>
                    {wc.interviewer_status || 'Not Started'}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                  <strong>{wc.jobTitle}</strong> at {wc.companyName} ({wc.domesticOrInternational}) • {wc.email || '—'} • {wc.phone || '—'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold">
                  Match: {wc.profileMatch?.matchScore ?? 75}%
                </span>
                {wc.resumeUrl ? (
                  <a href={wc.resumeUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold inline-flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" /> Open Resume <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                    Resume Missing
                  </span>
                )}
              </div>
            </div>

            {/* 4-Step Progress Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {stepItems.map((s) => (
                <button
                  key={s.num}
                  type="button"
                  disabled={!s.unlocked}
                  onClick={() => {
                    if (s.unlocked) {
                      setShowCompleteDecision(false);
                      setWorkflowStep(s.num);
                    }
                  }}
                  className={`p-3 rounded-2xl border text-left font-bold flex items-center gap-2 transition ${
                    workflowStep === s.num
                      ? 'bg-gold-500/15 border-gold-500 text-navy-950 dark:text-gold-300 cursor-pointer'
                      : s.done
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 cursor-pointer'
                        : s.unlocked
                          ? 'bg-slate-50 dark:bg-navy-900 border-slate-200 dark:border-navy-800 text-slate-700 dark:text-slate-200 cursor-pointer'
                          : 'bg-slate-100 dark:bg-navy-950 border-slate-200 dark:border-navy-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {s.done ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" /> : s.unlocked ? <Clock className="w-4 h-4 shrink-0" /> : <Lock className="w-4 h-4 shrink-0" />}
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </div>
          </div>

          {feedbackBanner && (
            <div className={`p-3.5 rounded-2xl border font-bold flex items-center justify-between ${
              feedbackBanner.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 text-rose-700'
            }`}>
              <span>{feedbackBanner.text}</span>
              <button type="button" onClick={() => setFeedbackBanner(null)} className="underline cursor-pointer">Dismiss</button>
            </div>
          )}

          {stepperError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 text-rose-700 font-bold">
              {stepperError}
            </div>
          )}

          {/* ACTIVE STEP FORM (One Step at a Time) */}
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-5">
            {workflowStep === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Step 1: Job Application Confirmation</h2>
                  <p className="text-slate-500">Confirm that {wc.name} applied for <strong>{wc.jobTitle}</strong> at {wc.companyName}. Step 2 unlocks only after confirmation.</p>
                </div>

                {wc.resumeUrl ? (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">Candidate Resume Attached</p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400">{wc.resumeName || 'Candidate Resume'} (from Job Application / Profile)</p>
                    </div>
                    <a
                      href={wc.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-white dark:bg-navy-900 border border-emerald-300 text-emerald-700 font-bold inline-flex items-center gap-1.5"
                    >
                      Open CV <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30">
                    <p className="font-bold text-amber-800 dark:text-amber-300">Resume Missing</p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                      Candidate has not attached a resume in their Job Application or Profile yet.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-navy-800">
                  <button type="button" onClick={() => setWorkflowCandidate(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                    Back
                  </button>
                  <div className="flex items-center gap-2">
                    {step1Done && !resumeFile ? (
                      <button
                        type="button"
                        onClick={() => setWorkflowStep(2)}
                        className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        Next: Background Verification <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={savingStep === 'confirm' || isFinalized}
                        onClick={handleConfirmApplication}
                        className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {savingStep === 'confirm' ? 'Confirming...' : 'Confirm & Save & Next'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {workflowStep === 2 && (
              <form onSubmit={handleSaveBackgroundVerification} className="space-y-5">
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Step 2: Background Verification</h2>
                  <p className="text-slate-500 mt-0.5">
                    Check each document. If all are correct, choose <strong>Verified</strong>. If something is wrong, choose <strong>Rejected</strong> and write the reason.
                  </p>
                </div>

                {/* VERIFICATION DOSSIER PANEL */}
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-4">
                  {dossierLoading ? (
                    <div className="animate-pulse space-y-3">
                      <div className="h-5 bg-slate-200 dark:bg-navy-800 rounded w-1/3" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="h-16 bg-slate-200 dark:bg-navy-800 rounded-xl" />
                        <div className="h-16 bg-slate-200 dark:bg-navy-800 rounded-xl" />
                        <div className="h-16 bg-slate-200 dark:bg-navy-800 rounded-xl" />
                        <div className="h-16 bg-slate-200 dark:bg-navy-800 rounded-xl" />
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* 1. Candidate Summary Card */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-navy-800">
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Verification Dossier</span>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5">
                            <strong className="text-sm text-slate-900 dark:text-white">{wc.name}</strong>
                            <span className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-navy-800 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300">
                              {dossierData?.caseId || 'No Case ID Yet'}
                            </span>
                            <span className="text-xs text-slate-500">• Target: <strong>{dossierData?.targetCountry || wc.jobLocation || 'UAE'}</strong></span>
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${STATUS_BADGE_MAP[dossierData?.overallStatus || wc.background_status || 'Pending'] || STATUS_BADGE_MAP.Pending}`}>
                          Overall: {dossierData?.overallStatus || wc.background_status || 'Pending'}
                        </span>
                      </div>

                      {/* Missing Documents Alert */}
                      {(dossierData?.missingDocs || []).length > 0 && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs text-rose-800 dark:text-rose-300">
                            <strong>Missing documents:</strong> {dossierData.missingDocs.join(', ')}
                          </div>
                          <button
                            type="button"
                            disabled={requestingDocs}
                            onClick={() => handleRequestMissingDocs(dossierData.missingDocs)}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            {requestingDocs ? 'Sending...' : 'Request from candidate'}
                          </button>
                        </div>
                      )}

                      {/* 2. 4-Item Checklist */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {(dossierData?.checklist || [
                          { key: 'identity', label: 'Identity (Passport)', status: 'Missing', doc: null },
                          { key: 'education', label: 'Education (Degree Certificate)', status: 'Missing', doc: null },
                          { key: 'employment', label: 'Employment (Service Letters / Experience)', status: 'Missing', doc: null },
                          { key: 'pcc', label: 'Police Clearance (PCC)', status: 'Missing', doc: null }
                        ]).map((item) => {
                          const badgeCls =
                            item.status === 'Verified' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                            item.status === 'Submitted' ? 'bg-blue-100 text-blue-800 border-blue-300' :
                            item.status === 'Rejected' ? 'bg-rose-100 text-rose-800 border-rose-300' :
                            'bg-rose-50 text-rose-700 border-rose-200';
                          return (
                            <div key={item.key} className="p-3 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 flex flex-col justify-between gap-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-bold text-xs text-slate-900 dark:text-white">{item.label}</p>
                                  <p className="text-[11px] text-slate-500 truncate max-w-[240px]">
                                    {item.doc ? item.doc.docName : 'Candidate has not uploaded this yet'}
                                  </p>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${badgeCls}`}>
                                  {item.status}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 pt-1">
                                {item.doc ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setPreviewDoc({ docName: item.doc.docName, fileUrl: item.doc.fileUrl, mimeType: item.doc.mimeType })}
                                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                    >
                                      <Eye className="w-3 h-3" /> View
                                    </button>
                                    <a
                                      href={`${item.doc.fileUrl}${item.doc.fileUrl.includes('?') ? '&' : '?'}download=1`}
                                      download={item.doc.docName}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1"
                                    >
                                      Download
                                    </a>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={requestingDocs}
                                    onClick={() => handleRequestMissingDocs([item.label])}
                                    className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    Request from candidate
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* BGV Decision Form */}
                <fieldset disabled={isFinalized || savingStep === 'background'} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold mb-1">Background Status *</label>
                    <select
                      value={stepperForm.background_status}
                      onChange={(e) => setStepperForm({ ...stepperForm, background_status: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Review">In Review</option>
                      <option value="Verified">Verified</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Need More Info">Need More Info</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <p className="text-[11px] text-slate-500 pb-2">
                      Step 3 unlocks only when Background Status is <strong>Verified</strong>. Selecting <strong>Need More Info</strong> notifies the candidate.
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">
                      Notes {['Rejected', 'Need More Info'].includes(stepperForm.background_status) && <span className="text-rose-600">* (Required)</span>}
                    </label>
                    <textarea
                      rows={3}
                      value={stepperForm.background_notes}
                      onChange={(e) => setStepperForm({ ...stepperForm, background_notes: e.target.value })}
                      placeholder={
                        stepperForm.background_status === 'Rejected'
                          ? 'Write the reason for rejection...'
                          : stepperForm.background_status === 'Need More Info'
                            ? 'List the missing items or clarification needed from the candidate...'
                            : 'Background verification notes...'
                      }
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                    />
                  </div>
                </fieldset>

                {/* Audit Trail */}
                {(dossierData?.activities || []).length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Verification Audit Trail</span>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto text-[11px]">
                      {dossierData.activities.slice(0, 6).map((act) => (
                        <div key={act.id} className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                          <span><strong>{act.actorName}</strong>: {act.action} {act.details ? `— ${act.details}` : ''}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{String(act.createdAt || '').slice(0, 16).replace('T', ' ')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-navy-800">
                  <button type="button" onClick={() => setWorkflowStep(1)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={
                      savingStep === 'background' ||
                      isFinalized ||
                      !stepperForm.background_status ||
                      (['Rejected', 'Need More Info'].includes(stepperForm.background_status) && !String(stepperForm.background_notes || '').trim())
                    }
                    className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {savingStep === 'background' ? 'Saving...' : 'Save & Next'}
                  </button>
                </div>
              </form>
            )}

            {workflowStep === 3 && (
              <form onSubmit={handleSaveVisaVerification} className="space-y-5">
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Step 3: Visa Verification</h2>
                  <p className="text-slate-500 mt-0.5">Review passport, visa eligibility, and destination requirements. Step 4 unlocks when status is Verified or Not Required.</p>
                </div>

                {/* VISA DOSSIER SUMMARY & AUTO-WARNINGS */}
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Destination</span>
                      <strong className="text-slate-900 dark:text-white">{dossierData?.targetCountry || wc.jobLocation || 'UAE'}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Visa Type</span>
                      <strong className="text-slate-900 dark:text-white">{dossierData?.visaType || stepperForm.visa_type || 'Work Visa'}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Passport No.</span>
                      <strong className="text-slate-900 dark:text-white">{dossierData?.passportNumber || 'Not Provided'}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Passport Expiry</span>
                      <strong className="text-slate-900 dark:text-white">{dossierData?.passportExpiry || stepperForm.visa_expiry_date || 'Missing'}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Eligibility Score</span>
                      <strong className="text-slate-900 dark:text-white">{dossierData?.eligibilityScore != null ? `${dossierData.eligibilityScore}/100` : '—'}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Roadmap Stage</span>
                      <strong className="text-slate-900 dark:text-white">{dossierData?.roadmapStage || 'Quota & Offer'}</strong>
                    </div>
                  </div>

                  {/* Auto-detected Visa Warnings */}
                  {(() => {
                    const warnings = [];
                    const expStr = dossierData?.passportExpiry || stepperForm.visa_expiry_date;
                    if (!expStr) {
                      warnings.push('Passport / Visa expiry date is missing.');
                    } else {
                      const expDate = new Date(expStr);
                      const sixMonths = new Date();
                      sixMonths.setMonth(sixMonths.getMonth() + 6);
                      if (!Number.isNaN(expDate.getTime()) && expDate < sixMonths) {
                        warnings.push('Passport/Visa expires within 6 months — check renewal requirement.');
                      }
                    }
                    if (!dossierData?.visaDocument && !wc.visa_doc_url) {
                      warnings.push('Visa / Passport document has not been uploaded yet.');
                    }
                    if (dossierData?.eligibilityScore != null && Number(dossierData.eligibilityScore) < 70) {
                      warnings.push(`Eligibility score (${dossierData.eligibilityScore}/100) is below 70 threshold.`);
                    }
                    if (warnings.length === 0) return null;
                    return (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                        <strong className="block">Attention / Checks Needed:</strong>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {warnings.map((w, idx) => <li key={idx}>{w}</li>)}
                        </ul>
                      </div>
                    );
                  })()}

                  {/* Visa Document Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Submitted Visa / Passport Document</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {dossierData?.visaDocument?.docName || wc.visa_doc_name || 'Candidate has not uploaded this yet'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {(dossierData?.visaDocument?.fileUrl || wc.visa_doc_url) ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({
                              docName: dossierData?.visaDocument?.docName || wc.visa_doc_name || 'Visa Document',
                              fileUrl: dossierData?.visaDocument?.fileUrl || wc.visa_doc_url,
                              mimeType: dossierData?.visaDocument?.mimeType || ''
                            })}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> View
                          </button>
                          <a
                            href={`${dossierData?.visaDocument?.fileUrl || wc.visa_doc_url}${(dossierData?.visaDocument?.fileUrl || wc.visa_doc_url).includes('?') ? '&' : '?'}download=1`}
                            download={dossierData?.visaDocument?.docName || wc.visa_doc_name || 'visa-document.pdf'}
                            className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold"
                          >
                            Download
                          </a>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={requestingDocs}
                          onClick={() => handleRequestMissingDocs(['Passport / Visa Document'])}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {requestingDocs ? 'Sending...' : 'Request from candidate'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <fieldset disabled={isFinalized || savingStep === 'visa'} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-bold mb-1" title="What to check: Confirm if visa is cleared, not required for domestic roles, or rejected.">
                      Visa Status * <span className="text-[10px] font-normal text-slate-400">(What to check: clearance)</span>
                    </label>
                    <select
                      value={stepperForm.visa_status}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_status: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Verified">Verified</option>
                      <option value="Not Required">Not Required</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1" title="What to check: Match visa category with destination job offer (e.g. Work Visa / EU Blue Card).">
                      Visa Type <span className="text-[10px] font-normal text-slate-400">(e.g. Work Visa)</span>
                    </label>
                    <input
                      type="text"
                      value={stepperForm.visa_type}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_type: e.target.value })}
                      placeholder="e.g. Work Visa / Employment / N/A"
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1" title="What to check: Passport/Visa must have at least 6 months validity.">
                      Expiry Date <span className="text-[10px] font-normal text-slate-400">(6+ mo validity)</span>
                    </label>
                    <input
                      type="date"
                      value={stepperForm.visa_expiry_date}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_expiry_date: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-bold mb-1">
                      Notes {stepperForm.visa_status === 'Rejected' && <span className="text-rose-600">* (Required)</span>}
                    </label>
                    <input
                      type="text"
                      value={stepperForm.visa_notes}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_notes: e.target.value })}
                      placeholder={stepperForm.visa_status === 'Rejected' ? 'Write the reason for Visa rejection...' : 'Visa verification notes...'}
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                    />
                  </div>
                </fieldset>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-navy-800">
                  <button type="button" onClick={() => setWorkflowStep(2)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={savingStep === 'visa' || isFinalized || (stepperForm.visa_status === 'Rejected' && !String(stepperForm.visa_notes || '').trim())}
                    className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {savingStep === 'visa' ? 'Saving...' : 'Save & Next'}
                  </button>
                </div>
              </form>
            )}

            {/* Document Preview Modal */}
            {previewDoc && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm"
                onClick={() => setPreviewDoc(null)}
                role="dialog"
                aria-modal="true"
              >
                <div
                  className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-3xl w-full p-5 space-y-4 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-navy-800 pb-3">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{previewDoc.docName}</h3>
                    <div className="flex items-center gap-2">
                      <a
                        href={`${previewDoc.fileUrl}${previewDoc.fileUrl.includes('?') ? '&' : '?'}download=1`}
                        download={previewDoc.docName}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        Download
                      </a>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(null)}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-navy-800 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="w-full h-[65vh] rounded-2xl overflow-hidden bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex items-center justify-center">
                    {/\.(png|jpg|jpeg|webp|gif)$/i.test(previewDoc.docName || '') || String(previewDoc.mimeType || '').startsWith('image/') ? (
                      <img src={previewDoc.fileUrl} alt={previewDoc.docName} className="max-w-full max-h-full object-contain" />
                    ) : (
                      <iframe src={previewDoc.fileUrl} title={previewDoc.docName} className="w-full h-full border-0" />
                    )}
                  </div>
                </div>
              </div>
            )}

            {workflowStep === 4 && (
              <div className="space-y-5">
                <form onSubmit={handleSaveShortInterview} className="space-y-4">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Step 4: Short Interview</h2>
                    <p className="text-slate-500">Schedule or record the Short Interview result and score, then click Complete Evaluation.</p>
                  </div>
                  <fieldset disabled={isFinalized || savingStep === 'interview'} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1">Mode *</label>
                      <select
                        value={stepperForm.interview_mode}
                        onChange={(e) => setStepperForm({ ...stepperForm, interview_mode: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                      >
                        <option value="Google Meet">Google Meet</option>
                        <option value="Normal Call">Normal Call</option>
                      </select>
                    </div>
                    {stepperForm.interview_mode === 'Google Meet' && (
                      <div>
                        <label className="block font-bold mb-1">Google Meet Link *</label>
                        <input
                          type="url"
                          value={stepperForm.interview_link}
                          onChange={(e) => setStepperForm({ ...stepperForm, interview_link: e.target.value })}
                          placeholder="https://meet.google.com/..."
                          className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block font-bold mb-1">Date *</label>
                      <input
                        type="date"
                        value={stepperForm.interview_date}
                        onChange={(e) => setStepperForm({ ...stepperForm, interview_date: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Time *</label>
                      <input
                        type="time"
                        value={stepperForm.interview_time}
                        onChange={(e) => setStepperForm({ ...stepperForm, interview_time: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Result</label>
                      <select
                        value={stepperForm.interview_result}
                        onChange={(e) => setStepperForm({ ...stepperForm, interview_result: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                      >
                        <option value="Pending">Pending / Scheduled</option>
                        <option value="Pass">Pass</option>
                        <option value="Fail">Fail</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Score (1 – 5)</label>
                      <select
                        value={stepperForm.interview_score}
                        onChange={(e) => setStepperForm({ ...stepperForm, interview_score: Number(e.target.value) })}
                        className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold"
                      >
                        {[1, 2, 3, 4, 5].map((sc) => (
                          <option key={sc} value={sc}>{sc} / 5</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-bold mb-1">Notes</label>
                      <textarea
                        rows={2}
                        value={stepperForm.interview_notes}
                        onChange={(e) => setStepperForm({ ...stepperForm, interview_notes: e.target.value })}
                        placeholder="Short interview feedback and observations..."
                        className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5"
                      />
                    </div>
                  </fieldset>
                  <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-200 dark:border-navy-800">
                    <button type="button" onClick={() => setWorkflowStep(3)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                      ← Back
                    </button>
                    <div className="flex items-center gap-2">
                      <button type="submit" disabled={savingStep === 'interview' || isFinalized} className="px-4 py-2 rounded-xl bg-navy-950 dark:bg-navy-800 text-white font-bold cursor-pointer disabled:opacity-50">
                        {savingStep === 'interview' ? 'Saving...' : 'Save Short Interview'}
                      </button>
                      <button
                        type="button"
                        disabled={savingStep === 'interview'}
                        onClick={async () => {
                          if (!isFinalized && stepperForm.interview_date && stepperForm.interview_time) {
                            await handleSaveShortInterview({ preventDefault: () => {} });
                          }
                          setShowCompleteDecision(true);
                        }}
                        className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        Complete Evaluation
                      </button>
                    </div>
                  </div>
                </form>

                {(showCompleteDecision || wc.interview_result === 'Pass' || wc.interview_result === 'Fail') && !isFinalized && (
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Final Decision</h3>
                      <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${qual.qualified ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'}`}>
                        {qual.qualified ? 'Qualified' : 'Not Qualified Yet'}
                      </span>
                    </div>

                    {!qual.qualified && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 font-semibold">
                        Cannot send to Placement Coordinator yet. Missing: <strong>{qual.missing.join(', ')}</strong>.
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={!qual.qualified}
                        onClick={() => openSendModal(wc)}
                        className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                      >
                        <Award className="w-4 h-4" /> Send to Placement Coordinator
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRejectBox((v) => !v)}
                        className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" /> Reject Candidate
                      </button>
                    </div>

                    {showRejectBox && (
                      <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 space-y-2">
                        <label className="block font-bold text-rose-800 dark:text-rose-300">Mandatory Rejection Reason *</label>
                        <textarea
                          rows={2}
                          value={rejectReasonInput}
                          onChange={(e) => setRejectReasonInput(e.target.value)}
                          placeholder="Enter reason for rejection..."
                          className="w-full bg-white dark:bg-navy-900 border border-rose-300 rounded-xl p-2.5"
                        />
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setShowRejectBox(false)} className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                          <button type="button" disabled={savingStep === 'reject'} onClick={handleRejectCandidate} className="px-4 py-1.5 rounded-xl bg-rose-600 text-white font-extrabold cursor-pointer disabled:opacity-50">
                            {savingStep === 'reject' ? 'Rejecting...' : 'Confirm Reject'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {sendToPlacementModalNode}
        {deleteConfirmModalNode}
        {profileCandidateModalNode}
      </ScrollReveal>
    );
  }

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

        {/* 8 Exact Live DB KPI Cards (Derived from Real Workflow Buckets) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { label: 'Total Assigned', value: kpis.totalAssignedInterviews, icon: Users, color: 'text-blue-600 dark:text-blue-400', onClick: () => setActiveTab('queue') },
            { label: 'Not Started', value: kpis.notStartedCount, icon: Clock, color: 'text-slate-600 dark:text-slate-300', onClick: () => setActiveTab('queue') },
            { label: 'Pending Evaluations', value: kpis.pendingEvaluations, icon: ClipboardCheck, color: 'text-amber-600 dark:text-amber-400', onClick: () => setActiveTab('evaluations') },
            { label: 'Ready to Send', value: kpis.readyToSendCount, icon: Award, color: 'text-purple-600 dark:text-purple-400', onClick: () => setActiveTab('evaluations') },
            { label: 'Forwarded', value: kpis.forwardedCount, icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400', onClick: () => { setActiveTab('history'); setHistoryFilter('sent'); } },
            { label: 'Rejected', value: kpis.rejectedCandidates, icon: XCircle, color: 'text-rose-600 dark:text-rose-400', onClick: () => { setActiveTab('history'); setHistoryFilter('rejected'); } },
            { label: 'Completed', value: kpis.completedInterviews, icon: ShieldCheck, color: 'text-emerald-700 dark:text-emerald-300', onClick: () => { setActiveTab('history'); setHistoryFilter('sent'); } },
            { label: 'Interviews Today', value: kpis.interviewsToday, icon: Calendar, color: 'text-cyan-600 dark:text-cyan-400', onClick: () => setActiveTab('calendar') }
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
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                    Candidate Match, Resume &amp; Verification Readiness
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Track steps a–d, uploaded CV, and verification readiness before forwarding to Placement Coordinator.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('evaluations')}
                  className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <ClipboardCheck className="w-4 h-4" /> Pending Evaluations ({kpis.pendingEvaluations})
                </button>
              </div>

              {loading ? (
                <p className="text-slate-500 py-8 text-center font-bold">Loading verification readiness...</p>
              ) : candidates.filter((c) => ['Not Started', 'In Progress'].includes(getWorkflowBucket(c))).length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-navy-950 border border-dashed border-slate-300 dark:border-navy-800 text-slate-500">
                  No active candidates! Check <strong>Completed ({allCompletedCount})</strong> for forwarded or rejected records.
                </div>
              ) : (
                <div className="space-y-3">
                  {candidates.filter((c) => ['Not Started', 'In Progress'].includes(getWorkflowBucket(c))).slice(0, 6).map((c) => {
                    const lr = getLiveReadinessInfo(c);
                    const pm = c.profileMatch || {};
                    const bucket = getWorkflowBucket(c);
                    const prog = getStepProgressInfo(c);
                    const qual = getQualificationCheck(c);
                    const steps = [
                      {
                        label: 'a. Application',
                        value: c.application_confirmed ? 'Confirmed' : 'Pending',
                        done: Boolean(c.application_confirmed),
                        failed: false
                      },
                      {
                        label: 'b. Background',
                        value: lr.bgStatus,
                        done: lr.bgStatus === 'Verified',
                        failed: lr.bgStatus === 'Failed'
                      },
                      {
                        label: 'c. Visa',
                        value: lr.visaStatus,
                        done: ['Verified', 'Not Required'].includes(lr.visaStatus),
                        failed: lr.visaStatus === 'Failed'
                      },
                      {
                        label: 'd. Short Interview',
                        value: c.interview_result || (c.interview_date ? 'Scheduled' : 'Pending'),
                        done: c.interview_result === 'Pass',
                        failed: c.interview_result === 'Fail'
                      }
                    ];
                    return (
                      <div key={c.candidateId} className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-slate-900 dark:text-white">{c.name}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300">
                                {pm.matchScore ?? 75}% Match
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${lr.hasResume ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                {lr.resumeLabel}
                              </span>
                              {qual.qualified && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-300">
                                  Ready to Send
                                </span>
                              )}
                            </div>
                            <p className="text-slate-600 dark:text-slate-400 truncate">
                              <strong>{c.jobTitle}</strong> • {c.companyName} ({c.domesticOrInternational}) • {prog.doneCount}/4 done
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button type="button" onClick={() => setProfileCandidate(c)} className="px-3 py-1.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap">
                              <Eye className="w-3.5 h-3.5" /> View Details
                            </button>
                            {qual.qualified ? (
                              <button type="button" onClick={() => openSendModal(c)} className="px-3 py-1.5 rounded-xl bg-purple-600 text-white font-extrabold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap">
                                <Award className="w-3.5 h-3.5" /> Send to Placement
                              </button>
                            ) : bucket === 'Not Started' ? (
                              <button type="button" onClick={() => openCandidateWorkflow(c, 1)} className="px-3 py-1.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap">
                                <ArrowRight className="w-3.5 h-3.5" /> Start Verification
                              </button>
                            ) : (
                              <button type="button" onClick={() => openCandidateWorkflow(c, prog.currentStep)} className="px-3 py-1.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap">
                                <ArrowRight className="w-3.5 h-3.5" /> Continue (Step {prog.currentStep})
                              </button>
                            )}
                            <button type="button" onClick={() => handleDeleteFromInterviewerQueue(c)} title="Remove & return to HR Lead" className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-slate-200/80 dark:border-navy-800">
                          {steps.map((st) => (
                            <div
                              key={st.label}
                              className={`px-2.5 py-1.5 rounded-xl border text-[10px] flex items-center justify-between gap-1.5 ${
                                st.done
                                  ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                                  : st.failed
                                    ? 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300'
                                    : 'bg-white dark:bg-navy-900 border-slate-200 dark:border-navy-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <span className="font-semibold truncate">{st.label}</span>
                              <span className="font-extrabold shrink-0">{st.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Panel 2: Qualified Candidates -> Send to Placement Coordinator */}
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-purple-600 shrink-0" /> Placement Coordinator Handoff
                </h3>
                <button type="button" onClick={() => { setHistoryFilter('sent'); setActiveTab('history'); }} className="shrink-0 whitespace-nowrap text-xs font-bold text-gold-700 dark:text-gold-400 hover:underline cursor-pointer">
                  Forwarded ({sentToPlacementCount}) →
                </button>
              </div>
              {candidates.filter((c) => getWorkflowBucket(c) === 'In Progress' && getQualificationCheck(c).qualified).length === 0 ? (
                <p className="text-slate-500 py-8 text-center">No Qualified candidates awaiting handoff. Candidates appear here once Resume + BGV + Visa + Short Interview Pass are all complete.</p>
              ) : (
                <div className="space-y-3">
                  {candidates.filter((c) => getWorkflowBucket(c) === 'In Progress' && getQualificationCheck(c).qualified).map((c) => (
                    <div key={c.candidateId} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2.5">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">{c.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">{c.jobTitle} • Score: {c.interview_score || c.latestInterviewScore || '—'}/5</p>
                        </div>
                        <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[9px] font-extrabold border bg-emerald-100 text-emerald-800 border-emerald-300">
                          Qualified
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSendModal(c)}
                        className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Award className="w-3.5 h-3.5" /> Send to Placement Coordinator
                      </button>
                    </div>
                  ))}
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
                      <th className="p-3">Candidate</th>
                      <th className="p-3">Job &amp; Assigned</th>
                      <th className="p-3">Resume</th>
                      <th className="p-3">Stage</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {filteredCandidates.map((c) => {
                      const pm = c.profileMatch || {};
                      const assignedDateStr = c.assigned_at ? String(c.assigned_at).slice(0, 10) : (c.appliedDate ? String(c.appliedDate).slice(0, 10) : '—');
                      return (
                        <tr
                          key={c.candidateId}
                          onClick={() => openCandidateWorkflow(c, 1)}
                          className="hover:bg-slate-50 dark:hover:bg-navy-950/60 transition cursor-pointer"
                        >
                          <td className="p-3">
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            <p className="text-[10px] text-slate-500">{c.email || '—'} • {c.phone || '—'}</p>
                          </td>
                          <td className="p-3">
                            <p className="font-bold text-slate-900 dark:text-white">{c.jobTitle || '—'}</p>
                            <p className="text-[10px] text-slate-500">{c.companyName} • Assigned: {assignedDateStr} • Match {pm.matchScore ?? 75}%</p>
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            {c.resumeUrl ? (
                              <a href={c.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 dark:text-emerald-300 font-bold underline inline-flex items-center gap-1 text-[11px]">
                                Open CV <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-rose-600 font-bold text-[11px]">Resume Missing</span>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                              <span className="w-2 h-2 rounded-full bg-slate-400" />
                              Not Started
                            </span>
                          </td>
                          <td className="p-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button type="button" onClick={() => openCandidateWorkflow(c, 1)} className="px-3 py-1.5 rounded-lg bg-gold-500 text-navy-950 hover:opacity-90 font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer">
                                <Play className="w-3.5 h-3.5" /> Start Verification
                              </button>
                              <button type="button" onClick={() => handleDeleteFromInterviewerQueue(c)} title="Remove & return to HR Lead" className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 cursor-pointer">
                                <Trash2 className="w-3.5 h-3.5" />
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
                  const pm = c.profileMatch || {};
                  const vg = c.verificationGate || {};
                  const prog = getStepProgressInfo(c);
                  const qual = getQualificationCheck(c);
                  return (
                    <div key={c.candidateId} className="p-5 rounded-3xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-4">
                      <div className="flex justify-between items-start gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-serif text-base font-bold text-slate-900 dark:text-white">{c.name}</h4>
                            {qual.qualified && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-300">
                                Ready to Send
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500">{c.jobTitle} at {c.companyName} ({c.domesticOrInternational})</p>
                          <p className="text-[11px] font-bold text-gold-700 dark:text-gold-400 mt-0.5">
                            Progress: {prog.doneCount}/4 done • Current: {prog.currentStepLabel}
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
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[10px] font-extrabold uppercase text-slate-400">Steps 1–4 Status</p>
                          <p><strong>Resume:</strong> {c.resumeUrl ? <a href={c.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-bold">Open CV</a> : getLiveReadinessInfo(c).resumeLabel}</p>
                          <p><strong>1. Job App:</strong> {c.application_confirmed ? 'Confirmed' : 'Pending'} • <strong>2. BGV:</strong> {c.background_status || vg.bgvStatus || 'Pending'}</p>
                          <p><strong>3. Visa:</strong> {c.visa_status || vg.visaStatus || 'Pending'} • <strong>4. Interview:</strong> {c.interview_result || (c.interview_date ? 'Scheduled' : 'Pending')}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => setProfileCandidate(c)} className="px-3 py-2 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 font-bold cursor-pointer inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" /> View Details
                          </button>
                          <button type="button" onClick={() => handleDeleteFromInterviewerQueue(c)} className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 font-bold cursor-pointer inline-flex items-center gap-1">
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          {qual.qualified && (
                            <button type="button" onClick={() => openSendModal(c)} className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                              <Award className="w-4 h-4" /> Send to Placement Coordinator
                            </button>
                          )}
                          <button type="button" onClick={() => openCandidateWorkflow(c, prog.currentStep)} className="px-4 py-2 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                            <ClipboardCheck className="w-4 h-4" /> Continue
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: COMPLETED & HISTORY (Forwarded | Rejected, Read-Only) */}
        {activeTab === 'history' && (
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">Completed &amp; History ({allCompletedCount})</h3>
                <p className="text-slate-500 dark:text-slate-400">Read-only archive of Forwarded and Rejected candidates.</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'sent', label: `Forwarded (${sentToPlacementCount})` },
                  { id: 'rejected', label: `Rejected (${rejectedCount})` }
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
              <p className="text-slate-500 py-8 text-center">No {historyFilter === 'rejected' ? 'Rejected' : 'Forwarded'} candidates yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                      <th className="p-3">Candidate &amp; Job</th>
                      <th className="p-3">Outcome &amp; Score</th>
                      <th className="p-3">Verification Summary</th>
                      <th className="p-3">Destination / Reason</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                    {completedHistoryCandidates.map((c) => {
                      const lr = getLiveReadinessInfo(c);
                      const sent = isAssignedToPlacement(c);
                      const rejected = isCandidateRejected(c);
                      return (
                        <tr key={c.candidateId} className="hover:bg-slate-50 dark:hover:bg-navy-950/60">
                          <td className="p-3">
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            <p className="text-[11px] text-slate-500">{c.jobTitle} • {c.companyName}</p>
                          </td>
                          <td className="p-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[rejected ? 'Rejected' : 'Forwarded']}`}>
                              {rejected ? 'Rejected' : 'Forwarded'}
                            </span>
                            {(c.interview_score || c.latestInterviewScore) && (
                              <p className="text-[11px] font-bold text-gold-700 dark:text-gold-400 mt-0.5">Score: {c.interview_score || c.latestInterviewScore}/5</p>
                            )}
                          </td>
                          <td className="p-3 text-[11px]">
                            <p>Resume: <strong>{lr.resumeLabel}</strong></p>
                            <p>BGV: <strong>{lr.bgStatus}</strong> • Visa: <strong>{lr.visaStatus}</strong></p>
                          </td>
                          <td className="p-3">
                            {sent ? (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-extrabold">
                                ✓ Forwarded to {c.forwarded_to_name || c.assignedCoordinatorName}
                              </span>
                            ) : (
                              <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                                {c.rejectionReason || 'Rejected'}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            <button type="button" onClick={() => setProfileCandidate(c)} className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" /> View Details
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFromInterviewerQueue(c)}
                              title="Delete & return to HR Lead Assign"
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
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
                      <a href={r.meetingLink} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold inline-flex items-center gap-1">
                        <Video className="w-3.5 h-3.5" /> Join Google Meet <ExternalLink className="w-3 h-3" />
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

      {/* CANDIDATE DETAIL LINEAR 4-STEP STEPPER MODAL */}
      {detailCandidate && (() => {
        const step1Done = Boolean(detailCandidate.application_confirmed);
        const step2Unlocked = step1Done;
        const step2Passed = detailCandidate.background_status === 'Verified';
        const step3Unlocked = step1Done && step2Passed;
        const step3Passed = ['Verified', 'Not Required'].includes(detailCandidate.visa_status);
        const step4Unlocked = step3Unlocked && step3Passed;
        const step4Passed = detailCandidate.interview_result === 'Pass';
        const readyToForward = step1Done && step2Passed && step3Passed && step4Passed;
        const isFinalized = isAssignedToPlacement(detailCandidate) || isCandidateRejected(detailCandidate);
        const readiness = getLiveReadinessInfo(detailCandidate);

        return (
      
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
              {/* Modal Header */}
              <div className="flex justify-between items-start border-b border-slate-200 dark:border-navy-800 pb-3 gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">{detailCandidate.name}</h2>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${STATUS_BADGE_MAP[detailCandidate.interviewer_status || 'Assigned'] || STATUS_BADGE_MAP.Pending}`}>
                      {detailCandidate.interviewer_status || 'Assigned'}
                    </span>
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    {detailCandidate.candidateId} • <strong>{detailCandidate.jobTitle}</strong> at {detailCandidate.companyName} ({detailCandidate.domesticOrInternational})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {detailCandidate.email || '—'} • {detailCandidate.phone || '—'} • Assigned: {detailCandidate.assigned_at ? String(detailCandidate.assigned_at).slice(0, 10) : '—'}
                  </p>
                </div>
                <button type="button" onClick={() => setDetailCandidate(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Readiness & Resume Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <span className="text-[10px] text-slate-400 block">Profile Match</span>
                  <strong className="text-blue-700 dark:text-blue-300">{detailCandidate.profileMatch?.matchScore ?? 75}%</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <span className="text-[10px] text-slate-400 block">Resume</span>
                  {detailCandidate.resumeUrl ? (
                    <a href={detailCandidate.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 dark:text-emerald-300 font-bold underline inline-flex items-center gap-1">
                      Open CV <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <strong className="text-rose-600">{readiness.resumeLabel}</strong>
                  )}
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <span className="text-[10px] text-slate-400 block">BGV Status</span>
                  <strong className={step2Passed ? 'text-emerald-600' : 'text-amber-600'}>{readiness.bgStatus}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                  <span className="text-[10px] text-slate-400 block">Visa Status</span>
                  <strong className={step3Passed ? 'text-emerald-600' : 'text-amber-600'}>{readiness.visaStatus}</strong>
                </div>
              </div>

              {/* Linear Stepper Progress Bar */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { num: 'a', label: 'Confirm Application', done: step1Done, unlocked: true },
                  { num: 'b', label: 'Background Verification', done: step2Passed, unlocked: step2Unlocked },
                  { num: 'c', label: 'Visa Verification', done: step3Passed, unlocked: step3Unlocked },
                  { num: 'd', label: 'Short Interview', done: step4Passed, unlocked: step4Unlocked }
                ].map((s) => (
                  <div
                    key={s.num}
                    className={`p-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                      s.done
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                        : s.unlocked
                          ? 'bg-gold-500/10 border-gold-500/40 text-gold-800 dark:text-gold-300'
                          : 'bg-slate-100 dark:bg-navy-950 border-slate-200 dark:border-navy-800 text-slate-400'
                    }`}
                  >
                    {s.done ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : s.unlocked ? <Clock className="w-4 h-4 shrink-0" /> : <Lock className="w-4 h-4 shrink-0" />}
                    <span className="truncate">{s.num}) {s.label}</span>
                  </div>
                ))}
              </div>

              {stepperError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 font-bold">
                  {stepperError}
                </div>
              )}

              {/* STEP a) Confirm Job Application */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">Step a) Confirm Job Application</h4>
                    <p className="text-slate-500 text-[11px]">Confirm candidate interest and job application details before unlocking Background Verification.</p>
                  </div>
                  {step1Done ? (
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-300 font-extrabold inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Confirmed by candidate
                      {detailCandidate.confirmed_at && (
                        <span className="text-[10px] font-normal">({String(detailCandidate.confirmed_at).slice(0, 10)})</span>
                      )}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={savingStep === 'confirm' || isFinalized}
                      onClick={handleConfirmApplication}
                      className="px-4 py-2 rounded-xl bg-gold-500 hover:opacity-90 text-navy-950 font-extrabold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {savingStep === 'confirm' ? 'Confirming...' : 'Confirmed by candidate'}
                    </button>
                  )}
                </div>
              </div>

              {/* STEP b) Background Verification */}
              <form onSubmit={handleSaveBackgroundVerification} className={`p-4 rounded-2xl border space-y-3 ${step2Unlocked ? 'bg-slate-50 dark:bg-navy-950 border-slate-200 dark:border-navy-800' : 'bg-slate-100/70 dark:bg-navy-950/40 border-slate-200 dark:border-navy-800 opacity-60'}`}>
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    {!step2Unlocked && <Lock className="w-4 h-4 text-slate-400" />}
                    Step b) Background Verification
                  </h4>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE_MAP[detailCandidate.background_status || 'Pending'] || STATUS_BADGE_MAP.Pending}`}>
                    {detailCandidate.background_status || 'Pending'}
                  </span>
                </div>
                <fieldset disabled={!step2Unlocked || isFinalized || savingStep === 'background'} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Background Status</label>
                    <select
                      value={stepperForm.background_status}
                      onChange={(e) => setStepperForm({ ...stepperForm, background_status: e.target.value })}
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Verified">Verified</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Profile BGV Document</label>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="flex-1 truncate text-slate-600 dark:text-slate-300">
                        {detailCandidate.background_doc_url ? (detailCandidate.background_doc_name || 'BGV Document Submitted') : 'No BGV document in Profile'}
                      </span>
                      {detailCandidate.background_doc_url && (
                        <a href={detailCandidate.background_doc_url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold inline-flex items-center gap-1 shrink-0">
                          View <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Background Notes</label>
                    <textarea
                      rows={2}
                      value={stepperForm.background_notes}
                      onChange={(e) => setStepperForm({ ...stepperForm, background_notes: e.target.value })}
                      placeholder="Background verification notes..."
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <button type="submit" className="px-4 py-2 rounded-xl bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950 font-extrabold cursor-pointer disabled:opacity-50">
                      {savingStep === 'background' ? 'Saving...' : 'Save Background Verification'}
                    </button>
                  </div>
                </fieldset>
              </form>

              {/* STEP c) Visa Verification */}
              <form onSubmit={handleSaveVisaVerification} className={`p-4 rounded-2xl border space-y-3 ${step3Unlocked ? 'bg-slate-50 dark:bg-navy-950 border-slate-200 dark:border-navy-800' : 'bg-slate-100/70 dark:bg-navy-950/40 border-slate-200 dark:border-navy-800 opacity-60'}`}>
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    {!step3Unlocked && <Lock className="w-4 h-4 text-slate-400" />}
                    Step c) Visa Verification
                  </h4>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE_MAP[detailCandidate.visa_status || 'Pending'] || STATUS_BADGE_MAP.Pending}`}>
                    {detailCandidate.visa_status || 'Pending'}
                  </span>
                </div>
                <fieldset disabled={!step3Unlocked || isFinalized || savingStep === 'visa'} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Visa Status</label>
                    <select
                      value={stepperForm.visa_status}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_status: e.target.value })}
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Verified">Verified</option>
                      <option value="Failed">Failed</option>
                      <option value="Not Required">Not Required</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Visa Type</label>
                    <input
                      type="text"
                      value={stepperForm.visa_type}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_type: e.target.value })}
                      placeholder="e.g. Employment / Visit / N/A"
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Expiry Date</label>
                    <input
                      type="date"
                      value={stepperForm.visa_expiry_date}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_expiry_date: e.target.value })}
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Visa Notes</label>
                    <input
                      type="text"
                      value={stepperForm.visa_notes}
                      onChange={(e) => setStepperForm({ ...stepperForm, visa_notes: e.target.value })}
                      placeholder="Visa verification notes..."
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Profile Visa Document</label>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                      <span className="flex-1 truncate text-slate-600 dark:text-slate-300">
                        {detailCandidate.visa_doc_url ? (detailCandidate.visa_doc_name || 'Visa Document Submitted') : 'No Visa document in Profile'}
                      </span>
                      {detailCandidate.visa_doc_url && (
                        <a href={detailCandidate.visa_doc_url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold inline-flex items-center gap-1 shrink-0">
                          View <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-3 flex justify-end">
                    <button type="submit" className="px-4 py-2 rounded-xl bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950 font-extrabold cursor-pointer disabled:opacity-50">
                      {savingStep === 'visa' ? 'Saving...' : 'Save Visa Verification'}
                    </button>
                  </div>
                </fieldset>
              </form>

              {/* STEP d) Short Interview */}
              <form onSubmit={handleSaveShortInterview} className={`p-4 rounded-2xl border space-y-3 ${step4Unlocked ? 'bg-slate-50 dark:bg-navy-950 border-slate-200 dark:border-navy-800' : 'bg-slate-100/70 dark:bg-navy-950/40 border-slate-200 dark:border-navy-800 opacity-60'}`}>
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    {!step4Unlocked && <Lock className="w-4 h-4 text-slate-400" />}
                    Step d) Short Interview
                  </h4>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE_MAP[detailCandidate.interview_result || 'Pending'] || STATUS_BADGE_MAP.Pending}`}>
                    {detailCandidate.interview_result || 'Pending'}
                  </span>
                </div>
                <fieldset disabled={!step4Unlocked || isFinalized || savingStep === 'interview'} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Interview Mode</label>
                    <select
                      value={stepperForm.interview_mode}
                      onChange={(e) => setStepperForm({ ...stepperForm, interview_mode: e.target.value })}
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold"
                    >
                      <option value="Google Meet">Google Meet</option>
                      <option value="Normal Call">Normal Call</option>
                    </select>
                  </div>
                  {stepperForm.interview_mode === 'Google Meet' && (
                    <div>
                      <label className="block font-bold mb-1">Google Meet Link *</label>
                      <input
                        type="url"
                        value={stepperForm.interview_link}
                        onChange={(e) => setStepperForm({ ...stepperForm, interview_link: e.target.value })}
                        placeholder="https://meet.google.com/..."
                        className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block font-bold mb-1">Date *</label>
                    <input
                      type="date"
                      value={stepperForm.interview_date}
                      onChange={(e) => setStepperForm({ ...stepperForm, interview_date: e.target.value })}
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Time *</label>
                    <input
                      type="time"
                      value={stepperForm.interview_time}
                      onChange={(e) => setStepperForm({ ...stepperForm, interview_time: e.target.value })}
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Result</label>
                    <select
                      value={stepperForm.interview_result}
                      onChange={(e) => setStepperForm({ ...stepperForm, interview_result: e.target.value })}
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2 font-bold"
                    >
                      <option value="Pending">Pending / Scheduled</option>
                      <option value="Pass">Pass</option>
                      <option value="Fail">Fail</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Short Interview Notes</label>
                    <textarea
                      rows={2}
                      value={stepperForm.interview_notes}
                      onChange={(e) => setStepperForm({ ...stepperForm, interview_notes: e.target.value })}
                      placeholder="Short interview observations and feedback..."
                      className="w-full bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-xl p-2"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <button type="submit" className="px-4 py-2 rounded-xl bg-navy-950 dark:bg-gold-500 text-white dark:text-navy-950 font-extrabold cursor-pointer disabled:opacity-50">
                      {savingStep === 'interview' ? 'Saving...' : 'Save Short Interview'}
                    </button>
                  </div>
                </fieldset>
              </form>

              {/* FINAL ACTION */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-3">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">Final Decision</h4>
                {isAssignedToPlacement(detailCandidate) ? (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 text-emerald-800 dark:text-emerald-300 font-bold">
                    ✓ Status: Forwarded to Placement Coordinator ({detailCandidate.forwarded_to_name || detailCandidate.assignedCoordinatorName})
                  </div>
                ) : isCandidateRejected(detailCandidate) ? (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 text-rose-800 dark:text-rose-300 font-bold">
                    ✕ Status: Rejected — Reason: {detailCandidate.rejectionReason}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {readyToForward && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30">
                        <select
                          value={forwardCoordinatorId}
                          onChange={(e) => setForwardCoordinatorId(e.target.value)}
                          className="flex-1 bg-white dark:bg-navy-900 border border-purple-300 dark:border-purple-500/40 rounded-xl p-2 font-bold"
                        >
                          <option value="">Select Placement Coordinator...</option>
                          {coordinatorsList.map((coord) => (
                            <option key={coord.employeeId || coord.id} value={coord.employeeId || coord.id}>
                              {coord.name} ({coord.designation || 'Placement Coordinator'})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={savingStep === 'forward' || !forwardCoordinatorId}
                          onClick={handleForwardToCoordinator}
                          className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                        >
                          <Award className="w-4 h-4" />
                          {savingStep === 'forward' ? 'Forwarding...' : 'Send to Placement Coordinator'}
                        </button>
                      </div>
                    )}

                    <div className="space-y-2">
                      {!showRejectBox ? (
                        <button
                          type="button"
                          onClick={() => setShowRejectBox(true)}
                          className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <XCircle className="w-4 h-4" /> Reject Candidate
                        </button>
                      ) : (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 space-y-2">
                          <label className="block font-bold text-rose-800 dark:text-rose-300">Mandatory Rejection Reason *</label>
                          <textarea
                            rows={2}
                            value={rejectReasonInput}
                            onChange={(e) => setRejectReasonInput(e.target.value)}
                            placeholder="Enter reason for rejection..."
                            className="w-full bg-white dark:bg-navy-900 border border-rose-300 dark:border-rose-500/40 rounded-xl p-2"
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowRejectBox(false)} className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold cursor-pointer">
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingStep === 'reject'}
                              onClick={handleRejectCandidate}
                              className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              {savingStep === 'reject' ? 'Rejecting...' : 'Confirm Reject'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* STAGE HISTORY LOG */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                <h4 className="font-extrabold uppercase text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" /> Stage History Log ({(detailCandidate.stageHistory || []).length})
                </h4>
                {(detailCandidate.stageHistory || []).length === 0 ? (
                  <p className="text-slate-500">No stage updates recorded yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {detailCandidate.stageHistory.map((log) => (
                      <div key={log.id} className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 flex justify-between items-start gap-2">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{log.stage}: {log.status}</p>
                          {log.notes && <p className="text-[11px] text-slate-500">{log.notes}</p>}
                          <p className="text-[10px] text-slate-400">By {log.actorName} ({log.actorRole})</p>
                        </div>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
      {sendToPlacementModalNode}
      {deleteConfirmModalNode}
      {profileCandidateModalNode}
    </ScrollReveal>
  );
};
