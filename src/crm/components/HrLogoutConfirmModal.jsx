import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  FileText,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  X
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';

const formatTime12h = (hhmm) => {
  if (!hhmm || !String(hhmm).includes(':')) return hhmm || '—';
  const [hStr, mStr] = String(hhmm).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
};

const formatClockIso = (isoStr) => {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

const formatCountdown = (totalSeconds) => {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
};

export const HrLogoutConfirmModal = ({
  isOpen,
  isLoggingOut = false,
  onCancel,
  onConfirm
}) => {
  const { user, crmToken } = useCrm();
  const reportInputRef = useRef(null);

  const [mode, setMode] = useState('report'); // 'report' | 'already_submitted'
  const [loadingCtx, setLoadingCtx] = useState(false);
  const [ctxError, setCtxError] = useState('');
  const [reportCtx, setReportCtx] = useState(null);
  const [ctxLoadedAtMs, setCtxLoadedAtMs] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showMoreFields, setShowMoreFields] = useState(true);

  const [workCompleted, setWorkCompleted] = useState('');
  const [tasksCompleted, setTasksCompleted] = useState('');
  const [workInProgress, setWorkInProgress] = useState('');
  const [issuesBlockers, setIssuesBlockers] = useState('');
  const [plannedNextSteps, setPlannedNextSteps] = useState('');
  const [additionalRemarks, setAdditionalRemarks] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [reportSavedPendingCheckout, setReportSavedPendingCheckout] = useState(false);

  const buildAuthHeaders = () => {
    const headers = { 'Content-Type': 'application/json' };
    if (crmToken) headers.Authorization = `Bearer ${crmToken}`;
    if (user) {
      headers['x-user-data'] = JSON.stringify({
        id: user.id,
        employeeId: user.employeeId,
        email: user.email,
        role: user.role,
        name: user.name
      });
    }
    return headers;
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    setMode('report');
    setCtxError('');
    setSubmitError('');
    setValidationErrors({});
    setReportSavedPendingCheckout(false);
    setNowMs(Date.now());

    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isLoggingOut && !submitting) {
        e.preventDefault();
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    let cancelled = false;
    (async () => {
      setLoadingCtx(true);
      try {
        const res = await fetch('/api/hr-ops/daily-reports/me', {
          headers: buildAuthHeaders()
        });
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Unable to load shift and daily report details.');
        }
        setReportCtx(json.data);
        setCtxLoadedAtMs(Date.now());
        const existing = json.data?.existingReport;
        if (existing && existing.submissionStatus === 'SUBMITTED') {
          setWorkCompleted(existing.workCompleted || '');
          setTasksCompleted(existing.tasksCompleted || '');
          setWorkInProgress(existing.workInProgress || '');
          setIssuesBlockers(existing.issuesBlockers || '');
          setPlannedNextSteps(existing.plannedNextSteps || '');
          setAdditionalRemarks(existing.additionalRemarks || '');
          setMode('already_submitted');
        } else {
          setWorkCompleted('');
          setTasksCompleted('');
          setWorkInProgress('');
          setIssuesBlockers('');
          setPlannedNextSteps('');
          setAdditionalRemarks('');
          setMode('report');
          window.setTimeout(() => reportInputRef.current?.focus(), 60);
        }
      } catch (err) {
        if (!cancelled) {
          setCtxError(err.message || 'Failed to load shift & attendance details.');
        }
      } finally {
        if (!cancelled) setLoadingCtx(false);
      }
    })();

    return () => {
      cancelled = true;
      window.clearInterval(tick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const shiftInfo = reportCtx?.shift || null;
  const attendanceInfo = reportCtx?.attendance || null;
  const existingReport = reportCtx?.existingReport || null;
  const assignedTasks = reportCtx?.assignedTasks || [];

  const remainingSeconds = useMemo(() => {
    if (!shiftInfo?.shiftEndAtIso) return 0;
    const endMs = new Date(shiftInfo.shiftEndAtIso).getTime();
    if (!Number.isFinite(endMs)) return 0;
    return Math.max(0, Math.floor((endMs - nowMs) / 1000));
  }, [shiftInfo?.shiftEndAtIso, nowMs]);

  const isShiftFinished = shiftInfo ? remainingSeconds <= 0 : false;
  const hasSubmittedReport = Boolean(existingReport && existingReport.submissionStatus === 'SUBMITTED');

  const liveWorkedDisplay = useMemo(() => {
    if (!attendanceInfo?.checkInAt) return 'Not Checked In';
    const checkInLabel = formatClockIso(attendanceInfo.checkInAt);
    const baseMins = Math.max(0, Number(attendanceInfo.workingMinutes || 0));
    if (attendanceInfo.isCheckedIn && !attendanceInfo.hasCheckedOut) {
      const elapsedSec = Math.max(0, Math.floor((nowMs - ctxLoadedAtMs) / 1000));
      const totalSec = baseMins * 60 + elapsedSec;
      return `${checkInLabel} · ${formatCountdown(totalSec)}`;
    }
    const hrs = Math.floor(baseMins / 60);
    const mins = baseMins % 60;
    return `${checkInLabel} · ${hrs}h ${String(mins).padStart(2, '0')}m`;
  }, [attendanceInfo, nowMs, ctxLoadedAtMs]);

  const broadcastAttendanceUpdate = () => {
    try {
      localStorage.setItem('sir_attendance_updated_at', String(Date.now()));
      window.dispatchEvent(new CustomEvent('sir-attendance-updated', { detail: { source: 'daily-report-checkout' } }));
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('sir_attendance_updated');
        bc.postMessage({ source: 'daily-report-checkout', updatedAt: Date.now() });
        bc.close();
      }
    } catch (_) {}
  };

  const handleCheckoutWithExistingReport = async () => {
    if (submitting || isLoggingOut) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch('/api/hr-ops/daily-reports/submit-and-checkout', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ useExistingReport: true })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success || !json?.reportSaved || !json?.checkoutCompleted) {
        if (json?.reportSaved) setReportSavedPendingCheckout(true);
        throw new Error(json?.message || 'Failed to complete attendance checkout.');
      }
      broadcastAttendanceUpdate();
      onConfirm?.();
    } catch (err) {
      setSubmitError(err.message || 'Network error while completing checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReportAndLogout = async (e) => {
    e?.preventDefault?.();
    if (submitting || isLoggingOut) return;

    if (reportSavedPendingCheckout) {
      await handleCheckoutWithExistingReport();
      return;
    }

    const errs = {};
    if (!workCompleted.trim()) {
      errs.workCompleted = 'Please enter the work you completed today to submit & log out.';
    }

    if (Object.keys(errs).length > 0) {
      setValidationErrors(errs);
      setSubmitError('Please fill in what work you completed today.');
      return;
    }

    setValidationErrors({});
    setSubmitError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/hr-ops/daily-reports/submit-and-checkout', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          workCompleted: workCompleted.trim(),
          tasksCompleted: tasksCompleted.trim(),
          workInProgress: workInProgress.trim(),
          issuesBlockers: issuesBlockers.trim(),
          plannedNextSteps: plannedNextSteps.trim(),
          additionalRemarks: additionalRemarks.trim()
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success || !json?.reportSaved || !json?.checkoutCompleted) {
        if (json?.errors) setValidationErrors(json.errors);
        if (json?.reportSaved && !json?.checkoutCompleted) {
          setReportSavedPendingCheckout(true);
        }
        throw new Error(json?.message || 'Could not submit daily report and complete checkout.');
      }

      broadcastAttendanceUpdate();
      onConfirm?.();
    } catch (err) {
      setSubmitError(err.message || 'Network error. Your entered report data has been preserved.');
    } finally {
      setSubmitting(false);
    }
  };

  const appendTaskToField = (title) => {
    setTasksCompleted((prev) => (prev ? `${prev}, ${title}` : title));
  };

  if (!isOpen) return null;

  const busy = isLoggingOut || submitting;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/65 dark:bg-navy-950/85 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto"
      role="presentation"
      data-testid="hr-logout-confirm-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hr-logout-confirm-title"
        data-testid="hr-logout-confirm-modal"
        className="w-full max-w-2xl rounded-3xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-gold-500/30 shadow-2xl p-6 space-y-5 text-left my-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-amber-100 dark:bg-gold-500/20 border border-amber-300 dark:border-gold-500/30 text-amber-700 dark:text-gold-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="hr-logout-confirm-title"
                className="font-serif text-lg font-bold text-slate-900 dark:text-white leading-snug"
              >
                {mode === 'already_submitted' ? 'Daily Report Submitted — Ready to Logout' : 'End-of-Day Work Report & Logout'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {mode === 'already_submitted'
                  ? 'Your report for today is saved and visible to Super Admin. Confirm to check out and log out.'
                  : 'Enter your work summary for today. Submitting automatically saves your report to Super Admin, completes checkout, and logs you out.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => !busy && onCancel?.()}
            aria-label="Close logout dialog"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-navy-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Shift & Worked Hours Summary Strip */}
        {!loadingCtx && !ctxError && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-white/10 p-3.5 text-[11px]">
            <div>
              <span className="text-slate-400 block">Employee</span>
              <span className="font-bold text-slate-900 dark:text-white truncate block">
                {reportCtx?.employee?.name || user?.name}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Report Date</span>
              <span className="font-bold text-slate-900 dark:text-white">{reportCtx?.reportDate || 'Today'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Shift Status</span>
              <span className={`font-bold tabular-nums ${isShiftFinished ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {isShiftFinished ? 'Shift Finished' : `${formatCountdown(remainingSeconds)} left`}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Check-In / Worked</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {liveWorkedDisplay}
              </span>
            </div>
          </div>
        )}

        {loadingCtx ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading shift, attendance &amp; work report details...</span>
          </div>
        ) : ctxError ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {ctxError}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => onCancel?.()}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Continue Working
              </button>
              <button
                type="button"
                onClick={() => onConfirm?.()}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white cursor-pointer"
              >
                Force Logout
              </button>
            </div>
          </div>
        ) : mode === 'already_submitted' && hasSubmittedReport ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" /> Report Already Submitted for {reportCtx?.reportDate}
                </span>
                <button
                  type="button"
                  onClick={() => setMode('report')}
                  className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-gold-400 hover:underline cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Report
                </button>
              </div>
              <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line">{existingReport.workCompleted}</p>
            </div>

            {submitError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 text-xs text-rose-700 dark:text-rose-300">
                {submitError}
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => !busy && onCancel?.()}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-navy-700 bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Continue Working
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCheckoutWithExistingReport}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 shadow-sm cursor-pointer"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
                <span>{submitting ? 'Logging Out...' : 'Checkout & Logout'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitReportAndLogout} className="space-y-4">
            {assignedTasks.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3 bg-slate-50/70 dark:bg-navy-950/50 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5 text-amber-500" /> Assigned Tasks (Click to add)</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {assignedTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => appendTaskToField(t.title)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-400 cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-amber-500" /> {t.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  What Work Did You Complete Today? <span className="text-rose-500">*</span>
                </label>
                <textarea
                  ref={reportInputRef}
                  rows={3}
                  value={workCompleted}
                  onChange={(e) => setWorkCompleted(e.target.value)}
                  disabled={reportSavedPendingCheckout || busy}
                  placeholder="Describe the candidates screened, interviews conducted, calls, or tasks completed today..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-navy-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
                {validationErrors.workCompleted && (
                  <p className="text-[11px] text-rose-500 mt-1 font-semibold">{validationErrors.workCompleted}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Detailed Breakdown (Optional)
                </span>
                <button
                  type="button"
                  onClick={() => setShowMoreFields((prev) => !prev)}
                  className="text-[11px] font-bold text-amber-700 dark:text-gold-400 hover:underline cursor-pointer"
                >
                  {showMoreFields ? 'Hide Extra Fields' : 'Show Extra Fields'}
                </button>
              </div>

              {showMoreFields && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tasks Completed</label>
                    <textarea
                      rows={2}
                      value={tasksCompleted}
                      onChange={(e) => setTasksCompleted(e.target.value)}
                      disabled={reportSavedPendingCheckout || busy}
                      placeholder="Key tasks or candidate IDs..."
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-navy-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Work in Progress</label>
                    <textarea
                      rows={2}
                      value={workInProgress}
                      onChange={(e) => setWorkInProgress(e.target.value)}
                      disabled={reportSavedPendingCheckout || busy}
                      placeholder="Pending items for tomorrow..."
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-navy-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Planned Next Steps</label>
                    <input
                      type="text"
                      value={plannedNextSteps}
                      onChange={(e) => setPlannedNextSteps(e.target.value)}
                      disabled={reportSavedPendingCheckout || busy}
                      placeholder="Tomorrow's top priorities..."
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-navy-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Issues / Remarks</label>
                    <input
                      type="text"
                      value={issuesBlockers || additionalRemarks}
                      onChange={(e) => setIssuesBlockers(e.target.value)}
                      disabled={reportSavedPendingCheckout || busy}
                      placeholder="Any blockers or handover note..."
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-navy-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {submitError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                {submitError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                disabled={busy}
                onClick={() => !busy && onCancel?.()}
                data-testid="hr-logout-cancel-btn"
                className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-navy-700 bg-slate-100 hover:bg-slate-200 dark:bg-navy-950 dark:hover:bg-navy-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Continue Working
              </button>
              <button
                type="submit"
                disabled={busy}
                data-testid="hr-submit-report-logout-btn"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 border border-rose-400/40 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : reportSavedPendingCheckout ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>
                  {submitting
                    ? 'Saving Report & Logging Out...'
                    : reportSavedPendingCheckout
                      ? 'Retry Checkout & Logout'
                      : 'Submit Report & Logout'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default HrLogoutConfirmModal;
