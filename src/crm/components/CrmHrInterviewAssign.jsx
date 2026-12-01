import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useCrm } from '../context/CrmContext';
import {
  UserCheck, Search, RefreshCw, CheckCircle2, Clock, Briefcase,
  Mail, Phone, MapPin, Calendar, Users, X, AlertCircle, Eye, ArrowUpDown, Award, ArrowRight, ShieldCheck
} from 'lucide-react';

export const CrmHrInterviewAssign = () => {
  const { crmToken, currentRole, user, setCrmToken, isSuperAdmin, switchRole, setActiveModule } = useCrm();
  const [pendingList, setPendingList] = useState([]);
  const [assignedList, setAssignedList] = useState([]);
  const [placementReadyList, setPlacementReadyList] = useState([]);
  const [coordinators, setCoordinators] = useState([]);
  const [interviewers, setInterviewers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [banner, setBanner] = useState(null);

  const [viewTab, setViewTab] = useState('pending'); // 'pending' | 'assigned' | 'placement'
  const [searchQuery, setSearchQuery] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const [detailCandidate, setDetailCandidate] = useState(null);
  const [assignModalCandidate, setAssignModalCandidate] = useState(null);
  const [selectedInterviewerId, setSelectedInterviewerId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');
  const [loadingInterviewers, setLoadingInterviewers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Assign Completed Interview -> Placement Coordinator modal
  const [placementModalCandidate, setPlacementModalCandidate] = useState(null);
  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState('');
  const [placementRemarks, setPlacementRemarks] = useState('');
  const [submittingPlacement, setSubmittingPlacement] = useState(false);
  const [placementModalError, setPlacementModalError] = useState('');
  const [autoAssigningCandId, setAutoAssigningCandId] = useState('');

  const canJumpToPlacement = isSuperAdmin || ['Placement Coordinator', 'Super Admin', 'Admin'].includes(currentRole);
  const goToPlacementDashboard = useCallback(() => {
    if (['Placement Coordinator', 'Super Admin', 'Admin'].includes(currentRole)) {
      setActiveModule('plc-overview');
    } else if (isSuperAdmin) {
      switchRole('Placement Coordinator');
      setTimeout(() => setActiveModule('plc-overview'), 50);
    }
  }, [currentRole, isSuperAdmin, setActiveModule, switchRole]);

  const ensureToken = useCallback(async () => {
    if (crmToken) return crmToken;
    try {
      const res = await fetch('/api/crm/auth/preview-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole: currentRole || 'HR Lead',
          targetEmail: user?.email,
          employeeId: user?.employeeId || user?.id
        })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success && json.token) {
        setCrmToken?.(json.token);
        return json.token;
      }
    } catch (_) {}
    return '';
  }, [crmToken, currentRole, user, setCrmToken]);

  const loadQueue = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setErrorMsg('');
    try {
      const token = await ensureToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const [qRes, intRes, coordRes] = await Promise.all([
        fetch('/api/hr-lead/interview-assign/queue', { cache: 'no-store', headers }),
        fetch('/api/hr-lead/interview-assign/interviewers', { cache: 'no-store', headers }),
        fetch('/api/interview-placement/coordinators', { cache: 'no-store', headers })
      ]);
      const qJson = await qRes.json().catch(() => ({}));
      const intJson = await intRes.json().catch(() => ({}));
      const coordJson = await coordRes.json().catch(() => ({}));
      if (!qRes.ok || !qJson.success) {
        throw new Error(qJson.message || 'Failed to load Interview Assign queue.');
      }
      setPendingList(Array.isArray(qJson.pending) ? qJson.pending : []);
      setAssignedList(Array.isArray(qJson.assigned) ? qJson.assigned : []);
      setPlacementReadyList(
        Array.isArray(qJson.completedForPlacement)
          ? qJson.completedForPlacement
          : (Array.isArray(qJson.assigned) ? qJson.assigned : []).filter(
              (c) => c.latestInterviewResult === 'Selected' || c.interviewStatus === 'Completed'
            )
      );
      if (intRes.ok && intJson.success) {
        setInterviewers(Array.isArray(intJson.interviewers) ? intJson.interviewers : []);
      }
      if (coordRes.ok && coordJson.success) {
        setCoordinators(Array.isArray(coordJson.coordinators) ? coordJson.coordinators : []);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load Interview Assign queue.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [ensureToken]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    const onSync = () => loadQueue(true);
    window.addEventListener('focus', onSync);
    window.addEventListener('sir-interview-queue-updated', onSync);
    window.addEventListener('sir-tasks-updated', onSync);
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        onSync();
      }
    }, 45000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onSync);
      window.removeEventListener('sir-interview-queue-updated', onSync);
      window.removeEventListener('sir-tasks-updated', onSync);
    };
  }, [loadQueue]);

  const handleOpenAssignModal = async (candidate) => {
    setAssignModalCandidate(candidate);
    setSelectedInterviewerId('');
    setAssignRemarks('');
    setModalError('');
    setLoadingInterviewers(true);
    try {
      const token = await ensureToken();
      const res = await fetch('/api/hr-lead/interview-assign/interviewers', {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to load eligible interviewers.');
      }
      const list = Array.isArray(json.interviewers) ? json.interviewers : [];
      setInterviewers(list);
      if (list.length === 1) {
        setSelectedInterviewerId(list[0].employeeId || list[0].id);
      }
    } catch (err) {
      setModalError(err.message || 'Unable to load interviewers.');
    } finally {
      setLoadingInterviewers(false);
    }
  };

  const handleConfirmAssignment = async (e) => {
    e.preventDefault();
    if (!assignModalCandidate || !selectedInterviewerId || submitting) return;
    setSubmitting(true);
    setModalError('');
    try {
      const token = await ensureToken();
      const res = await fetch('/api/hr-lead/interview-assign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          candidateId: assignModalCandidate.candidateId,
          interviewerId: selectedInterviewerId,
          remarks: assignRemarks.trim()
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to assign interviewer.');
      }
      setAssignModalCandidate(null);
      await loadQueue(true);
      try {
        window.dispatchEvent(new CustomEvent('sir-interview-queue-updated'));
        localStorage.setItem('sir_interview_queue_updated_at', String(Date.now()));
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('sir_interview_queue');
          bc.postMessage({ type: 'assigned', ts: Date.now() });
          bc.close();
        }
      } catch (_) {}
      setBanner({ type: 'success', text: json.message || 'Interviewer assigned successfully.' });
      setTimeout(() => setBanner(null), 5000);
    } catch (err) {
      setModalError(err.message || 'Could not confirm interviewer assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAutoAssignPlacement = async (candidate) => {
    if (!candidate?.candidateId || autoAssigningCandId) return;
    setAutoAssigningCandId(candidate.candidateId);
    try {
      const token = await ensureToken();
      const res = await fetch(`/api/interview-placement/candidates/${encodeURIComponent(candidate.candidateId)}/assign`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-crm-role': currentRole || 'HR Lead',
          'x-crm-user': user?.name || 'HR Lead',
          'x-crm-employee-id': user?.employeeId || user?.id || '',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          autoAssignCoordinator: true,
          remarks: 'One-click automatic assignment to Placement Coordinator from Interview Assign'
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to automatically assign to Placement.' });
        return;
      }
      await loadQueue(true);
      try {
        window.dispatchEvent(new CustomEvent('sir-interview-queue-updated'));
      } catch (_) {}
      setBanner({
        type: 'success',
        text: `${candidate.name} automatically assigned to Placement Coordinator ${json.assignedCoordinatorName || ''} (${json.pipelineStage || 'Routed'}).`
      });
    } catch {
      setBanner({ type: 'error', text: 'Failed to automatically assign to Placement.' });
    } finally {
      setAutoAssigningCandId('');
    }
  };

  const handleOpenPlacementModal = (candidate) => {
    setPlacementModalCandidate(candidate);
    setPlacementModalError('');
    setPlacementRemarks('');
    const preselected =
      candidate.assignedCoordinatorId ||
      (coordinators[0] ? (coordinators[0].employeeId || coordinators[0].id) : '');
    setSelectedCoordinatorId(preselected);
  };

  const handleConfirmPlacementAssign = async (openDashboardAfter = false) => {
    if (!placementModalCandidate || !selectedCoordinatorId || submittingPlacement) return;
    setSubmittingPlacement(true);
    setPlacementModalError('');
    try {
      const token = await ensureToken();
      const coord = coordinators.find((x) => (x.employeeId || x.id) === selectedCoordinatorId);
      const res = await fetch(`/api/interview-placement/candidates/${encodeURIComponent(placementModalCandidate.candidateId)}/assign`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-crm-role': currentRole || 'HR Lead',
          'x-crm-user': user?.name || 'HR Lead',
          'x-crm-employee-id': user?.employeeId || user?.id || '',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          assignedCoordinatorId: coord?.employeeId || coord?.id || selectedCoordinatorId,
          assignedCoordinatorName: coord?.name || '',
          remarks: placementRemarks.trim()
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to assign candidate to Placement.');
      }
      setPlacementModalCandidate(null);
      await loadQueue(true);
      try {
        window.dispatchEvent(new CustomEvent('sir-interview-queue-updated'));
      } catch (_) {}
      setBanner({
        type: 'success',
        text: `${placementModalCandidate.name} assigned to Placement Coordinator ${coord?.name || ''} (${json.pipelineStage || 'Routed'}).`
      });
      if (openDashboardAfter && canJumpToPlacement) {
        goToPlacementDashboard();
      }
    } catch (err) {
      setPlacementModalError(err.message || 'Failed to assign candidate to Placement.');
    } finally {
      setSubmittingPlacement(false);
    }
  };

  const pendingPlacementList = useMemo(
    () => placementReadyList.filter((c) => !String(c.assignedCoordinatorId || '').trim() && !String(c.assignedCoordinatorName || '').trim()),
    [placementReadyList]
  );

  const activeSource =
    viewTab === 'pending'
      ? pendingList
      : viewTab === 'placement'
      ? pendingPlacementList
      : assignedList;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeSource.filter((item) => {
      if (jobTypeFilter !== 'all') {
        const jt = String(item.jobType || item.domesticOrInternational || '').toLowerCase();
        if (jobTypeFilter === 'job' && !jt.includes('job')) return false;
        if (jobTypeFilter === 'international' && !jt.includes('international')) return false;
        if (jobTypeFilter === 'domestic' && !jt.includes('domestic')) return false;
      }
      if (q) {
        const hay = [
          item.name,
          item.email,
          item.phone,
          item.jobTitle,
          item.referenceNumber,
          item.completedBy,
          item.assignedInterviewerName
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortOrder === 'name') return String(a.name || '').localeCompare(String(b.name || ''));
      if (sortOrder === 'oldest') return String(a.completedAt || '').localeCompare(String(b.completedAt || ''));
      return String(b.completedAt || '').localeCompare(String(a.completedAt || ''));
    });

    return list;
  }, [activeSource, jobTypeFilter, searchQuery, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <UserCheck className="w-6 h-6 text-amber-500" />
            <span>Interview Assign</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Review HR Operations completed enquiries and explicitly assign eligible Interviewers before candidates enter an Interviewer&apos;s Candidate Queue.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadQueue()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Pending Assignment</div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{pendingList.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Completed by HR Ops, hidden from Interviewers</div>
        </div>
        <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Assigned to Interviewers</div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{assignedList.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Active in assigned Interviewer queue</div>
        </div>
        <div
          onClick={() => { setViewTab('placement'); setCurrentPage(1); }}
          className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/50 cursor-pointer hover:border-purple-400 transition"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">Completed — Assign to Placement</div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{pendingPlacementList.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Interview finished • Route to Placement Dashboard</div>
        </div>
        <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/50">
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">Eligible Interviewers</div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{interviewers.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Active CRM Interviewer accounts</div>
        </div>
      </div>

      {banner && (
        <div className={`p-3.5 rounded-xl border text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
          banner.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
        }`}>
          <span>{banner.text}</span>
          <div className="flex items-center gap-3">
            {banner.type === 'success' && canJumpToPlacement && (
              <button
                type="button"
                onClick={goToPlacementDashboard}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
              >
                <span>Open Placement Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button type="button" onClick={() => setBanner(null)} className="underline cursor-pointer">Dismiss</button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl border bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => { setViewTab('pending'); setCurrentPage(1); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                viewTab === 'pending'
                  ? 'bg-amber-500 text-navy-950 shadow-xs'
                  : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Pending Assignment ({pendingList.length})
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('assigned'); setCurrentPage(1); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                viewTab === 'assigned'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Assigned ({assignedList.length})
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('placement'); setCurrentPage(1); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                viewTab === 'placement'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Completed — Assign Placement ({pendingPlacementList.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="Search candidate, job, ref..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <select
              value={jobTypeFilter}
              onChange={(e) => { setJobTypeFilter(e.target.value); setCurrentPage(1); }}
              className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
            >
              <option value="all">All Job Types</option>
              <option value="international">International</option>
              <option value="domestic">Domestic</option>
              <option value="job">Job Application</option>
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
            >
              <option value="newest">Newest Completed</option>
              <option value="oldest">Oldest Completed</option>
              <option value="name">Candidate Name A–Z</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-navy-950 text-slate-500 dark:text-slate-400 font-extrabold uppercase text-[10px] tracking-wider border-y border-slate-200 dark:border-navy-800">
              <tr>
                <th className="p-3">Candidate Name &amp; Contact</th>
                <th className="p-3">Job Type &amp; Title</th>
                <th className="p-3">Completed By / Date</th>
                <th className="p-3">Assignment Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">Loading completed enquiries...</td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-slate-400 space-y-2">
                    <Users className="w-9 h-9 mx-auto opacity-40 text-amber-500" />
                    <div className="font-bold text-sm text-slate-700 dark:text-slate-300">
                      {viewTab === 'pending'
                        ? 'No Completed Enquiries Awaiting Interview Assignment'
                        : 'No Assigned Interview Candidates Found'}
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      {viewTab === 'pending'
                        ? 'When HR Operations marks an enquiry as Completed, it will appear here for HR Lead review and interviewer assignment.'
                        : 'Assign an interviewer from the Pending Assignment tab to populate this list.'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((c) => (
                  <tr key={c.candidateId} className="hover:bg-slate-50/80 dark:hover:bg-navy-800/40 transition">
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3" />
                        <span>{c.email || '—'}</span>
                      </div>
                      {c.phone && (
                        <div className="text-[10px] text-slate-500 flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          <span>{c.phone}</span>
                        </div>
                      )}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 mb-1">
                        {c.jobType || 'International'}
                      </span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{c.jobTitle}</div>
                      <div className="text-[10px] text-slate-400">Ref: {c.referenceNumber}</div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{c.completedBy || 'HR Operations'}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        <span>{c.completedAt ? new Date(c.completedAt).toLocaleDateString() : '—'}</span>
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {c.assignmentStatus === 'Assigned' ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{c.latestInterviewResult ? `Interview: ${c.latestInterviewResult}` : 'Assigned'}</span>
                          </span>
                          <div className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                            Interviewer: {c.assignedInterviewerName}
                            {c.latestInterviewScore ? ` • ${c.latestInterviewScore}/5` : ''}
                          </div>
                          {c.assignedCoordinatorName && (
                            <div className="text-[10px] font-bold text-purple-700 dark:text-purple-300">
                              Placement: {c.assignedCoordinatorName}
                            </div>
                          )}
                          {c.latestInterviewResult === 'Selected' && c.verificationGate && (
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${
                              c.verificationGate.clearedForPlacement
                                ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-300'
                                : 'bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-300'
                            }`}>
                              {c.verificationGate.statusLabel}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200">
                          <Clock className="w-3 h-3" />
                          <span>Pending Assignment</span>
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setDetailCandidate(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-navy-700 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </button>
                      {c.assignmentStatus !== 'Assigned' && (
                        <button
                          type="button"
                          onClick={() => handleOpenAssignModal(c)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-navy-950 cursor-pointer shadow-xs"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Assign Interviewer</span>
                        </button>
                      )}
                      {(c.latestInterviewResult === 'Selected' || c.interviewStatus === 'Completed') && (
                        <button
                          type="button"
                          disabled={autoAssigningCandId === c.candidateId}
                          onClick={() => (c.assignedCoordinatorName ? handleOpenPlacementModal(c) : handleAutoAssignPlacement(c))}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shadow-xs disabled:opacity-60 ${
                            c.assignedCoordinatorName
                              ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                              : 'bg-purple-600 hover:bg-purple-500 text-white'
                          }`}
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>
                            {autoAssigningCandId === c.candidateId
                              ? 'Assigning...'
                              : c.assignedCoordinatorName
                              ? `Assigned (${c.assignedCoordinatorName.split(' ')[0]})`
                              : 'Assign to Placement'}
                          </span>
                        </button>
                      )}
                      {c.assignedCoordinatorName && canJumpToPlacement && (
                        <button
                          type="button"
                          onClick={goToPlacementDashboard}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-xs"
                          title="Open Placement Coordinator Dashboard"
                        >
                          <span>Placement Dashboard</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
            <span>Page {currentPage} of {totalPages} ({filteredRows.length} total)</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-navy-700 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-navy-700 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Candidate Details Modal */}
      {detailCandidate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white">{detailCandidate.name}</h3>
              <button type="button" onClick={() => setDetailCandidate(null)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-slate-400 block">Reference</span><strong>{detailCandidate.referenceNumber}</strong></div>
              <div><span className="text-slate-400 block">Job Type</span><strong>{detailCandidate.jobType}</strong></div>
              <div><span className="text-slate-400 block">Job Title</span><strong>{detailCandidate.jobTitle}</strong></div>
              <div><span className="text-slate-400 block">Location</span><strong>{detailCandidate.jobLocation}</strong></div>
              <div><span className="text-slate-400 block">Email</span><strong>{detailCandidate.email || '—'}</strong></div>
              <div><span className="text-slate-400 block">Phone</span><strong>{detailCandidate.phone || '—'}</strong></div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 text-xs text-slate-700 dark:text-slate-300">
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">HR Operations Remarks</span>
              {detailCandidate.hrRemarks || 'Completed by HR Operations.'}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDetailCandidate(null)} className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-navy-800 cursor-pointer">
                Close
              </button>
              {detailCandidate.assignmentStatus !== 'Assigned' && (
                <button
                  type="button"
                  onClick={() => {
                    const c = detailCandidate;
                    setDetailCandidate(null);
                    handleOpenAssignModal(c);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-navy-950 cursor-pointer"
                >
                  Assign Interviewer
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assign Interviewer Modal */}
      {assignModalCandidate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleConfirmAssignment} className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white">Assign Interviewer</h3>
              <button type="button" onClick={() => setAssignModalCandidate(null)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 text-xs space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">{assignModalCandidate.name}</div>
              <div className="text-slate-600 dark:text-slate-300">{assignModalCandidate.jobTitle} ({assignModalCandidate.jobType})</div>
              <div className="text-[10px] text-slate-500">Ref: {assignModalCandidate.referenceNumber}</div>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                {modalError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Select Eligible Interviewer</label>
              {loadingInterviewers ? (
                <div className="text-xs text-slate-400 py-2">Loading interviewers...</div>
              ) : interviewers.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-xs text-amber-800 dark:text-amber-200">
                  No active Interviewer accounts are currently available. Please ensure an active Interviewer exists in Employees.
                </div>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {interviewers.map((intv) => {
                    const idVal = intv.employeeId || intv.id;
                    const checked = selectedInterviewerId === idVal;
                    return (
                      <label
                        key={idVal}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/20'
                            : 'border-slate-200 dark:border-navy-800 hover:bg-slate-50 dark:hover:bg-navy-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="interviewerId"
                            value={idVal}
                            checked={checked}
                            onChange={() => setSelectedInterviewerId(idVal)}
                            className="accent-amber-500"
                          />
                          <div>
                            <div className="font-bold text-xs text-slate-900 dark:text-white">{intv.name}</div>
                            <div className="text-[10px] text-slate-500">{intv.designation} • {intv.department}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            {intv.status}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5">Queue: {intv.activeAssignedCount}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Assignment Instructions (Optional)</label>
              <textarea
                rows={2}
                value={assignRemarks}
                onChange={(e) => setAssignRemarks(e.target.value)}
                placeholder="Notes for the assigned interviewer..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignModalCandidate(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!selectedInterviewerId || submitting || interviewers.length === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-navy-950 cursor-pointer"
              >
                {submitting ? 'Assigning...' : 'Confirm Assignment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Completed Candidate -> Placement Coordinator Modal */}
      {placementModalCandidate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-purple-600" />
                <span>Assign to Placement</span>
              </h3>
              <button type="button" onClick={() => setPlacementModalCandidate(null)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/50 text-xs space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">{placementModalCandidate.name}</div>
              <div className="text-slate-600 dark:text-slate-300">
                {placementModalCandidate.jobTitle} • Result: <strong>{placementModalCandidate.latestInterviewResult || placementModalCandidate.interviewStatus}</strong>
                {placementModalCandidate.latestInterviewScore ? ` (${placementModalCandidate.latestInterviewScore}/5)` : ''}
              </div>
              {placementModalCandidate.verificationGate && (
                <div className={`text-[11px] font-bold pt-1 ${
                  placementModalCandidate.verificationGate.clearedForPlacement
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}>
                  Visa &amp; Verification: {placementModalCandidate.verificationGate.statusLabel}
                  {!placementModalCandidate.verificationGate.clearedForPlacement && (placementModalCandidate.verificationGate.blockers || []).length > 0 && (
                    <span className="block text-[10px] font-normal">
                      Pending before Offer/Submission: {placementModalCandidate.verificationGate.blockers.join('; ')}
                    </span>
                  )}
                </div>
              )}
            </div>

            {placementModalError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                {placementModalError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Select Placement Coordinator</label>
              {coordinators.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-xs text-amber-800 dark:text-amber-200">
                  No active Placement Coordinator accounts found.
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {coordinators.map((coord) => {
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
                            name="coordinatorId"
                            value={idVal}
                            checked={checked}
                            onChange={() => setSelectedCoordinatorId(idVal)}
                            className="accent-purple-600"
                          />
                          <div>
                            <div className="font-bold text-xs text-slate-900 dark:text-white">{coord.name}</div>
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

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Placement Handover Notes (Optional)</label>
              <textarea
                rows={2}
                value={placementRemarks}
                onChange={(e) => setPlacementRemarks(e.target.value)}
                placeholder="Notes for Placement Coordinator..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPlacementModalCandidate(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedCoordinatorId || submittingPlacement}
                onClick={() => handleConfirmPlacementAssign(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-50 cursor-pointer"
              >
                {submittingPlacement ? 'Assigning...' : 'Assign Only'}
              </button>
              {canJumpToPlacement && (
                <button
                  type="button"
                  disabled={!selectedCoordinatorId || submittingPlacement}
                  onClick={() => handleConfirmPlacementAssign(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white cursor-pointer"
                >
                  <span>{submittingPlacement ? 'Sending...' : 'Assign & Go to Placement Dashboard'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CrmHrInterviewAssign;
