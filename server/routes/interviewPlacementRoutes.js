/**
 * Interview Management & Placement Coordinator Routes
 *
 * Integrates with existing candidates, candidate_profiles, candidate_applications,
 * candidate_documents, candidate_verifications, jobs, employees, and interviews tables.
 * Uses standard SQL compatible with PostgreSQL (Supabase) and SQLite.
 */

import { verifyCrmSessionToken } from './attendanceRoutes.js';
import { promoteCompletedEnquiryToInterviewQueue } from '../services/hrCandidateService.js';
import {
  ensureVisaVerificationTables,
  computePlacementClearanceFromRecords,
  evaluateCandidatePlacementClearance,
  ensureSelectedCandidateVisaCase
} from '../services/visaVerificationService.js';
import { safeSendMail } from '../services/emailGateway.js';

export const PIPELINE_STAGES_ORDER = [
  'HR Operations Approved',
  'Interview Pending',
  'Interview Scheduled',
  'Interview Completed',
  'Interview Selected',
  'Placement Coordinator Review',
  'Approved for Company Submission',
  'Submitted to Employer',
  'Employer Interview',
  'Employer Selected',
  'Offer Released',
  'Joining Pending',
  'Successfully Placed'
];

const ensureTables = async (db) => {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS recruitment_pipeline_records (
      candidateId TEXT PRIMARY KEY,
      applicationId TEXT,
      jobId TEXT,
      jobTitle TEXT,
      companyName TEXT,
      jobLocation TEXT,
      jobCategory TEXT,
      pipelineStage TEXT NOT NULL DEFAULT 'HR Operations Approved',
      hrApprovedAt TEXT,
      hrApprovedBy TEXT,
      hrScreeningResult TEXT DEFAULT 'Approved & Eligible',
      hrCandidateInterest TEXT DEFAULT 'Confirmed',
      hrRemarks TEXT,
      hrEligibility TEXT DEFAULT 'Eligible',
      docVerificationStatus TEXT DEFAULT 'Verified',
      assignedInterviewerId TEXT,
      assignedInterviewerName TEXT,
      interviewStatus TEXT DEFAULT 'Pending',
      latestInterviewResult TEXT,
      latestInterviewScore REAL,
      assignedCoordinatorId TEXT,
      assignedCoordinatorName TEXT,
      placementDecision TEXT,
      placementRemarks TEXT,
      placementDecidedBy TEXT,
      placementDecidedAt TEXT,
      finalPlacementStatus TEXT DEFAULT 'Placement In Progress',
      rejectionReason TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS interview_rounds (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      jobId TEXT,
      jobTitle TEXT,
      companyName TEXT,
      roundNumber INTEGER DEFAULT 1,
      roundName TEXT DEFAULT 'Round 1',
      interviewerId TEXT,
      interviewerName TEXT,
      interviewDate TEXT,
      interviewTime TEXT,
      interviewMode TEXT DEFAULT 'Online',
      meetingLink TEXT,
      officeLocation TEXT,
      instructions TEXT,
      status TEXT DEFAULT 'Scheduled',
      scoreCommunication INTEGER,
      scoreTechnical INTEGER,
      scoreJobKnowledge INTEGER,
      scoreExperience INTEGER,
      scoreProblemSolving INTEGER,
      scoreConfidence INTEGER,
      scoreOverall INTEGER,
      averageScore REAL,
      strengths TEXT,
      areasOfImprovement TEXT,
      interviewerRemarks TEXT,
      finalRecommendation TEXT,
      evaluatedBy TEXT,
      evaluatedAt TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS employer_submissions (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      companyName TEXT NOT NULL,
      employerContactName TEXT,
      employerEmail TEXT,
      jobTitle TEXT NOT NULL,
      jobLocation TEXT,
      proposedSalary TEXT,
      submissionDate TEXT,
      submissionRemarks TEXT,
      consentRecorded INTEGER DEFAULT 1,
      status TEXT DEFAULT 'Submitted',
      submittedBy TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS employer_interviews (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      submissionId TEXT,
      companyName TEXT NOT NULL,
      jobRole TEXT NOT NULL,
      interviewRound TEXT DEFAULT 'Round 1',
      employerInterviewer TEXT,
      interviewDate TEXT,
      interviewTime TEXT,
      interviewMode TEXT DEFAULT 'Online',
      meetingLink TEXT,
      instructions TEXT,
      feedback TEXT DEFAULT 'Awaiting Feedback',
      feedbackNotes TEXT,
      nextInterviewDate TEXT,
      createdBy TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS placement_offers (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      submissionId TEXT,
      offeredJobRole TEXT NOT NULL,
      companyName TEXT NOT NULL,
      salary TEXT,
      currency TEXT DEFAULT 'AED',
      benefits TEXT,
      offerReleaseDate TEXT,
      offerExpiryDate TEXT,
      joiningDate TEXT,
      offerLetterRef TEXT,
      candidateAcceptance TEXT DEFAULT 'Pending',
      offerStatus TEXT DEFAULT 'Pending',
      finalPlacementStatus TEXT DEFAULT 'Placement In Progress',
      joiningConfirmedAt TEXT,
      createdBy TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recruitment_activity_logs (
      id TEXT PRIMARY KEY,
      candidateId TEXT,
      candidateName TEXT,
      employeeName TEXT,
      employeeRole TEXT,
      action TEXT NOT NULL,
      previousStatus TEXT,
      newStatus TEXT,
      remarks TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recruitment_notifications (
      id TEXT PRIMARY KEY,
      candidateId TEXT,
      candidateName TEXT,
      targetRole TEXT DEFAULT 'All',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'workflow',
      isRead INTEGER DEFAULT 0,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS interviewer_stage_logs (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      stage TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT,
      actorId TEXT,
      actorName TEXT,
      actorRole TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS interviewer_documents (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      stage TEXT NOT NULL,
      docName TEXT NOT NULL,
      fileData TEXT,
      mimeType TEXT,
      fileSize INTEGER DEFAULT 0,
      uploadedBy TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS placement_companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS placement_stage_logs (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      stage TEXT NOT NULL,
      status TEXT NOT NULL,
      remarks TEXT,
      actorId TEXT,
      actorName TEXT,
      actorRole TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS placement_email_logs (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      candidateName TEXT,
      companyName TEXT,
      to_email TEXT NOT NULL,
      subject TEXT,
      status TEXT NOT NULL,
      error TEXT,
      sent_at TEXT,
      sent_by TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS company_interviews (
      id TEXT PRIMARY KEY,
      candidateId TEXT NOT NULL,
      companyName TEXT,
      jobTitle TEXT,
      interviewDate TEXT,
      interviewTime TEXT,
      interviewMode TEXT DEFAULT 'Online',
      meetingLink TEXT,
      venue TEXT,
      companyContact TEXT,
      notes TEXT,
      status TEXT DEFAULT 'Scheduled',
      createdBy TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const pipelineAlterCols = [
    ['application_confirmed', 'INTEGER DEFAULT 0'],
    ['confirmed_at', 'TEXT'],
    ['background_status', "TEXT DEFAULT 'Pending'"],
    ['background_notes', 'TEXT'],
    ['background_doc_url', 'TEXT'],
    ['background_doc_name', 'TEXT'],
    ['background_updated_at', 'TEXT'],
    ['visa_status', "TEXT DEFAULT 'Pending'"],
    ['visa_type', 'TEXT'],
    ['visa_expiry_date', 'TEXT'],
    ['visa_notes', 'TEXT'],
    ['visa_doc_url', 'TEXT'],
    ['visa_doc_name', 'TEXT'],
    ['visa_updated_at', 'TEXT'],
    ['interview_mode', 'TEXT'],
    ['interview_link', 'TEXT'],
    ['interview_date', 'TEXT'],
    ['interview_time', 'TEXT'],
    ['interview_notes', 'TEXT'],
    ['interview_result', 'TEXT'],
    ['interview_score', 'REAL'],
    ['interview_completed_at', 'TEXT'],
    ['notes', 'TEXT'],
    ['forwarded_to', 'TEXT'],
    ['forwarded_to_name', 'TEXT'],
    ['forwarded_at', 'TEXT'],
    ['rejected_at', 'TEXT'],
    ['interviewer_status', "TEXT DEFAULT 'Assigned'"],
    ['assigned_at', 'TEXT'],
    ['company_id', 'TEXT'],
    ['sent_company_name', 'TEXT'],
    ['sent_company_email', 'TEXT'],
    ['sent_date', 'TEXT'],
    ['sent_message', 'TEXT'],
    ['company_response', 'TEXT'],
    ['response_date', 'TEXT'],
    ['company_remarks', 'TEXT'],
    ['placement_status', "TEXT DEFAULT 'New'"]
  ];
  for (const [colName, colDef] of pipelineAlterCols) {
    try {
      await db.exec(`ALTER TABLE recruitment_pipeline_records ADD COLUMN ${colName} ${colDef}`);
    } catch (_) {
      // Column already exists
    }
  }

  const offerAlterCols = [
    ['offer_letter_url', 'TEXT'],
    ['offer_letter_name', 'TEXT'],
    ['offer_letter_data', 'TEXT'],
    ['offer_letter_mime', 'TEXT'],
    ['accepted_at', 'TEXT'],
    ['declined_at', 'TEXT'],
    ['remarks', 'TEXT']
  ];
  for (const [colName, colDef] of offerAlterCols) {
    try {
      await db.exec(`ALTER TABLE placement_offers ADD COLUMN ${colName} ${colDef}`);
    } catch (_) {
      // Column already exists
    }
  }

  // Idempotent migration: map existing sent-candidate interview_rounds into single-stage company_interviews without touching interview_rounds
  try {
    const [existingCompInts, sentPipes, existingRounds] = await Promise.all([
      db.all('SELECT candidateId FROM company_interviews').catch(() => []),
      db.all("SELECT candidateId, sent_company_name, companyName, jobTitle, interviewStatus, placement_status FROM recruitment_pipeline_records WHERE (sent_date IS NOT NULL AND sent_date != '') OR (sent_company_name IS NOT NULL AND sent_company_name != '') OR pipelineStage = 'Submitted to Employer'").catch(() => []),
      db.all('SELECT * FROM interview_rounds ORDER BY roundNumber DESC, updatedAt DESC, createdAt DESC').catch(() => [])
    ]);
    const hasCompInt = new Set((existingCompInts || []).map((r) => r.candidateId));
    const mapOldStatus = (s) => {
      const raw = String(s || '').trim().toLowerCase();
      if (raw === 'completed' || raw === 'feedback pending') return 'Completed';
      if (raw === 'cancelled') return 'Cancelled';
      if (raw === 'no show' || raw === 'candidate no-show') return 'No Show';
      return 'Scheduled';
    };
    for (const p of sentPipes || []) {
      if (!p.candidateId || hasCompInt.has(p.candidateId)) continue;
      const latestRound = (existingRounds || []).find((r) => r.candidateId === p.candidateId && !r.finalRecommendation)
        || (existingRounds || []).find((r) => r.candidateId === p.candidateId);
      if (!latestRound) continue;
      const nowIso = new Date().toISOString();
      const mappedStatus = mapOldStatus(latestRound.status || p.interviewStatus);
      const mappedMode = latestRound.interviewMode === 'Offline' ? 'Onsite' : (latestRound.interviewMode || 'Online');
      await db.run(
        `INSERT INTO company_interviews (
          id, candidateId, companyName, jobTitle, interviewDate, interviewTime, interviewMode,
          meetingLink, venue, companyContact, notes, status, createdBy, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `CI-${p.candidateId}`,
          p.candidateId,
          p.sent_company_name || latestRound.companyName || p.companyName || '',
          latestRound.jobTitle || p.jobTitle || '',
          latestRound.interviewDate || '',
          latestRound.interviewTime || '',
          mappedMode,
          latestRound.meetingLink || '',
          latestRound.officeLocation || '',
          '',
          latestRound.instructions || '',
          mappedStatus,
          'Migration',
          latestRound.createdAt || nowIso,
          latestRound.updatedAt || nowIso
        ]
      ).catch(() => {});
      hasCompInt.add(p.candidateId);
    }

    // One-time idempotent data-consistency migration:
    // If a candidate already has Result/Offer/Joined status, ensure Company Interview status is 'Completed' (never 'Scheduled')
    const [allCompInts, allPipeForSync, allOffersForSync] = await Promise.all([
      db.all('SELECT * FROM company_interviews').catch(() => []),
      db.all('SELECT candidateId, placement_status, pipelineStage, company_response, interviewStatus FROM recruitment_pipeline_records').catch(() => []),
      db.all('SELECT candidateId, offerStatus FROM placement_offers').catch(() => [])
    ]);
    const offerByCandSync = new Map();
    for (const o of allOffersForSync || []) {
      if (o.candidateId && !offerByCandSync.has(o.candidateId)) offerByCandSync.set(o.candidateId, o);
    }
    const compIntByCandSync = new Map();
    for (const ci of allCompInts || []) {
      if (ci.candidateId && !compIntByCandSync.has(ci.candidateId)) compIntByCandSync.set(ci.candidateId, ci);
    }
    const postInterviewStages = new Set(['Selected', 'Rejected', 'On Hold', 'Employer Selected', 'Employer Rejected', 'Employer On Hold', 'Offer Released', 'Offer Accepted', 'Offer Declined', 'Joined']);
    for (const pr of allPipeForSync || []) {
      const hasOffer = offerByCandSync.has(pr.candidateId);
      const isPostInterview =
        hasOffer ||
        postInterviewStages.has(pr.placement_status) ||
        postInterviewStages.has(pr.pipelineStage) ||
        ['Selected', 'Rejected', 'On Hold'].includes(pr.company_response);
      if (!isPostInterview) continue;
      const ci = compIntByCandSync.get(pr.candidateId);
      const ciNeedsSync = ci && ci.status !== 'Completed';
      const pipeNeedsSync = pr.interviewStatus && pr.interviewStatus !== 'Completed';
      if (ciNeedsSync || pipeNeedsSync) {
        const nowIso = new Date().toISOString();
        const prevStatus = ci?.status || pr.interviewStatus || 'Scheduled';
        if (ciNeedsSync) {
          await db.run('UPDATE company_interviews SET status = ?, updatedAt = ? WHERE id = ?', ['Completed', nowIso, ci.id]).catch(() => {});
        }
        if (pipeNeedsSync) {
          await db.run('UPDATE recruitment_pipeline_records SET interviewStatus = ?, updatedAt = ? WHERE candidateId = ?', ['Completed', nowIso, pr.candidateId]).catch(() => {});
        }
        await db.run(
          `INSERT INTO placement_stage_logs (id, candidateId, stage, status, remarks, actorId, actorName, actorRole, createdAt)
           VALUES (?, ?, 'Company Interview', 'Completed', ?, 'SYSTEM', 'Data Migration', 'System', ?)`,
          [`PSL-MIG-${pr.candidateId}-${Date.now()}`, pr.candidateId, `Synced inconsistent interview status from "${prevStatus}" to "Completed" to match placement status.`, nowIso]
        ).catch(() => {});
      }
    }
  } catch (_) {
    // Non-fatal migration guard
  }
};

const addActivityAndNotify = async (db, {
  candidateId,
  candidateName,
  employeeName = 'CRM User',
  employeeRole = 'Super Admin',
  action,
  previousStatus = '',
  newStatus = '',
  remarks = '',
  notifyTitle,
  notifyMessage,
  targetRole = 'All'
}) => {
  const now = new Date().toISOString();
  const actId = `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  await db.run(
    `INSERT INTO recruitment_activity_logs (id, candidateId, candidateName, employeeName, employeeRole, action, previousStatus, newStatus, remarks, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [actId, candidateId || '', candidateName || '', employeeName, employeeRole, action, previousStatus, newStatus, remarks, now]
  );

  if (notifyTitle && notifyMessage) {
    const notifId = `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await db.run(
      `INSERT INTO recruitment_notifications (id, candidateId, candidateName, targetRole, title, message, type, isRead, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, 'workflow', 0, ?)`,
      [notifId, candidateId || '', candidateName || '', targetRole, notifyTitle, notifyMessage, now]
    );
  }
};

const getActor = (req) => ({
  employeeId: req.workflowActor?.employeeId || req.body?.employeeId || req.headers['x-crm-employee-id'] || '',
  employeeName: req.workflowActor?.name || req.body?.employeeName || req.headers['x-crm-user'] || 'CRM User',
  employeeRole: req.workflowActor?.role || req.body?.employeeRole || req.headers['x-crm-role'] || 'Super Admin',
  employeeEmail: req.workflowActor?.email || req.body?.employeeEmail || req.headers['x-crm-email'] || ''
});

const normalizeMatchStr = (v) => String(v || '').trim().toLowerCase();

const matchesActorPerson = (recordId, recordName, actor) => {
  const recId = normalizeMatchStr(recordId);
  const recName = normalizeMatchStr(recordName);
  const actId = normalizeMatchStr(actor.employeeId);
  const actName = normalizeMatchStr(actor.employeeName);
  const actAltId = normalizeMatchStr(actor.id);
  if (!recId && !recName) return false;
  if (recId && (recId === actId || (actAltId && recId === actAltId))) return true;
  if (recName && actName && recName === actName) return true;
  return false;
};

const PLACEMENT_ROUTED_STAGES = new Set([
  'Visa & Verification Pending',
  'Selection Confirmed',
  'Approved for Company Submission',
  'Submitted to Employer',
  'Employer Interview',
  'Employer Selected',
  'Offer Processing',
  'Offer Released',
  'Offer Accepted',
  'Offer Declined',
  'Joining Pending',
  'Joined',
  'Placement Completed',
  'Successfully Placed'
]);

const isCandidateRoutedToPlacement = (record) => {
  if (!record) return false;
  return (
    normalizeMatchStr(record.latestInterviewResult) === 'selected' ||
    PLACEMENT_ROUTED_STAGES.has(record.pipelineStage) ||
    PLACEMENT_ROUTED_STAGES.has(record.finalPlacementStatus)
  );
};

const hasAssignedCoordinator = (record) =>
  Boolean(String(record?.assignedCoordinatorId || '').trim() || String(record?.assignedCoordinatorName || '').trim());

const canCoordinatorManageCandidate = (existing, actor) => {
  if (!existing) return true;
  if (!hasAssignedCoordinator(existing)) {
    return isCandidateRoutedToPlacement(existing);
  }
  return matchesActorPerson(existing.assignedCoordinatorId, existing.assignedCoordinatorName, actor);
};

const resolveDefaultPlacementCoordinator = async (db) => {
  const [emps, rows] = await Promise.all([
    db.all('SELECT id, employeeId, name, role, status FROM employees').catch(() => []),
    db.all('SELECT assignedCoordinatorId, assignedCoordinatorName, pipelineStage FROM recruitment_pipeline_records').catch(() => [])
  ]);
  const coords = (emps || []).filter(
    (e) => e.role === 'Placement Coordinator' && String(e.status || 'Active').toLowerCase() !== 'inactive'
  );
  if (coords.length === 0) return null;
  const ranked = coords
    .map((emp) => {
      const empId = emp.employeeId || emp.id || '';
      const count = (rows || []).filter(
        (r) =>
          matchesActorPerson(r.assignedCoordinatorId, r.assignedCoordinatorName, {
            id: emp.id,
            employeeId: empId,
            employeeName: emp.name
          }) && !['Joined', 'Placement Completed', 'Successfully Placed', 'Rejected'].includes(r.pipelineStage)
      ).length;
      return { id: empId, name: emp.name, count };
    })
    .sort((a, b) => a.count - b.count);
  return ranked[0];
};

const CANONICAL_CRM_ROLES = [
  'Super Admin',
  'Admin',
  'HR Lead',
  'HR Operations',
  'Recruiter',
  'Placement Coordinator',
  'Interviewer'
];

const normalizeRoleName = (role) => {
  const raw = String(role || '').trim();
  if (!raw) return '';
  const lower = raw.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  const exact = CANONICAL_CRM_ROLES.find((r) => r.toLowerCase() === lower);
  return exact || raw;
};

/**
 * Resolve authenticated CRM actor from Bearer token (preferred) or verified employee lookup.
 */
const resolveWorkflowActor = async (req, db) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = token ? verifyCrmSessionToken(token) : null;
  const allEmps = await db.all('SELECT * FROM employees').catch(() => []);
  const headerRole = normalizeRoleName(req.headers['x-crm-role'] || req.query?.role || '');

  if (decoded && (decoded.employeeId || decoded.id || decoded.email)) {
    const matched = (allEmps || []).find(
      (e) =>
        (decoded.employeeId && e.employeeId === decoded.employeeId) ||
        (decoded.id && e.id === decoded.id) ||
        (decoded.email && normalizeMatchStr(e.email) === normalizeMatchStr(decoded.email))
    );
    const tokenRole = normalizeRoleName(decoded.role);
    const dbRole = normalizeRoleName(matched?.role);
    const baseRole = tokenRole || dbRole;
    const isAdminActor = baseRole === 'Super Admin' || baseRole === 'Admin';
    const effectiveRole = isAdminActor && headerRole && CANONICAL_CRM_ROLES.includes(headerRole)
      ? headerRole
      : baseRole;
    if (matched) {
      return {
        id: matched.id,
        employeeId: matched.employeeId || matched.id,
        name: matched.name,
        email: matched.email,
        role: effectiveRole,
        verified: true
      };
    }
    return {
      id: decoded.id || '',
      employeeId: decoded.employeeId || decoded.id || '',
      name: decoded.name || decoded.email || 'CRM User',
      email: decoded.email || '',
      role: effectiveRole,
      verified: true
    };
  }

  const headerEmpId = String(req.headers['x-crm-employee-id'] || req.query?.employeeId || '').trim();
  const headerUser = String(req.headers['x-crm-user'] || req.query?.employeeName || '').trim();
  const headerEmail = String(req.headers['x-crm-email'] || req.query?.employeeEmail || '').trim();

  if (headerEmpId || headerEmail || headerUser) {
    const matched = (allEmps || []).find(
      (e) =>
        (headerEmpId && (e.employeeId === headerEmpId || e.id === headerEmpId)) ||
        (headerEmail && normalizeMatchStr(e.email) === normalizeMatchStr(headerEmail)) ||
        (headerUser && normalizeMatchStr(e.name) === normalizeMatchStr(headerUser))
    );
    const matchedRole = normalizeRoleName(matched?.role);
    if (matched && (!headerRole || matchedRole === headerRole)) {
      return {
        id: matched.id,
        employeeId: matched.employeeId || matched.id,
        name: matched.name,
        email: matched.email,
        role: matchedRole,
        verified: false
      };
    }
  }

  return {
    id: '',
    employeeId: headerEmpId,
    name: headerUser || 'CRM User',
    email: headerEmail,
    role: headerRole || '',
    verified: false
  };
};

const POST_CONFIRM_STAGES = new Set([
  'Application Confirmed',
  'Background Pending',
  'Background Verified',
  'Background Failed',
  'Visa Pending',
  'Visa Cleared',
  'Visa Failed',
  'Interview Scheduled',
  'Interview Completed',
  'Short Interview Scheduled',
  'Short Interview Passed',
  'Short Interview Failed',
  'Next Round Recommended',
  'Placement Coordinator Review',
  'Submitted to Employer',
  'Selected',
  'Offer Released',
  'Joined',
  'Rejected'
]);

const POST_BGV_VERIFIED_STAGES = new Set([
  'Background Verified',
  'Visa Pending',
  'Visa Cleared',
  'Visa Failed',
  'Interview Scheduled',
  'Interview Completed',
  'Short Interview Scheduled',
  'Short Interview Passed',
  'Short Interview Failed',
  'Placement Coordinator Review',
  'Submitted to Employer',
  'Selected',
  'Offer Released',
  'Joined'
]);

const POST_VISA_CLEARED_STAGES = new Set([
  'Visa Cleared',
  'Interview Scheduled',
  'Interview Completed',
  'Short Interview Scheduled',
  'Short Interview Passed',
  'Short Interview Failed',
  'Placement Coordinator Review',
  'Submitted to Employer',
  'Selected',
  'Offer Released',
  'Joined'
]);

const resolveWorkflowStateFromSources = ({
  pr = {},
  verificationGate = {},
  matchedVisaCase = null,
  matchedBgvRecord = null,
  matchedInterview = null,
  isDomestic = false
}) => {
  const stageStr = String(pr.pipelineStage || '').trim();
  const docStatStr = String(pr.docVerificationStatus || '').trim();
  const appConfirmed = Boolean(
    Number(pr.application_confirmed || 0) === 1 ||
    Boolean(pr.confirmed_at) ||
    POST_CONFIRM_STAGES.has(stageStr)
  );

  // Background Verification: pr.background_status -> visa_case_bgv_records -> docVerificationStatus / pipelineStage -> verificationGate
  const rawBg = String(pr.background_status || '').trim();
  let bgStatus = 'Pending';
  if (rawBg && rawBg !== 'Pending') {
    bgStatus = rawBg;
  } else if (matchedBgvRecord?.status) {
    const b = String(matchedBgvRecord.status).toLowerCase();
    bgStatus = b === 'verified' ? 'Verified' : /flag|reject|fail/.test(b) ? 'Failed' : 'Pending';
  } else if (docStatStr === 'BGV Verified' || docStatStr === 'All Verified' || POST_BGV_VERIFIED_STAGES.has(stageStr)) {
    bgStatus = 'Verified';
  } else if (docStatStr === 'BGV Failed' || stageStr === 'Background Failed') {
    bgStatus = 'Failed';
  } else if (verificationGate.bgvCleared) {
    bgStatus = 'Verified';
  } else if (/flag|reject|fail/i.test(verificationGate.bgvStatus || '')) {
    bgStatus = 'Failed';
  }

  // Visa Verification: pr.visa_status -> visa_verification_cases -> docVerificationStatus / pipelineStage -> verificationGate
  const rawVisa = String(pr.visa_status || '').trim();
  let vStatus = 'Pending';
  if (rawVisa && rawVisa !== 'Pending') {
    vStatus = rawVisa;
  } else if (matchedVisaCase) {
    const cs = String(matchedVisaCase.caseStatus || '').toLowerCase();
    const od = String(matchedVisaCase.officialDecision || '').toLowerCase();
    const es = String(matchedVisaCase.eligibilityStatus || '').toLowerCase();
    if (cs === 'not required' || od === 'not required' || es === 'not required') {
      vStatus = 'Not Required';
    } else if (['eligible', 'officially approved', 'verified', 'cleared'].includes(cs) || od === 'officially approved' || es === 'eligible') {
      vStatus = 'Verified';
    } else if (['ineligible', 'officially rejected', 'failed'].includes(cs) || od === 'officially rejected' || es === 'ineligible') {
      vStatus = 'Failed';
    }
  }
  if (vStatus === 'Pending') {
    if (docStatStr === 'All Verified' || POST_VISA_CLEARED_STAGES.has(stageStr)) {
      vStatus = isDomestic ? 'Not Required' : 'Verified';
    } else if (docStatStr === 'Visa Failed' || stageStr === 'Visa Failed') {
      vStatus = 'Failed';
    } else if (verificationGate.visaCleared) {
      vStatus = (isDomestic || /not required/i.test(verificationGate.visaStatus || '')) ? 'Not Required' : 'Verified';
    } else if (/ineligible|reject|fail/i.test(verificationGate.visaStatus || '')) {
      vStatus = 'Failed';
    }
  }

  // Step 4 Short Interview: pr.interview_* -> interviews table -> pr.latestInterviewResult
  const rawIntRes = String(pr.interview_result || '').trim();
  const fallbackRes =
    matchedInterview?.result && matchedInterview.result !== 'Pending'
      ? matchedInterview.result
      : pr.latestInterviewResult === 'Selected'
        ? 'Pass'
        : pr.latestInterviewResult === 'Rejected'
          ? 'Fail'
          : '';
  const interviewResult = rawIntRes && rawIntRes !== 'Pending' ? rawIntRes : fallbackRes;
  const interviewMode = pr.interview_mode || matchedInterview?.platform || '';
  const interviewLink = pr.interview_link || matchedInterview?.meetinglink || matchedInterview?.meetingLink || '';
  const interviewDate = pr.interview_date || matchedInterview?.date || '';
  const interviewTime = pr.interview_time || matchedInterview?.time || '';
  const interviewNotes = pr.interview_notes || matchedInterview?.feedback || '';
  const interviewScore = pr.interview_score ?? pr.latestInterviewScore ?? matchedInterview?.rating ?? null;

  return {
    appConfirmed,
    bgStatus,
    bgNotes: pr.background_notes || matchedBgvRecord?.notes || '',
    vStatus,
    visaType: pr.visa_type || matchedVisaCase?.visaCategory || '',
    visaNotes: pr.visa_notes || matchedVisaCase?.assessmentNotes || '',
    interviewMode,
    interviewLink,
    interviewDate,
    interviewTime,
    interviewNotes,
    interviewResult,
    interviewScore
  };
};

/**
 * Assemble complete, non-duplicated candidate dataset by joining existing tables
 * with recruitment_pipeline_records.
 */
const buildEnrichedCandidates = async (db) => {
  await ensureTables(db);

  await ensureVisaVerificationTables(db);
  const [
    pipelineRows,
    candidates,
    profiles,
    applications,
    jobs,
    documents,
    verifications,
    rounds,
    submissions,
    employerInterviews,
    offers,
    activityLogs,
    visaCases,
    visaDocs,
    visaBgvs,
    stageLogs,
    placementStageLogs,
    interviewerResumeDocs,
    directInterviews,
    placementEmailLogs,
    companyInterviewRows
  ] = await Promise.all([
    db.all('SELECT * FROM recruitment_pipeline_records ORDER BY updatedAt DESC').catch(() => []),
    db.all('SELECT * FROM candidates').catch(() => []),
    db.all('SELECT * FROM candidate_profiles').catch(() => []),
    db.all('SELECT * FROM candidate_applications ORDER BY appliedDate DESC').catch(() => []),
    db.all('SELECT * FROM jobs').catch(() => []),
    db.all('SELECT * FROM candidate_documents ORDER BY uploadDate DESC').catch(() => []),
    db.all('SELECT * FROM candidate_verifications').catch(() => []),
    db.all('SELECT * FROM interview_rounds ORDER BY roundNumber ASC, createdAt ASC').catch(() => []),
    db.all('SELECT * FROM employer_submissions ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT * FROM employer_interviews ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT id, candidateId, submissionId, offeredJobRole, companyName, salary, currency, benefits, offerReleaseDate, offerExpiryDate, joiningDate, offerLetterRef, candidateAcceptance, offerStatus, finalPlacementStatus, joiningConfirmedAt, offer_letter_url, offer_letter_name, accepted_at, declined_at, remarks, createdBy, createdAt, updatedAt FROM placement_offers ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT * FROM recruitment_activity_logs ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT * FROM visa_verification_cases ORDER BY updatedAt DESC, createdAt DESC').catch(() => []),
    db.all('SELECT id, caseId, candidateKey, enquiryId, docName, docType, fileUrl, verificationStatus, remarks, submittedAt FROM visa_case_documents ORDER BY submittedAt DESC').catch(() => []),
    db.all('SELECT * FROM visa_case_bgv_records ORDER BY updatedAt DESC, createdAt DESC').catch(() => []),
    db.all('SELECT * FROM interviewer_stage_logs ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT * FROM placement_stage_logs ORDER BY createdAt DESC').catch(() => []),
    db.all("SELECT id, candidateId, docName, createdAt FROM interviewer_documents WHERE stage = 'Resume' ORDER BY createdAt DESC").catch(() => []),
    db.all('SELECT * FROM interviews ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT id, candidateId, companyName, to_email, status, error, sent_at, sent_by, createdAt FROM placement_email_logs ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT * FROM company_interviews ORDER BY updatedAt DESC, createdAt DESC').catch(() => [])
  ]);

  const compIntByCand = new Map();
  for (const ci of companyInterviewRows || []) {
    if (ci.candidateId && !compIntByCand.has(ci.candidateId)) {
      compIntByCand.set(ci.candidateId, ci);
    }
  }

  const candById = new Map();
  const candByEmail = new Map();
  for (const c of candidates) {
    if (c.id) candById.set(c.id, c);
    if (c.email) candByEmail.set(c.email.toLowerCase().trim(), c);
  }

  const profById = new Map();
  const profByEmail = new Map();
  for (const p of profiles) {
    if (p.id) profById.set(p.id, p);
    if (p.userId) profById.set(p.userId, p);
    if (p.email) profByEmail.set(p.email.toLowerCase().trim(), p);
  }

  const jobById = new Map();
  for (const j of jobs) {
    if (j.id) jobById.set(j.id, j);
  }

  const appsByCand = new Map();
  const appsByEmail = new Map();
  for (const a of applications) {
    const keys = [a.candidateId, a.userId].filter(Boolean);
    for (const k of keys) {
      if (!appsByCand.has(k)) appsByCand.set(k, []);
      appsByCand.get(k).push(a);
    }
    const appEmail = String(a.applicantEmail || '').toLowerCase().trim();
    if (appEmail) {
      if (!appsByEmail.has(appEmail)) appsByEmail.set(appEmail, []);
      appsByEmail.get(appEmail).push(a);
    }
  }

  const intResumeByCand = new Map();
  for (const rd of interviewerResumeDocs || []) {
    if (rd.candidateId && !intResumeByCand.has(rd.candidateId)) {
      intResumeByCand.set(rd.candidateId, rd);
    }
  }

  const docsByCand = new Map();
  for (const d of documents) {
    const keys = [d.candidateId, d.userId].filter(Boolean);
    for (const k of keys) {
      if (!docsByCand.has(k)) docsByCand.set(k, []);
      docsByCand.get(k).push(d);
    }
  }

  const verifByCand = new Map();
  for (const v of verifications) {
    if (v.candidateId) verifByCand.set(v.candidateId, v);
  }

  const roundsByCand = new Map();
  const roundDedupMap = new Map();
  for (const r of rounds) {
    if (!r?.candidateId) continue;
    const dedupKey = `${r.candidateId}::${r.roundNumber || r.roundName || r.id}`;
    const existing = roundDedupMap.get(dedupKey);
    if (!existing) {
      roundDedupMap.set(dedupKey, r);
    } else {
      const existingHasRec = Boolean(String(existing.finalRecommendation || '').trim());
      const nextHasRec = Boolean(String(r.finalRecommendation || '').trim());
      if (!existingHasRec && nextHasRec) {
        roundDedupMap.set(dedupKey, r);
      } else if (existingHasRec === nextHasRec && String(r.updatedAt || r.createdAt || '') > String(existing.updatedAt || existing.createdAt || '')) {
        roundDedupMap.set(dedupKey, r);
      }
    }
  }
  for (const r of roundDedupMap.values()) {
    if (!roundsByCand.has(r.candidateId)) roundsByCand.set(r.candidateId, []);
    roundsByCand.get(r.candidateId).push(r);
  }
  for (const list of roundsByCand.values()) {
    list.sort((a, b) => Number(a.roundNumber || 1) - Number(b.roundNumber || 1));
  }

  const subsByCand = new Map();
  for (const s of submissions) {
    if (!subsByCand.has(s.candidateId)) subsByCand.set(s.candidateId, []);
    subsByCand.get(s.candidateId).push(s);
  }

  const empIntByCand = new Map();
  for (const ei of employerInterviews) {
    if (!empIntByCand.has(ei.candidateId)) empIntByCand.set(ei.candidateId, []);
    empIntByCand.get(ei.candidateId).push(ei);
  }

  const offersByCand = new Map();
  for (const o of offers) {
    if (!offersByCand.has(o.candidateId)) offersByCand.set(o.candidateId, []);
    offersByCand.get(o.candidateId).push({
      ...o,
      actualJoiningDate: o.joiningConfirmedAt ? String(o.joiningConfirmedAt).slice(0, 10) : ''
    });
  }

  const logsByCand = new Map();
  const commByCand = new Map();
  for (const log of activityLogs || []) {
    if (!log.candidateId) continue;
    if (!logsByCand.has(log.candidateId)) logsByCand.set(log.candidateId, []);
    logsByCand.get(log.candidateId).push(log);
    const actLower = String(log.action || '').toLowerCase();
    if (
      actLower.startsWith('communication:') ||
      actLower.includes('reminder') ||
      actLower.includes('availability') ||
      actLower.includes('follow up') ||
      actLower.includes('follow-up') ||
      actLower.includes('shared')
    ) {
      if (!commByCand.has(log.candidateId)) commByCand.set(log.candidateId, []);
      commByCand.get(log.candidateId).push(log);
    }
  }

  const stageHistoryByCand = new Map();
  for (const sl of stageLogs || []) {
    if (!sl.candidateId) continue;
    if (!stageHistoryByCand.has(sl.candidateId)) stageHistoryByCand.set(sl.candidateId, []);
    stageHistoryByCand.get(sl.candidateId).push(sl);
  }

  const placementStageByCand = new Map();
  for (const psl of placementStageLogs || []) {
    if (!psl.candidateId) continue;
    if (!placementStageByCand.has(psl.candidateId)) placementStageByCand.set(psl.candidateId, []);
    placementStageByCand.get(psl.candidateId).push(psl);
  }

  // Also include any candidates whose stage in `candidates` is already hr_interview / verified
  const pipelineMap = new Map();
  for (const pr of pipelineRows) {
    pipelineMap.set(pr.candidateId, pr);
  }

  for (const c of candidates) {
    const st = String(c.stage || '').toLowerCase();
    if (!pipelineMap.has(c.id) && (st === 'hr_interview' || st === 'interview' || st === 'verified')) {
      pipelineMap.set(c.id, {
        candidateId: c.id,
        pipelineStage: 'HR Operations Approved',
        hrApprovedAt: c.createdAt || new Date().toISOString(),
        hrApprovedBy: 'HR Operations',
        hrScreeningResult: 'Approved & Eligible',
        hrCandidateInterest: 'Confirmed',
        hrRemarks: c.aiSummary || 'Cleared HR Operations screening and verification.',
        hrEligibility: 'Eligible',
        docVerificationStatus: 'Verified',
        interviewStatus: 'Pending',
        finalPlacementStatus: 'Placement In Progress',
        createdAt: c.createdAt,
        updatedAt: c.createdAt
      });
    }
  }

  const enriched = [];
  for (const [candidateId, pr] of pipelineMap.entries()) {
    const c = candById.get(candidateId) || {};
    const emailKey = (c.email || '').toLowerCase().trim();
    const p = profById.get(candidateId) || (emailKey ? profByEmail.get(emailKey) : null) || {};
    const candApps =
      appsByCand.get(candidateId) ||
      appsByCand.get(p.id) ||
      appsByCand.get(p.userId) ||
      (emailKey ? appsByEmail.get(emailKey) : null) ||
      [];
    const latestApp = candApps[0] || {};
    const job = jobById.get(pr.jobId || latestApp.jobId) || {};
    const candDocs = docsByCand.get(candidateId) || docsByCand.get(p.id) || docsByCand.get(p.userId) || [];
    const verif = verifByCand.get(candidateId) || verifByCand.get(p.id) || {};

    const jobLocation = pr.jobLocation || latestApp.location || job.location || job.country || 'Dubai, UAE';
    const isDomestic = /india|chennai|mumbai|bangalore|delhi|hyderabad/i.test(jobLocation);
    const verificationGate = computePlacementClearanceFromRecords({
      candidateId,
      candidateEmail: c.email || p.email || '',
      isDomestic,
      cases: visaCases,
      docs: visaDocs,
      bgvs: visaBgvs,
      candVerifs: verifications,
      pipelineRow: pr
    });

    const candSkillsRaw = c.skills || p.skills || '';
    const jobReqRaw = job.requirements || job.description || '';
    const jobSkillsRaw = job.skills || '';
    const toSkillList = (val) => {
      if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
      return String(val || '')
        .split(/[,;/|\n]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 1 && s.length < 48);
    };
    const candSkillsList = toSkillList(candSkillsRaw);
    const reqSkillsList = [...new Set([...toSkillList(jobSkillsRaw), ...toSkillList(jobReqRaw)])].slice(0, 12);
    const candLowerSet = candSkillsList.map((s) => s.toLowerCase());
    const matchedSkills = [];
    const missingSkills = [];
    if (reqSkillsList.length > 0) {
      for (const rq of reqSkillsList) {
        const tok = rq.toLowerCase();
        if (candLowerSet.some((cs) => cs.includes(tok) || tok.includes(cs))) {
          matchedSkills.push(rq);
        } else {
          missingSkills.push(rq);
        }
      }
    } else {
      matchedSkills.push(...candSkillsList.slice(0, 6));
    }
    const skillMatchPct = reqSkillsList.length > 0
      ? Math.round((matchedSkills.length / reqSkillsList.length) * 100)
      : (candSkillsList.length > 0 ? 80 : 50);
    const appWithResume = candApps.find((a) => String(a.resumeUrl || '').trim());
    const docWithResume = candDocs.find(
      (d) =>
        String(d.fileUrl || '').trim() &&
        /resume|cv|curriculum/i.test(`${d.documentType || ''} ${d.fileName || ''}`)
    );
    const intResume = intResumeByCand.get(candidateId);
    // Priority: 1. Resume attached to Job Application, 2. Profile / Candidate Documents, 3. Interviewer-uploaded Resume
    const resolvedResumeUrl =
      appWithResume?.resumeUrl ||
      p.resumeUrl ||
      c.resumeUrl ||
      docWithResume?.fileUrl ||
      (intResume ? `/api/interview-placement/interviewer/documents/${intResume.id}/file` : '') ||
      '';
    const resolvedResumeName =
      (appWithResume?.resumeUrl ? appWithResume.resumeName : '') ||
      p.resumeName ||
      c.resumeName ||
      docWithResume?.fileName ||
      intResume?.docName ||
      '';
    const hasResumeFile = Boolean(String(resolvedResumeUrl).trim());
    const matchedVisaCase = verificationGate.caseId
      ? (visaCases || []).find((vc) => vc.id === verificationGate.caseId)
      : (visaCases || []).find((vc) =>
          (candidateId && (vc.candidateId === candidateId || vc.candidateKey === candidateId)) ||
          (emailKey && (String(vc.candidateEmail || '').toLowerCase().trim() === emailKey || String(vc.candidateKey || '').toLowerCase().trim() === `email:${emailKey}`))
        ) || null;
    const matchedBgvRecord = (visaBgvs || []).find((b) =>
      (candidateId && (b.candidateKey === candidateId || b.enquiryId === candidateId)) ||
      (emailKey && String(b.candidateKey || '').toLowerCase().trim() === `email:${emailKey}`) ||
      (matchedVisaCase?.candidateKey && b.candidateKey === matchedVisaCase.candidateKey)
    ) || null;
    const matchedInterview = (directInterviews || []).find((iv) =>
      iv.candidateId === candidateId &&
      (/short interview/i.test(String(iv.roundtype || '')) || !pr.interview_date)
    ) || null;
    const matchedVisaDocs = (visaDocs || []).filter((d) =>
      (matchedVisaCase?.id && d.caseId === matchedVisaCase.id) ||
      (emailKey && String(d.candidateKey || '').toLowerCase().trim() === `email:${emailKey}`) ||
      (candidateId && (d.candidateKey === candidateId || d.enquiryId === candidateId))
    );
    const allVaultDocs = [
      ...matchedVisaDocs.map((d) => ({
        id: d.id,
        name: d.docName,
        type: d.docType,
        url: d.fileUrl || '',
        status: d.verificationStatus || 'Pending'
      })),
      ...candDocs
        .filter((d) => !/resume|cv|curriculum/i.test(`${d.documentType || ''} ${d.fileName || ''}`))
        .map((d) => ({
          id: d.id,
          name: d.fileName,
          type: d.documentType,
          url: d.fileUrl || '',
          status: 'Submitted'
        }))
    ];
    const vaultBgvDoc = allVaultDocs.find((d) => /bgv|background|police|pcc|criminal|identity|id/i.test(`${d.type || ''} ${d.name || ''}`));
    const vaultVisaDoc = allVaultDocs.find((d) => /visa|passport|attestation|degree|permit|emirates/i.test(`${d.type || ''} ${d.name || ''}`));

    const wfState = resolveWorkflowStateFromSources({
      pr,
      verificationGate,
      matchedVisaCase,
      matchedBgvRecord,
      matchedInterview,
      isDomestic
    });
    const bgStatus = wfState.bgStatus;
    const vStatus = wfState.vStatus;
    const resolvedBgDocUrl = pr.background_doc_url || vaultBgvDoc?.url || '';
    const resolvedBgDocName = pr.background_doc_name || vaultBgvDoc?.name || '';
    const resolvedVisaDocUrl = pr.visa_doc_url || vaultVisaDoc?.url || '';
    const resolvedVisaDocName = pr.visa_doc_name || vaultVisaDoc?.name || '';

    const hasInterviewerDoc = Boolean(resolvedBgDocUrl || resolvedVisaDocUrl || allVaultDocs.length > 0 || hasResumeFile);
    const effectiveDocStatus =
      bgStatus === 'Verified' || vStatus === 'Verified' || vStatus === 'Not Required'
        ? 'Verified'
        : hasInterviewerDoc && (!verificationGate.docStatus || verificationGate.docStatus === 'Pending Documents')
          ? 'Uploaded'
          : (verificationGate.docStatus || verif.overallStatus || pr.docVerificationStatus || 'Pending');
    const effectiveBgvStatus = bgStatus !== 'Pending' ? bgStatus : (verificationGate.bgvStatus || 'Pending');
    const effectiveVisaStatus = vStatus !== 'Pending' ? vStatus : (verificationGate.visaStatus || 'Pending');
    const effectiveCleared = Boolean(
      verificationGate.clearedForPlacement ||
      (bgStatus === 'Verified' && (vStatus === 'Verified' || vStatus === 'Not Required'))
    );
    const mergedVerificationGate = {
      ...verificationGate,
      docStatus: effectiveDocStatus,
      bgvStatus: effectiveBgvStatus,
      visaStatus: effectiveVisaStatus,
      docCleared: Boolean(verificationGate.docCleared || effectiveDocStatus === 'Verified'),
      bgvCleared: Boolean(verificationGate.bgvCleared || effectiveBgvStatus === 'Verified'),
      visaCleared: Boolean(verificationGate.visaCleared || effectiveVisaStatus === 'Verified' || effectiveVisaStatus === 'Not Required'),
      clearedForPlacement: effectiveCleared,
      statusLabel: effectiveCleared
        ? 'All Verified'
        : (bgStatus === 'Failed' || vStatus === 'Failed')
          ? 'Verification Failed'
          : (effectiveDocStatus !== 'Pending Documents' ? effectiveDocStatus : (verificationGate.statusLabel || 'Verification Pending'))
    };

    const matchScore = Math.min(
      100,
      Math.round(skillMatchPct * 0.75 + (hasResumeFile ? 15 : 0) + (mergedVerificationGate.docCleared ? 10 : 0))
    );

    // Normalize interviewer workflow status from the 4 step fields so stale/pending records never appear Selected/Ready
    const appConfirmedBool = wfState.appConfirmed;
    const intResultNorm = wfState.interviewResult || '';
    const isForwardedNorm = Boolean(
      pr.interviewer_status === 'Forwarded' ||
      String(pr.forwarded_to || '').trim() ||
      String(pr.assignedCoordinatorId || '').trim() ||
      String(pr.assignedCoordinatorName || '').trim() ||
      pr.pipelineStage === 'Placement Coordinator Review' ||
      pr.pipelineStage === 'Submitted to Employer'
    );
    const isRejectedNorm = Boolean(
      !isForwardedNorm &&
      (pr.interviewer_status === 'Rejected' || pr.pipelineStage === 'Rejected' || Boolean(pr.rejected_at) || intResultNorm === 'Fail')
    );
    const isQualifiedNorm = Boolean(
      hasResumeFile &&
      appConfirmedBool &&
      bgStatus === 'Verified' &&
      ['Verified', 'Not Required'].includes(vStatus) &&
      intResultNorm === 'Pass'
    );
    const hasStartedNorm = Boolean(
      appConfirmedBool ||
      bgStatus !== 'Pending' ||
      vStatus !== 'Pending' ||
      Boolean(wfState.interviewDate) ||
      Boolean(intResultNorm && intResultNorm !== 'Pending')
    );
    const normalizedWorkflowStage = isForwardedNorm
      ? 'Forwarded'
      : isRejectedNorm
        ? 'Rejected'
        : isQualifiedNorm
          ? 'Ready to Send'
          : hasStartedNorm
            ? 'In Progress'
            : 'Not Started';
    const normalizedLatestResult = isForwardedNorm
      ? 'Selected'
      : isRejectedNorm
        ? 'Rejected'
        : isQualifiedNorm
          ? 'Selected'
          : '';

    const resolvedEmail =
      c.email ||
      p.email ||
      latestApp.applicantEmail ||
      candApps.find((a) => a.applicantEmail)?.applicantEmail ||
      matchedVisaCase?.candidateEmail ||
      '';
    const resolvedName =
      c.name ||
      p.name ||
      latestApp.applicantName ||
      candApps.find((a) => a.applicantName)?.applicantName ||
      matchedVisaCase?.candidateName ||
      matchedInterview?.candidateName ||
      pr.candidateName ||
      (logsByCand.get(candidateId) || []).find((l) => l.candidateName && l.candidateName !== candidateId)?.candidateName ||
      resolvedEmail ||
      candidateId;

    enriched.push({
      candidateId,
      name: resolvedName,
      email: resolvedEmail,
      phone: c.phone || p.phone || latestApp.applicantPhone || candApps.find((a) => a.applicantPhone)?.applicantPhone || matchedVisaCase?.candidatePhone || '',
      nationality: c.nationality || p.nationality || 'India',
      currentResidence: p.currentResidence || c.nationality || 'India',
      currentLocation: p.currentLocation || jobLocation || 'India',
      currentJobTitle: c.currentRole || p.currentRole || 'Professional',
      totalExperience: c.experience || p.experience || '3+ Years',
      previousEmployer: c.currentEmployer || p.currentEmployer || '—',
      education: c.education || p.education || job.qualification || 'Bachelor Degree',
      skills: candSkillsRaw,
      expectedSalary: c.expectedSalary || p.expectedSalary || 'Market Standard',
      noticePeriod: p.noticePeriod || c.noticePeriod || '30 Days',
      resumeName: resolvedResumeName,
      resumeUrl: resolvedResumeUrl,
      jobId: pr.jobId || latestApp.jobId || job.id || '',
      jobTitle: pr.jobTitle || latestApp.jobTitle || job.title || 'International Role',
      companyName: pr.companyName || latestApp.company || job.company || 'Revival Partner',
      jobDescription: job.description || '',
      jobRequirements: job.requirements || job.description || '',
      jobQualification: job.qualification || '',
      jobLocation,
      requiredExperience: job.experience || '2-5 Years',
      profileMatch: {
        matchScore,
        skillMatchPercent: skillMatchPct,
        matchedSkills,
        missingSkills,
        requiredSkills: reqSkillsList,
        candidateSkills: candSkillsList,
        resumeReady: hasResumeFile,
        visaAndVerificationReady: effectiveCleared
      },
      jobCategory: pr.jobCategory || job.category || (isDomestic ? 'Domestic' : 'International'),
      domesticOrInternational: isDomestic ? 'Domestic' : 'International',
      appliedDate: latestApp.appliedDate || pr.createdAt || '',
      // HR Operations Report (Read-Only from HR Ops)
      hrApprovedAt: pr.hrApprovedAt || pr.createdAt || '',
      hrApprovedBy: pr.hrApprovedBy || 'HR Operations',
      hrScreeningResult: pr.hrScreeningResult || 'Approved & Eligible',
      hrCandidateInterest: pr.hrCandidateInterest || 'Confirmed',
      hrRemarks: pr.hrRemarks || 'Cleared HR Operations screening and document verification.',
      hrEligibility: pr.hrEligibility || 'Eligible',
      docVerificationStatus: effectiveDocStatus,
      verificationGate: mergedVerificationGate,
      verifiedDocuments: candDocs,
      // Pipeline & Interview / Placement State
      pipelineStage: pr.pipelineStage || 'HR Operations Approved',
      assignedInterviewerId: pr.assignedInterviewerId || '',
      assignedInterviewerName: pr.assignedInterviewerName || '',
      interviewStatus: pr.interviewStatus || 'Pending',
      latestInterviewResult: normalizedLatestResult,
      latestInterviewScore: pr.interview_score ?? pr.latestInterviewScore ?? null,
      assignedCoordinatorId: pr.assignedCoordinatorId || '',
      assignedCoordinatorName: pr.assignedCoordinatorName || '',
      placementDecision: pr.placementDecision || '',
      placementRemarks: pr.placementRemarks || '',
      placementDecidedBy: pr.placementDecidedBy || '',
      placementDecidedAt: pr.placementDecidedAt || '',
      finalPlacementStatus: pr.finalPlacementStatus || 'Placement In Progress',
      rejectionReason: pr.rejectionReason || '',
      // Interviewer 4-step workflow fields
      application_confirmed: appConfirmedBool,
      confirmed_at: pr.confirmed_at || (appConfirmedBool ? pr.updatedAt || '' : ''),
      background_status: bgStatus,
      background_notes: wfState.bgNotes,
      background_doc_url: resolvedBgDocUrl,
      background_doc_name: resolvedBgDocName,
      background_updated_at: pr.background_updated_at || matchedBgvRecord?.updatedAt || '',
      visa_status: vStatus,
      visa_type: wfState.visaType,
      visa_expiry_date: pr.visa_expiry_date || '',
      visa_notes: wfState.visaNotes,
      visa_doc_url: resolvedVisaDocUrl,
      visa_doc_name: resolvedVisaDocName,
      visa_updated_at: pr.visa_updated_at || matchedVisaCase?.updatedAt || '',
      interview_mode: wfState.interviewMode,
      interview_link: wfState.interviewLink,
      interview_date: wfState.interviewDate,
      interview_time: wfState.interviewTime,
      interview_notes: wfState.interviewNotes,
      interview_result: wfState.interviewResult,
      interview_score: wfState.interviewScore,
      interview_completed_at: pr.interview_completed_at || '',
      sharedStatus: {
        caseId: matchedVisaCase?.id || '',
        step1: { confirmed: appConfirmedBool, confirmedAt: pr.confirmed_at || (appConfirmedBool ? pr.updatedAt || '' : '') },
        bgv: { status: bgStatus, notes: wfState.bgNotes, docUrl: resolvedBgDocUrl, docName: resolvedBgDocName },
        visa: { status: vStatus, type: wfState.visaType, expiryDate: pr.visa_expiry_date || '', notes: wfState.visaNotes, docUrl: resolvedVisaDocUrl, docName: resolvedVisaDocName },
        documents: { status: effectiveDocStatus, count: allVaultDocs.length, items: allVaultDocs },
        interview: { mode: wfState.interviewMode, link: wfState.interviewLink, date: wfState.interviewDate, time: wfState.interviewTime, notes: wfState.interviewNotes, result: wfState.interviewResult, score: wfState.interviewScore }
      },
      notes: pr.notes || '',
      forwarded_to: pr.forwarded_to || pr.assignedCoordinatorId || '',
      forwarded_to_name: pr.forwarded_to_name || pr.assignedCoordinatorName || '',
      forwarded_at: pr.forwarded_at || '',
      rejected_at: pr.rejected_at || '',
      interviewer_status: normalizedWorkflowStage,
      workflow_stage: normalizedWorkflowStage,
      is_qualified: isQualifiedNorm,
      assigned_at: pr.assigned_at || pr.createdAt || '',
      // Placement Coordinator workflow fields
      company_id: pr.company_id || '',
      sent_company_name: pr.sent_company_name || '',
      sent_company_email: pr.sent_company_email || '',
      sent_date: pr.sent_date || '',
      sent_message: pr.sent_message || '',
      company_response: pr.company_response || '',
      response_date: pr.response_date || '',
      company_remarks: pr.company_remarks || '',
      placement_status: (() => {
        const latestOfferObj = (offersByCand.get(candidateId) || [])[0] || null;
        const compIntObj = compIntByCand.get(candidateId) || null;
        const latestRoundObj = (roundsByCand.get(candidateId) || []).slice(-1)[0] || null;
        const hasSentToComp = Boolean(pr.sent_date || pr.sent_company_name || pr.pipelineStage === 'Submitted to Employer');
        if (latestOfferObj?.offerStatus === 'Joined' || pr.pipelineStage === 'Joined' || pr.placement_status === 'Joined' || Boolean(latestOfferObj?.joiningConfirmedAt)) return 'Joined';
        if (latestOfferObj?.offerStatus === 'Accepted' || pr.pipelineStage === 'Offer Accepted' || pr.placement_status === 'Accepted' || pr.placement_status === 'Offer Accepted') return 'Offer Accepted';
        if (latestOfferObj?.offerStatus === 'Declined' || pr.pipelineStage === 'Offer Declined' || pr.placement_status === 'Declined' || pr.placement_status === 'Offer Declined') return 'Offer Declined';
        if (Boolean(latestOfferObj) || pr.pipelineStage === 'Offer Released' || pr.placement_status === 'Offer Released') return 'Offer Released';
        if (pr.company_response === 'Selected' || pr.pipelineStage === 'Employer Selected' || pr.placement_status === 'Selected') return 'Selected';
        if (pr.company_response === 'Rejected' || pr.pipelineStage === 'Employer Rejected' || pr.placement_status === 'Rejected') return 'Rejected';
        if (pr.company_response === 'On Hold' || pr.pipelineStage === 'Employer On Hold' || pr.placement_status === 'On Hold') return 'On Hold';
        if (hasSentToComp && (compIntObj?.status === 'Completed' || latestRoundObj?.status === 'Completed' || pr.interviewStatus === 'Completed')) return 'Interview Completed';
        if (hasSentToComp && (Boolean(compIntObj) || Boolean(latestRoundObj) || pr.interviewStatus === 'Scheduled')) return 'Interview Scheduled';
        if (hasSentToComp) return 'Sent to Company';
        return 'New';
      })(),
      companyInterview: compIntByCand.get(candidateId) || null,
      stageHistory: stageHistoryByCand.get(candidateId) || [],
      placementStageHistory: placementStageByCand.get(candidateId) || [],
      interviewRounds: roundsByCand.get(candidateId) || [],
      employerSubmissions: subsByCand.get(candidateId) || [],
      employerInterviews: empIntByCand.get(candidateId) || [],
      placementOffers: offersByCand.get(candidateId) || [],
      latestCompanyEmailLog: (placementEmailLogs || []).find((el) => el.candidateId === candidateId) || null,
      communicationLogs: commByCand.get(candidateId) || [],
      activityLogs: logsByCand.get(candidateId) || [],
      updatedAt: pr.updatedAt || pr.createdAt
    });
  }

  return enriched;
};

export const registerInterviewPlacementRoutes = (app, { getDb }) => {
  const requireAllowedRoles = (allowedRoles, forbiddenMessage = 'Forbidden: Your role does not have permission for this action.') => {
    const normalizedAllowed = (allowedRoles || []).map(normalizeRoleName);
    return async (req, res, next) => {
      try {
        const db = await getDb();
        await ensureTables(db);
        const actor = await resolveWorkflowActor(req, db);
        req.db = db;
        req.workflowActor = actor;
        const actorRole = normalizeRoleName(actor.role);
        if (!actorRole) {
          return res.status(401).json({ success: false, message: 'CRM role authentication is required.' });
        }
        if (!normalizedAllowed.includes(actorRole)) {
          return res.status(403).json({ success: false, message: forbiddenMessage });
        }
        next();
      } catch (err) {
        res.status(500).json({ success: false, message: 'Permission verification failed.' });
      }
    };
  };

  // Helper: fetch role-filtered employees with live workload
  app.get('/api/interview-placement/coordinators', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const db = await getDb();
      await ensureTables(db);
      await Promise.all([
        db.refreshTable?.('employees'),
        db.refreshTable?.('recruitment_pipeline_records')
      ]);
      const [allEmps, pipelineRows] = await Promise.all([
        db.all('SELECT id, employeeId, name, email, role, department, designation, status FROM employees').catch(() => []),
        db.all('SELECT candidateId, assignedCoordinatorId, assignedCoordinatorName, pipelineStage, finalPlacementStatus FROM recruitment_pipeline_records').catch(() => [])
      ]);

      const coordinators = (allEmps || [])
        .filter((e) => e.role === 'Placement Coordinator' && String(e.status || 'Active').toLowerCase() !== 'inactive')
        .map((e) => {
          const empKey = e.employeeId || e.id;
          const activeAssignedCount = (pipelineRows || []).filter(
            (pr) =>
              (pr.assignedCoordinatorId === empKey || pr.assignedCoordinatorId === e.id || normalizeMatchStr(pr.assignedCoordinatorName) === normalizeMatchStr(e.name)) &&
              !['Placement Completed', 'Successfully Placed', 'Rejected'].includes(pr.pipelineStage)
          ).length;
          return {
            id: e.id,
            employeeId: empKey,
            name: e.name,
            email: e.email,
            role: e.role,
            department: e.department || 'Placement & Industry Relations',
            designation: e.designation || 'Placement Coordinator',
            status: e.status || 'Active',
            activeAssignedCount
          };
        });
      res.json({ success: true, coordinators });
    } catch (err) {
      console.error('Error loading placement coordinators:', err);
      res.status(500).json({ success: false, message: 'Failed to load placement coordinators.' });
    }
  });

  app.get('/api/interview-placement/interviewers', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const db = await getDb();
      await ensureTables(db);
      await Promise.all([
        db.refreshTable?.('employees'),
        db.refreshTable?.('recruitment_pipeline_records')
      ]);
      const [allEmps, pipelineRows] = await Promise.all([
        db.all('SELECT id, employeeId, name, email, role, department, designation, status FROM employees').catch(() => []),
        db.all('SELECT candidateId, assignedInterviewerId, assignedInterviewerName, interviewStatus FROM recruitment_pipeline_records').catch(() => [])
      ]);

      const interviewers = (allEmps || [])
        .filter((e) => e.role === 'Interviewer' && String(e.status || 'Active').toLowerCase() !== 'inactive')
        .map((e) => {
          const empKey = e.employeeId || e.id;
          const activeAssignedCount = (pipelineRows || []).filter(
            (pr) =>
              (pr.assignedInterviewerId === empKey || pr.assignedInterviewerId === e.id || normalizeMatchStr(pr.assignedInterviewerName) === normalizeMatchStr(e.name)) &&
              !['Completed', 'Selected', 'Rejected'].includes(pr.interviewStatus)
          ).length;
          return {
            id: e.id,
            employeeId: empKey,
            name: e.name,
            email: e.email,
            role: e.role,
            department: e.department || 'Interview Panel',
            designation: e.designation || 'Interviewer',
            status: e.status || 'Active',
            activeAssignedCount
          };
        });
      res.json({ success: true, interviewers });
    } catch (err) {
      console.error('Error loading interviewers:', err);
      res.status(500).json({ success: false, message: 'Failed to load interviewers.' });
    }
  });

  // Super Admin performance oversight for Interviewers & Placement Coordinators
  app.get(
    '/api/interview-placement/super-admin/overview',
    requireAllowedRoles(['Super Admin', 'Admin', 'HR Lead'], 'Only Super Admin or Admin can view full team performance analytics.'),
    async (req, res) => {
      try {
        res.set('Cache-Control', 'no-store');
        const db = req.db;
        await Promise.all([
          db.refreshTable?.('employees'),
          db.refreshTable?.('recruitment_pipeline_records'),
          db.refreshTable?.('interview_rounds'),
          db.refreshTable?.('placement_offers')
        ]);
        const [allEmps, candidates] = await Promise.all([
          db.all('SELECT id, employeeId, name, email, role, department, designation, status FROM employees').catch(() => []),
          buildEnrichedCandidates(db)
        ]);
        const todayStr = new Date().toISOString().slice(0, 10);

        const interviewerPerformance = (allEmps || [])
          .filter((e) => e.role === 'Interviewer')
          .map((emp) => {
            const actorRef = { id: emp.id, employeeId: emp.employeeId || emp.id, employeeName: emp.name };
            const assignedCands = candidates.filter(
              (c) =>
                matchesActorPerson(c.assignedInterviewerId, c.assignedInterviewerName, actorRef) ||
                (c.interviewRounds || []).some((r) => matchesActorPerson(r.interviewerId, r.interviewerName, actorRef))
            );
            const myRounds = assignedCands.flatMap((c) =>
              (c.interviewRounds || []).filter((r) => matchesActorPerson(r.interviewerId, r.interviewerName, actorRef) || matchesActorPerson(c.assignedInterviewerId, c.assignedInterviewerName, actorRef))
            );
            const completedRounds = myRounds.filter((r) => r.status === 'Completed' || Boolean(r.finalRecommendation));
            const scored = completedRounds.filter((r) => Number(r.averageScore) > 0);
            const avgScore = scored.length > 0 ? Number((scored.reduce((s, r) => s + Number(r.averageScore), 0) / scored.length).toFixed(2)) : 0;
            return {
              id: emp.id,
              employeeId: emp.employeeId || emp.id,
              name: emp.name,
              email: emp.email,
              status: emp.status || 'Active',
              department: emp.department || 'Assessment Panel',
              totalAssigned: assignedCands.length,
              interviewsToday: myRounds.filter((r) => r.interviewDate === todayStr).length,
              completedInterviews: completedRounds.length,
              pendingEvaluations: myRounds.filter((r) => r.status !== 'Completed' && !r.finalRecommendation).length,
              selectedCount: completedRounds.filter((r) => r.finalRecommendation === 'Selected').length,
              rejectedCount: completedRounds.filter((r) => r.finalRecommendation === 'Rejected').length,
              nextRoundCount: completedRounds.filter((r) => ['Next Round Recommended', 'Second Round Required', 'Re-interview Required'].includes(r.finalRecommendation)).length,
              avgScoreGiven: avgScore
            };
          });

        const coordinatorPerformance = (allEmps || [])
          .filter((e) => e.role === 'Placement Coordinator')
          .map((emp) => {
            const actorRef = { id: emp.id, employeeId: emp.employeeId || emp.id, employeeName: emp.name };
            const assignedCands = candidates.filter((c) =>
              matchesActorPerson(c.assignedCoordinatorId, c.assignedCoordinatorName, actorRef)
            );
            const offersAll = assignedCands.flatMap((c) => c.placementOffers || []);
            return {
              id: emp.id,
              employeeId: emp.employeeId || emp.id,
              name: emp.name,
              email: emp.email,
              status: emp.status || 'Active',
              department: emp.department || 'Placement & Industry Relations',
              totalAssigned: assignedCands.length,
              scheduledInterviews: assignedCands.filter((c) => ['Scheduled', 'Confirmed', 'Rescheduled'].includes(c.interviewStatus)).length,
              selectedCandidates: assignedCands.filter((c) => c.latestInterviewResult === 'Selected').length,
              offersReleased: offersAll.filter((o) => ['Released', 'Accepted', 'Offer Released', 'Offer Accepted'].includes(o.offerStatus)).length,
              offersAccepted: offersAll.filter((o) => o.candidateAcceptance === 'Accepted' || o.offerStatus === 'Accepted').length,
              joiningPending: assignedCands.filter((c) => ['Joining Pending', 'Offer Accepted'].includes(c.pipelineStage)).length,
              joinedCount: assignedCands.filter((c) => ['Joined', 'Placement Completed', 'Successfully Placed'].includes(c.pipelineStage) || ['Joined', 'Placement Completed', 'Successfully Placed'].includes(c.finalPlacementStatus)).length
            };
          });

        res.json({
          success: true,
          interviewerPerformance,
          coordinatorPerformance,
          totals: {
            totalCandidatesInWorkflow: candidates.length,
            totalSelected: candidates.filter((c) => c.latestInterviewResult === 'Selected').length,
            totalPlaced: candidates.filter((c) => ['Joined', 'Placement Completed', 'Successfully Placed'].includes(c.pipelineStage) || ['Joined', 'Placement Completed', 'Successfully Placed'].includes(c.finalPlacementStatus)).length
          }
        });
      } catch (err) {
        console.error('Super Admin overview error:', err);
        res.status(500).json({ success: false, message: 'Failed to load oversight metrics.' });
      }
    }
  );

  // 1. Unified Workflow Candidates Feed
  app.get('/api/interview-placement/candidates', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');

      const db = await getDb();
      await ensureTables(db);
      await Promise.all([
        db.refreshTable?.('recruitment_pipeline_records'),
        db.refreshTable?.('candidates'),
        db.refreshTable?.('interview_rounds'),
        db.refreshTable?.('placement_offers'),
        db.refreshTable?.('recruitment_activity_logs')
      ]);
      const candidates = await buildEnrichedCandidates(db);
      const actor = await resolveWorkflowActor(req, db);
      const effectiveRole = (actor.verified ? actor.role : (req.query?.role || actor.role)) || '';
      const effectiveEmpId = (actor.verified ? actor.employeeId : (req.query?.employeeId || actor.employeeId)) || '';
      const effectiveEmpName = (actor.verified ? actor.name : (req.query?.employeeName || actor.name)) || '';
      const actorRef = { id: actor.id, employeeId: effectiveEmpId, employeeName: effectiveEmpName };

      let filtered = candidates;
      if (effectiveRole === 'Interviewer') {
        if (!normalizeMatchStr(effectiveEmpId) && !normalizeMatchStr(effectiveEmpName)) {
          filtered = [];
        } else {
          // Strict gating: Interviewer ONLY sees candidates / interviews assigned to them
          filtered = candidates.filter((c) => {
            if (matchesActorPerson(c.assignedInterviewerId, c.assignedInterviewerName, actorRef)) return true;
            return (c.interviewRounds || []).some((r) => matchesActorPerson(r.interviewerId, r.interviewerName, actorRef));
          });
        }
      } else if (effectiveRole === 'Placement Coordinator') {
        if (!normalizeMatchStr(effectiveEmpId) && !normalizeMatchStr(effectiveEmpName)) {
          filtered = [];
        } else {
          // Placement Coordinator sees candidates assigned to them PLUS Selected/Verified candidates auto-routed from Interviewer Desk
          filtered = candidates.filter((c) =>
            matchesActorPerson(c.assignedCoordinatorId, c.assignedCoordinatorName, actorRef) ||
            (!hasAssignedCoordinator(c) && isCandidateRoutedToPlacement(c))
          );
        }
      }

      const placementStats = {
        newCount: filtered.filter((c) => c.placement_status === 'New').length,
        sentCount: filtered.filter((c) => c.placement_status !== 'New').length,
        selectedCount: filtered.filter((c) => ['Selected', 'Offer Released', 'Offer Accepted', 'Accepted', 'Offer Declined', 'Declined', 'Joined'].includes(c.placement_status)).length,
        offersCount: filtered.filter((c) => ['Offer Released', 'Offer Accepted', 'Accepted', 'Offer Declined', 'Declined', 'Joined'].includes(c.placement_status)).length,
        joinedCount: filtered.filter((c) => c.placement_status === 'Joined').length
      };

      res.json({ success: true, candidates: filtered, allCount: candidates.length, placementStats });
    } catch (err) {
      console.error('Error loading interview/placement candidates:', err);
      res.status(500).json({ success: false, message: 'Failed to load workflow candidates.' });
    }
  });

  // Helper: Authorize HR Lead / Super Admin / Admin for Interview Assign actions
  const requireHrLeadAuth = async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const decoded = token ? verifyCrmSessionToken(token) : null;
      const db = await getDb();
      let actorEmp = null;

      if (decoded?.employeeId || decoded?.id || decoded?.email) {
        const allEmps = await db.all('SELECT * FROM employees').catch(() => []);
        actorEmp = (allEmps || []).find(
          (e) =>
            (decoded.employeeId && e.employeeId === decoded.employeeId) ||
            (decoded.id && e.id === decoded.id) ||
            (decoded.email && String(e.email || '').toLowerCase() === String(decoded.email).toLowerCase())
        ) || null;
      }

      if (!actorEmp) {
        return res.status(401).json({ success: false, message: 'Authentication required. Please sign in as HR Lead.' });
      }
      if (!['HR Lead', 'Super Admin', 'Admin'].includes(actorEmp.role)) {
        return res.status(403).json({ success: false, message: 'Forbidden: Only HR Lead or Admin can assign interviewers.' });
      }
      req.hrLeadActor = actorEmp;
      req.db = db;
      next();
    } catch (err) {
      res.status(500).json({ success: false, message: 'Authorization check failed.' });
    }
  };

  // 1b. GET /api/hr-lead/interview-assign/queue - Completed enquiries awaiting HR Lead interviewer assignment
  app.get('/api/hr-lead/interview-assign/queue', requireHrLeadAuth, async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');

      const db = req.db;
      await ensureTables(db);
      await Promise.all([
        db.refreshTable?.('leads'),
        db.refreshTable?.('candidates'),
        db.refreshTable?.('recruitment_pipeline_records')
      ]);

      // Reconcile any Completed leads that have not yet been registered in recruitment_pipeline_records
      const allLeads = await db.all('SELECT * FROM leads').catch(() => []);
      const completedLeads = (allLeads || []).filter(
        (l) =>
          String(l.status || '').toLowerCase() === 'completed' ||
          String(l.taskStatus || '').toLowerCase() === 'completed'
      );

      for (const lead of completedLeads) {
        await promoteCompletedEnquiryToInterviewQueue(
          db,
          lead,
          { name: lead.assignedEmployee || 'HR Operations' },
          lead.internalNotes || lead.assignmentNotes || ''
        ).catch(() => {});
      }

      const enriched = await buildEnrichedCandidates(db);
      const leadByEmail = new Map();
      const leadByCandId = new Map();
      for (const l of completedLeads) {
        if (l.email) leadByEmail.set(String(l.email).toLowerCase().trim(), l);
        leadByCandId.set(`CAN-ENQ-${l.id}`, l);
        if (l.id) leadByCandId.set(l.id, l);
      }

      const withEnquiryMeta = enriched.map((c) => {
        const linkedLead = leadByCandId.get(c.candidateId) || (c.email ? leadByEmail.get(String(c.email).toLowerCase().trim()) : null);
        const isAssigned = Boolean(String(c.assignedInterviewerId || '').trim() || String(c.assignedInterviewerName || '').trim());
        const isJobApp =
          String(c.candidateId || '').includes('RI-APP') ||
          String(linkedLead?.id || '').startsWith('RI-APP') ||
          String(linkedLead?.operationTeam || '').toLowerCase().includes('job') ||
          linkedLead?.serviceId === 'intl-recruitment' ||
          String(linkedLead?.serviceId || '').includes('job');
        return {
          ...c,
          enquiryId: linkedLead?.id || '',
          referenceNumber: linkedLead?.referenceNumber || linkedLead?.id || c.candidateId,
          completedBy: linkedLead?.assignedEmployee || c.hrApprovedBy || 'HR Operations',
          completedAt: linkedLead?.updatedAt || c.hrApprovedAt || c.updatedAt,
          jobType: isJobApp ? 'Job Application' : (c.domesticOrInternational || 'International'),
          assignmentStatus: isAssigned ? 'Assigned' : 'Pending Assignment'
        };
      });

      const pending = withEnquiryMeta
        .filter((c) => !String(c.assignedInterviewerId || '').trim() && !String(c.assignedInterviewerName || '').trim())
        .sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || '')));

      const assigned = withEnquiryMeta
        .filter((c) => Boolean(String(c.assignedInterviewerId || '').trim() || String(c.assignedInterviewerName || '').trim()))
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

      const completedForPlacement = withEnquiryMeta
        .filter((c) => c.latestInterviewResult === 'Selected' || c.interviewStatus === 'Completed')
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

      res.json({ success: true, pending, assigned, completedForPlacement });
    } catch (err) {
      console.error('Error loading HR Lead interview assign queue:', err);
      res.status(500).json({ success: false, message: 'Failed to load Interview Assign queue.' });
    }
  });

  // 1c. GET /api/hr-lead/interview-assign/interviewers - Real active Interviewer accounts & workload
  app.get('/api/hr-lead/interview-assign/interviewers', requireHrLeadAuth, async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      const db = req.db;
      await Promise.all([
        db.refreshTable?.('employees'),
        db.refreshTable?.('recruitment_pipeline_records')
      ]);

      const [allEmps, pipelineRows] = await Promise.all([
        db.all('SELECT id, employeeId, name, email, role, department, designation, status FROM employees').catch(() => []),
        db.all('SELECT candidateId, assignedInterviewerId, interviewStatus FROM recruitment_pipeline_records').catch(() => [])
      ]);

      const interviewers = (allEmps || [])
        .filter((e) => e.role === 'Interviewer' && String(e.status || 'Active').toLowerCase() !== 'inactive')
        .map((e) => {
          const activeAssignedCount = (pipelineRows || []).filter(
            (pr) =>
              pr.assignedInterviewerId === (e.employeeId || e.id) &&
              !['Completed', 'Selected', 'Rejected'].includes(pr.interviewStatus)
          ).length;
          return {
            id: e.id,
            employeeId: e.employeeId || e.id,
            name: e.name,
            email: e.email,
            role: e.role,
            department: e.department || 'Interview Panel',
            designation: e.designation || 'Interviewer',
            status: e.status || 'Active',
            activeAssignedCount
          };
        });

      res.json({ success: true, interviewers });
    } catch (err) {
      console.error('Error loading eligible interviewers:', err);
      res.status(500).json({ success: false, message: 'Failed to load eligible interviewers.' });
    }
  });

  // 1d. POST /api/hr-lead/interview-assign - Validated HR Lead assignment of candidate to Interviewer
  app.post('/api/hr-lead/interview-assign', requireHrLeadAuth, async (req, res) => {
    try {
      const db = req.db;
      await ensureTables(db);
      const { candidateId, interviewerId, allowReassign = false, remarks = '' } = req.body || {};

      if (!candidateId || !interviewerId) {
        return res.status(400).json({ success: false, message: 'candidateId and interviewerId are required.' });
      }

      await Promise.all([
        db.refreshTable?.('employees'),
        db.refreshTable?.('recruitment_pipeline_records')
      ]);

      const allEmps = await db.all('SELECT * FROM employees').catch(() => []);
      const interviewer = (allEmps || []).find(
        (e) =>
          (e.employeeId === interviewerId || e.id === interviewerId) &&
          e.role === 'Interviewer' &&
          String(e.status || 'Active').toLowerCase() !== 'inactive'
      );

      if (!interviewer) {
        return res.status(400).json({
          success: false,
          message: 'Selected account is not an active, eligible Interviewer.'
        });
      }

      const existing = await db.get(
        'SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?',
        [candidateId]
      );
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Candidate pipeline record not found.' });
      }

      if ((existing.assignedInterviewerId || existing.assignedInterviewerName) && !allowReassign) {
        return res.status(409).json({
          success: false,
          message: `Candidate is already assigned to ${existing.assignedInterviewerName || existing.assignedInterviewerId}.`
        });
      }

      const cand = await db.get('SELECT * FROM candidates WHERE id = ?', [candidateId]).catch(() => null);
      const candName = cand?.name || candidateId;
      const now = new Date().toISOString();
      const canonicalIntId = interviewer.employeeId || interviewer.id;

      await db.run(
        `UPDATE recruitment_pipeline_records SET
          assignedInterviewerId = ?,
          assignedInterviewerName = ?,
          pipelineStage = 'HR Operations Approved',
          interviewStatus = 'Pending',
          hrRemarks = COALESCE(?, hrRemarks),
          updatedAt = ?
         WHERE candidateId = ?`,
        [canonicalIntId, interviewer.name, remarks ? remarks : null, now, candidateId]
      );

      await db.run(`UPDATE candidates SET stage = 'hr_interview' WHERE id = ?`, [candidateId]).catch(() => {});

      await addActivityAndNotify(db, {
        candidateId,
        candidateName: candName,
        employeeName: req.hrLeadActor.name,
        employeeRole: req.hrLeadActor.role,
        action: 'Assigned to Interviewer — Moved to Interview',
        previousStatus: existing.pipelineStage || 'Pending Interview Assignment',
        newStatus: 'HR Operations Approved',
        remarks: `HR Lead assigned candidate to ${interviewer.name} (${canonicalIntId}) — moved to Interview${remarks ? ` — ${remarks}` : ''}`,
        notifyTitle: 'New Candidate Assigned for Interview',
        notifyMessage: `${candName} has been assigned to you by HR Lead (${req.hrLeadActor.name}).`,
        targetRole: 'Interviewer'
      });

      await db
        .run(
          `INSERT INTO employee_notifications (id, employeeId, title, message, type, isRead, createdAt)
           VALUES (?, ?, ?, ?, 'info', 0, ?)`,
          [
            `NTF-ASSIGN-${candidateId}-${Date.now()}`,
            canonicalIntId,
            'New Candidate Assigned for Interview',
            `${candName} (${existing.jobTitle || 'Role'}) has been assigned to you by HR Lead (${req.hrLeadActor.name}).`,
            now
          ]
        )
        .catch(() => {});

      const updated = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
      res.json({
        success: true,
        message: `${candName} successfully assigned to ${interviewer.name}.`,
        assignment: updated
      });
    } catch (err) {
      console.error('Error assigning interviewer:', err);
      res.status(500).json({ success: false, message: 'Failed to assign interviewer.' });
    }
  });

  // 2. HR Operations Approval -> Assign eligible candidate to Placement Coordinator (or Interview queue)
  app.post(
    '/api/interview-placement/hr-approve',
    requireAllowedRoles(['Super Admin', 'Admin', 'HR Lead', 'HR Operations'], 'Only HR Operations, HR Lead, or Admin can perform screening approval and coordinator assignment.'),
    async (req, res) => {
      try {
        const db = req.db;
        const {
          candidateId,
          jobId = '',
          jobTitle = '',
          companyName = '',
          jobLocation = '',
          hrScreeningResult = 'Approved & Eligible',
          hrCandidateInterest = 'Confirmed',
          hrRemarks = 'Cleared HR Operations screening and document verification.',
          hrEligibility = 'Eligible',
          docVerificationStatus = 'Verified',
          assignedInterviewerId = '',
          assignedInterviewerName = '',
          assignedCoordinatorId = '',
          assignedCoordinatorName = ''
        } = req.body || {};

        if (!candidateId) {
          return res.status(400).json({ success: false, message: 'candidateId is required.' });
        }

        const actor = getActor(req);
        const now = new Date().toISOString();
        const cand = await db.get('SELECT * FROM candidates WHERE id = ?', [candidateId]).catch(() => null);
        const prof = !cand ? await db.get('SELECT * FROM candidate_profiles WHERE id = ?', [candidateId]).catch(() => null) : null;
        const candName = cand?.name || prof?.name || 'Candidate';

        let coordId = assignedCoordinatorId;
        let coordName = assignedCoordinatorName;
        if (coordId || coordName) {
          const allEmps = await db.all('SELECT * FROM employees').catch(() => []);
          const coordEmp = (allEmps || []).find(
            (e) =>
              e.role === 'Placement Coordinator' &&
              ((coordId && (e.employeeId === coordId || e.id === coordId)) ||
                (coordName && normalizeMatchStr(e.name) === normalizeMatchStr(coordName)))
          );
          if (coordEmp) {
            coordId = coordEmp.employeeId || coordEmp.id;
            coordName = coordEmp.name;
          }
        }

        const nextStage = coordId || coordName ? 'Scheduling Pending' : 'HR Operations Approved';
        const nextIntStatus = coordId || coordName ? 'Scheduling Pending' : 'Pending';

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (existing) {
          await db.run(
            `UPDATE recruitment_pipeline_records SET
              pipelineStage = ?,
              hrApprovedAt = ?,
              hrApprovedBy = ?,
              hrScreeningResult = ?,
              hrCandidateInterest = ?,
              hrRemarks = ?,
              hrEligibility = ?,
              docVerificationStatus = ?,
              assignedCoordinatorId = COALESCE(NULLIF(?, ''), assignedCoordinatorId),
              assignedCoordinatorName = COALESCE(NULLIF(?, ''), assignedCoordinatorName),
              assignedInterviewerId = COALESCE(NULLIF(?, ''), assignedInterviewerId),
              assignedInterviewerName = COALESCE(NULLIF(?, ''), assignedInterviewerName),
              interviewStatus = ?,
              updatedAt = ?
             WHERE candidateId = ?`,
            [
              nextStage,
              now,
              actor.employeeName,
              hrScreeningResult,
              hrCandidateInterest,
              hrRemarks,
              hrEligibility,
              docVerificationStatus,
              coordId || '',
              coordName || '',
              assignedInterviewerId || '',
              assignedInterviewerName || '',
              nextIntStatus,
              now,
              candidateId
            ]
          );
        } else {
          await db.run(
            `INSERT INTO recruitment_pipeline_records (
              candidateId, jobId, jobTitle, companyName, jobLocation, pipelineStage,
              hrApprovedAt, hrApprovedBy, hrScreeningResult, hrCandidateInterest, hrRemarks,
              hrEligibility, docVerificationStatus, assignedInterviewerId, assignedInterviewerName,
              assignedCoordinatorId, assignedCoordinatorName,
              interviewStatus, finalPlacementStatus, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Placement In Progress', ?, ?)`,
            [
              candidateId, jobId, jobTitle, companyName, jobLocation, nextStage, now, actor.employeeName,
              hrScreeningResult, hrCandidateInterest, hrRemarks, hrEligibility, docVerificationStatus,
              assignedInterviewerId, assignedInterviewerName, coordId, coordName, nextIntStatus, now, now
            ]
          );
        }

        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candName,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: coordName ? `HR Operations Approved & Assigned to Placement Coordinator (${coordName})` : 'HR Operations Approved for Interview',
          previousStatus: existing?.pipelineStage || 'HR Operations Screening',
          newStatus: nextStage,
          remarks: hrRemarks,
          notifyTitle: coordName ? 'New Candidate Assigned for Interview Coordination' : 'New Candidate Forwarded by HR Operations',
          notifyMessage: coordName
            ? `${candName} verified by HR Operations and assigned to Placement Coordinator ${coordName}.`
            : `${candName} has been verified & approved by HR Operations and is ready for Interview Management.`,
          targetRole: coordName ? 'Placement Coordinator' : 'Interviewer'
        });

        res.json({
          success: true,
          message: coordName
            ? `Candidate verified & assigned to Placement Coordinator ${coordName}.`
            : 'Candidate forwarded to Interview Management.',
          pipelineStage: nextStage
        });
      } catch (err) {
        console.error('HR Approve error:', err);
        res.status(500).json({ success: false, message: 'Failed to forward candidate.' });
      }
    }
  );

  // 3. Super Admin / HR Lead / HR Ops / Coordinator / Interviewer (completed Selected route) Assignment
  app.patch(
    '/api/interview-placement/candidates/:candidateId/assign',
    requireAllowedRoles(
      ['Super Admin', 'Admin', 'HR Lead', 'HR Operations', 'Placement Coordinator', 'Interviewer'],
      'Forbidden: Your role cannot update workflow assignments.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { candidateId } = req.params;
        const {
          assignedInterviewerId,
          assignedInterviewerName,
          assignedCoordinatorId,
          assignedCoordinatorName,
          autoAssignCoordinator = false,
          pipelineStage,
          remarks = ''
        } = req.body || {};
        const actor = getActor(req);
        const now = new Date().toISOString();

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (!existing) {
          return res.status(404).json({ success: false, message: 'Pipeline record not found.' });
        }

        if (actor.employeeRole === 'Placement Coordinator') {
          if (!canCoordinatorManageCandidate(existing, actor)) {
            return res.status(403).json({ success: false, message: 'Forbidden: You can only coordinate candidates assigned to you.' });
          }
          if (assignedCoordinatorId || assignedCoordinatorName) {
            return res.status(403).json({ success: false, message: 'Only HR Operations, HR Lead, or Super Admin can reassign Placement Coordinators.' });
          }
        }

        if (actor.employeeRole === 'Interviewer') {
          if (assignedInterviewerId || assignedInterviewerName) {
            return res.status(403).json({ success: false, message: 'Forbidden: Interviewers cannot reassign other interviewers.' });
          }
          if (!matchesActorPerson(existing.assignedInterviewerId, existing.assignedInterviewerName, actor)) {
            return res.status(403).json({ success: false, message: 'Forbidden: You can only route your own assigned interview candidates to Placement.' });
          }
          if (normalizeMatchStr(existing.latestInterviewResult) !== 'selected') {
            return res.status(400).json({ success: false, message: 'Complete interview evaluation as Selected before sending to Placement.' });
          }
        }

        let resolvedCoordId = assignedCoordinatorId;
        let resolvedCoordName = assignedCoordinatorName;
        if (autoAssignCoordinator && !resolvedCoordId && !resolvedCoordName) {
          const defaultCoord = await resolveDefaultPlacementCoordinator(db);
          if (!defaultCoord) {
            return res.status(400).json({ success: false, message: 'No active Placement Coordinator found in Employees directory.' });
          }
          resolvedCoordId = defaultCoord.id;
          resolvedCoordName = defaultCoord.name;
        }

        let nextStage = pipelineStage ?? null;
        let verificationGate = null;
        if (resolvedCoordId || resolvedCoordName) {
          const candRow = await db.get('SELECT * FROM candidates WHERE id = ? LIMIT 1', [candidateId]).catch(() => null);
          const profRow = await db.get('SELECT * FROM candidate_profiles WHERE id = ? LIMIT 1', [candidateId]).catch(() => null);
          const jobLoc = existing.jobLocation || '';
          const isDom = /india|chennai|mumbai|bangalore|delhi|hyderabad|domestic/i.test(jobLoc);

          if (normalizeMatchStr(existing.latestInterviewResult) === 'selected') {
            await ensureSelectedCandidateVisaCase(db, {
              candidateId,
              candidateName: candRow?.name || profRow?.name || candidateId,
              candidateEmail: candRow?.email || profRow?.email || '',
              candidatePhone: candRow?.phone || profRow?.phone || '',
              jobTitle: existing.jobTitle || '',
              jobLocation: jobLoc,
              isDomestic: isDom,
              actor
            });
          }

          verificationGate = await evaluateCandidatePlacementClearance(db, {
            candidateId,
            candidateEmail: candRow?.email || profRow?.email || '',
            isDomestic: isDom
          });

          if (!nextStage) {
            nextStage = verificationGate.clearedForPlacement ? 'Selection Confirmed' : 'Visa & Verification Pending';
          }
        }

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            assignedInterviewerId = COALESCE(?, assignedInterviewerId),
            assignedInterviewerName = COALESCE(?, assignedInterviewerName),
            assignedCoordinatorId = COALESCE(?, assignedCoordinatorId),
            assignedCoordinatorName = COALESCE(?, assignedCoordinatorName),
            pipelineStage = COALESCE(?, pipelineStage),
            finalPlacementStatus = COALESCE(?, finalPlacementStatus),
            updatedAt = ?
           WHERE candidateId = ?`,
          [
            assignedInterviewerId ?? null,
            assignedInterviewerName ?? null,
            resolvedCoordId ?? null,
            resolvedCoordName ?? null,
            nextStage,
            nextStage,
            now,
            candidateId
          ]
        );

        const targetCoordName = resolvedCoordName || existing.assignedCoordinatorName;
        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: targetCoordName ? `Assigned to Placement Coordinator (${targetCoordName})` : 'Updated Workflow Assignment',
          previousStatus: existing.pipelineStage,
          newStatus: nextStage || existing.pipelineStage,
          remarks: remarks || `Interviewer: ${assignedInterviewerName || existing.assignedInterviewerName || '—'}, Coordinator: ${targetCoordName || '—'}`
        });

        if (targetCoordName) {
          const notifTitle = verificationGate?.clearedForPlacement
            ? 'Assigned for Placement — Verified & Ready'
            : 'Assigned to Placement — Visa & Verification Pending';
          const notifMsg = verificationGate?.clearedForPlacement
            ? `Candidate ${candidateId} has been assigned to ${targetCoordName} and cleared Visa & Verification for Placement.`
            : `Candidate ${candidateId} assigned to ${targetCoordName}. Pending Visa & Verification (${(verificationGate?.blockers || []).join('; ') || 'Check required'}).`;
          await db.run(
            `INSERT INTO recruitment_notifications (id, candidateId, candidateName, targetRole, title, message, type, isRead, createdAt)
             VALUES (?, ?, ?, 'Placement Coordinator', ?, ?, 'workflow', 0, ?)`,
            [`NTF-PLC-${candidateId}-${Date.now()}`, candidateId, candidateId, notifTitle, notifMsg, now]
          ).catch(() => {});
        }

        res.json({ success: true, assignedCoordinatorId: resolvedCoordId || existing.assignedCoordinatorId || '', assignedCoordinatorName: targetCoordName, pipelineStage: nextStage || existing.pipelineStage, verificationGate });
      } catch (err) {
        console.error('Assign error:', err);
        res.status(500).json({ success: false, message: 'Failed to update assignment.' });
      }
    }
  );

  // 4. Schedule / Reschedule / Coordinate Interview Round (Placement Coordinator, HR Lead, Super Admin)
  app.post(
    '/api/interview-placement/interviews/schedule',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin', 'HR Lead'],
      'Forbidden: Only Placement Coordinator, HR Lead, or Super Admin can schedule or reschedule interviews.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const {
          id,
          candidateId,
          candidateName,
          jobId = '',
          jobTitle = '',
          companyName = '',
          roundNumber = 1,
          roundName = 'Round 1',
          interviewerId = '',
          interviewerName = '',
          interviewDate,
          interviewTime,
          interviewMode = 'Online',
          meetingLink = '',
          officeLocation = '',
          instructions = '',
          status = 'Scheduled',
          availabilityConfirmed = false,
          sendDetailsToCandidate = false
        } = req.body || {};

        if (!candidateId || !interviewDate || !interviewTime) {
          return res.status(400).json({ success: false, message: 'Candidate, interview date, and time are required.' });
        }

        const actor = getActor(req);
        const existingPipeline = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (actor.employeeRole === 'Placement Coordinator' && existingPipeline && !canCoordinatorManageCandidate(existingPipeline, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }

        const isCompanyInterviewFlow = Boolean(req.body?.isCompanyInterview || actor.employeeRole === 'Placement Coordinator');
        if (isCompanyInterviewFlow) {
          const hasSent = Boolean(
            existingPipeline?.sent_date ||
            existingPipeline?.sent_company_name ||
            existingPipeline?.pipelineStage === 'Submitted to Employer' ||
            (existingPipeline?.placement_status && existingPipeline.placement_status !== 'New')
          );
          if (!hasSent) {
            return res.status(400).json({
              success: false,
              message: 'Invalid transition: Candidate must be Sent to Company before scheduling a company interview.'
            });
          }

          const resolvedMode = interviewMode === 'Offline' ? 'Onsite' : (interviewMode || 'Online');
          if (!['Online', 'Onsite', 'Phone'].includes(resolvedMode)) {
            return res.status(400).json({ success: false, message: 'Interview mode must be Online, Onsite, or Phone.' });
          }
          const allowedCompanyStatuses = ['Scheduled', 'Completed', 'Cancelled', 'No Show'];
          const resolvedStatus = allowedCompanyStatuses.includes(status) ? status : 'Scheduled';
          const todayIso = new Date().toISOString().slice(0, 10);
          if (resolvedStatus === 'Scheduled' && String(interviewDate).slice(0, 10) < todayIso) {
            return res.status(400).json({ success: false, message: 'Interview date cannot be in the past.' });
          }
          if (resolvedMode === 'Online' && !String(meetingLink || '').trim()) {
            return res.status(400).json({ success: false, message: 'Meeting link is required for Online company interviews.' });
          }

          const resolvedCompany = String(companyName || existingPipeline?.sent_company_name || existingPipeline?.companyName || '').trim();
          const resolvedPosition = String(jobTitle || existingPipeline?.jobTitle || '').trim();
          const resolvedVenue = String(req.body?.venue || officeLocation || '').trim();
          const resolvedContact = String(req.body?.companyContact || '').trim();
          const resolvedNotes = String(req.body?.notes || instructions || '').trim();
          const now = new Date().toISOString();

          const existingCi = await db.get('SELECT * FROM company_interviews WHERE candidateId = ? ORDER BY createdAt DESC LIMIT 1', [candidateId]).catch(() => null);
          const ciId = existingCi?.id || `CI-${candidateId}`;

          if (existingCi) {
            await db.run(
              `UPDATE company_interviews SET
                companyName = ?, jobTitle = ?, interviewDate = ?, interviewTime = ?, interviewMode = ?,
                meetingLink = ?, venue = ?, companyContact = ?, notes = ?, status = ?, updatedAt = ?
               WHERE id = ?`,
              [resolvedCompany, resolvedPosition, interviewDate, interviewTime, resolvedMode, String(meetingLink || '').trim(), resolvedVenue, resolvedContact, resolvedNotes, resolvedStatus, now, ciId]
            );
          } else {
            await db.run(
              `INSERT INTO company_interviews (
                id, candidateId, companyName, jobTitle, interviewDate, interviewTime, interviewMode,
                meetingLink, venue, companyContact, notes, status, createdBy, createdAt, updatedAt
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [ciId, candidateId, resolvedCompany, resolvedPosition, interviewDate, interviewTime, resolvedMode, String(meetingLink || '').trim(), resolvedVenue, resolvedContact, resolvedNotes, resolvedStatus, actor.employeeName, now, now]
            );
          }

          const currentPlacementStatus = existingPipeline?.placement_status || '';
          const preserveLaterStage = ['Selected', 'Rejected', 'On Hold', 'Offer Released', 'Offer Accepted', 'Offer Declined', 'Joined'].includes(currentPlacementStatus);
          if (preserveLaterStage && resolvedStatus !== 'Completed') {
            return res.status(400).json({
              success: false,
              message: `Invalid transition: Cannot set interview status to "${resolvedStatus}" after placement has progressed to "${currentPlacementStatus}".`
            });
          }
          const nextPlacementStatus = preserveLaterStage
            ? currentPlacementStatus
            : (resolvedStatus === 'Completed' ? 'Interview Completed' : 'Interview Scheduled');
          const nextStage = preserveLaterStage
            ? existingPipeline?.pipelineStage
            : (resolvedStatus === 'Completed' ? 'Interview Completed' : 'Interview Scheduled');

          await db.run(
            `UPDATE recruitment_pipeline_records SET
              interviewStatus = ?,
              placement_status = ?,
              pipelineStage = ?,
              updatedAt = ?
             WHERE candidateId = ?`,
            [resolvedStatus, nextPlacementStatus, nextStage, now, candidateId]
          );

          await addActivityAndNotify(db, {
            candidateId,
            candidateName,
            employeeName: actor.employeeName,
            employeeRole: actor.employeeRole,
            action: existingCi ? 'Company Interview Updated' : 'Company Interview Scheduled',
            previousStatus: existingCi?.status || existingPipeline?.interviewStatus || 'Sent to Company',
            newStatus: resolvedStatus,
            remarks: `${resolvedCompany} • ${interviewDate} at ${interviewTime} (${resolvedMode})${meetingLink ? ` • ${meetingLink}` : ''}${resolvedVenue ? ` • ${resolvedVenue}` : ''}`,
            notifyTitle: existingCi ? 'Company Interview Updated' : 'Company Interview Scheduled',
            notifyMessage: `${candidateName || candidateId} — ${resolvedCompany} interview (${resolvedStatus}) on ${interviewDate} at ${interviewTime} (${resolvedMode}).`,
            targetRole: 'Placement Coordinator'
          });

          const savedCi = await db.get('SELECT * FROM company_interviews WHERE id = ?', [ciId]);
          return res.status(existingCi ? 200 : 201).json({ success: true, companyInterview: savedCi });
        }

        // Resolve canonical interviewer ID & name from employees when provided
        let canonicalIntId = interviewerId;
        let canonicalIntName = interviewerName;
        if (interviewerId || interviewerName) {
          const allEmps = await db.all('SELECT * FROM employees').catch(() => []);
          const emp = (allEmps || []).find(
            (e) =>
              (interviewerId && (e.employeeId === interviewerId || e.id === interviewerId)) ||
              (interviewerName && normalizeMatchStr(e.name) === normalizeMatchStr(interviewerName))
          );
          if (emp) {
            canonicalIntId = emp.employeeId || emp.id;
            canonicalIntName = emp.name;
          }
        }

        const now = new Date().toISOString();
        const roundId = id || `RND-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        const existingRound = id ? await db.get('SELECT * FROM interview_rounds WHERE id = ?', [id]) : null;
        if (existingRound) {
          await db.run(
            `UPDATE interview_rounds SET
              roundNumber = ?, roundName = ?, interviewerId = ?, interviewerName = ?,
              interviewDate = ?, interviewTime = ?, interviewMode = ?, meetingLink = ?,
              officeLocation = ?, instructions = ?, status = ?, updatedAt = ?
             WHERE id = ?`,
            [roundNumber, roundName, canonicalIntId, canonicalIntName, interviewDate, interviewTime, interviewMode, meetingLink, officeLocation, instructions, status, now, id]
          );
        } else {
          await db.run(
            `INSERT INTO interview_rounds (
              id, candidateId, jobId, jobTitle, companyName, roundNumber, roundName,
              interviewerId, interviewerName, interviewDate, interviewTime, interviewMode,
              meetingLink, officeLocation, instructions, status, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [roundId, candidateId, jobId, jobTitle, companyName, roundNumber, roundName, canonicalIntId, canonicalIntName, interviewDate, interviewTime, interviewMode, meetingLink, officeLocation, instructions, status, now, now]
          );
        }

        const nextPipelineStage = status === 'Completed' ? 'Interview Completed' : (status === 'Confirmed' ? 'Interview Confirmed' : 'Interview Scheduled');
        await db.run(
          `UPDATE recruitment_pipeline_records SET
            interviewStatus = ?,
            assignedInterviewerId = COALESCE(NULLIF(?, ''), assignedInterviewerId),
            assignedInterviewerName = COALESCE(NULLIF(?, ''), assignedInterviewerName),
            pipelineStage = ?,
            updatedAt = ?
           WHERE candidateId = ?`,
          [status, canonicalIntId, canonicalIntName, nextPipelineStage, now, candidateId]
        );

        await db.run(
          `INSERT INTO interviews (id, candidateId, candidateName, jobId, jobTitle, company, date, time, platform, status, meetingLink, panelists, roundType)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [roundId, candidateId, candidateName || '', jobId, jobTitle, companyName, interviewDate, interviewTime, interviewMode, status, meetingLink, canonicalIntName, roundName]
        ).catch(() => {});

        const isReschedule = Boolean(existingRound || status === 'Rescheduled');
        await addActivityAndNotify(db, {
          candidateId,
          candidateName,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: isReschedule ? 'Interview Rescheduled' : 'Interview Scheduled',
          previousStatus: existingRound?.status || existingPipeline?.interviewStatus || 'Scheduling Pending',
          newStatus: status,
          remarks: `${roundName} on ${interviewDate} at ${interviewTime} (${interviewMode})${meetingLink ? ` • Link: ${meetingLink}` : ''}${officeLocation ? ` • Venue: ${officeLocation}` : ''}`,
          notifyTitle: isReschedule ? 'Interview Rescheduled' : 'New Interview Assigned',
          notifyMessage: `${roundName} for ${candidateName || candidateId} scheduled on ${interviewDate} at ${interviewTime} (${interviewMode}) — Interviewer: ${canonicalIntName || 'Assigned'}.`,
          targetRole: 'Interviewer'
        });

        if (availabilityConfirmed) {
          await addActivityAndNotify(db, {
            candidateId,
            candidateName,
            employeeName: actor.employeeName,
            employeeRole: actor.employeeRole,
            action: 'Communication: Availability Confirmed',
            previousStatus: existingPipeline?.interviewStatus || 'Confirmation Pending',
            newStatus: status,
            remarks: `Candidate availability confirmed for ${interviewDate} at ${interviewTime}.`
          });
        }

        if (sendDetailsToCandidate) {
          await addActivityAndNotify(db, {
            candidateId,
            candidateName,
            employeeName: actor.employeeName,
            employeeRole: actor.employeeRole,
            action: 'Communication: Interview Details Sent',
            previousStatus: status,
            newStatus: status,
            remarks: `Shared interview details (${interviewMode} • ${interviewDate} ${interviewTime}${meetingLink ? ` • ${meetingLink}` : ''}${officeLocation ? ` • ${officeLocation}` : ''}).`
          });
        }

        const saved = await db.get('SELECT * FROM interview_rounds WHERE id = ?', [roundId]);
        res.status(201).json({ success: true, round: saved });
      } catch (err) {
        console.error('Schedule interview error:', err);
        res.status(500).json({ success: false, message: 'Failed to schedule interview.' });
      }
    }
  );

  // 4b. Interviewer Live Session Init (allows assigned Interviewer to evaluate an unscheduled/assigned candidate directly)
  const startLiveLockMap = new Map();
  app.post(
    '/api/interview-placement/interviews/start-live',
    requireAllowedRoles(
      ['Interviewer', 'Super Admin', 'Admin', 'HR Lead'],
      'Forbidden: Only authorized Interviewers can initialize a live interview session.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { candidateId, roundName = 'Round 1 — Technical Assessment', interviewMode = 'Online' } = req.body || {};
        if (!candidateId) {
          return res.status(400).json({ success: false, message: 'Candidate ID is required.' });
        }

        const existingPipeline = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (!existingPipeline) {
          return res.status(404).json({ success: false, message: 'Candidate workflow record not found.' });
        }

        const actor = getActor(req);
        if (actor.employeeRole === 'Interviewer' && !matchesActorPerson(existingPipeline.assignedInterviewerId, existingPipeline.assignedInterviewerName, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Only interviews assigned to you can be evaluated.' });
        }

        if (startLiveLockMap.has(candidateId)) {
          const round = await startLiveLockMap.get(candidateId);
          return res.json({ success: true, round });
        }

        const runStartLive = async () => {
          await db.refreshTable?.('interview_rounds', 0);
          const existingRounds = await db.all('SELECT * FROM interview_rounds WHERE candidateId = ? ORDER BY roundNumber DESC, createdAt ASC', [candidateId]).catch(() => []);
          const openRound = (existingRounds || []).find((r) => !String(r.finalRecommendation || '').trim());
          if (openRound) {
            return { created: false, round: openRound };
          }

          const nextRoundNum = (existingRounds || []).reduce((m, r) => Math.max(m, Number(r.roundNumber || 0)), 0) + 1;
          const now = new Date().toISOString();
          const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
          const todayDate = nowIst.toISOString().slice(0, 10);
          const nowTime = nowIst.toISOString().slice(11, 16);
          const roundId = `RND-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

          await db.run(
            `INSERT INTO interview_rounds (
              id, candidateId, jobId, jobTitle, companyName, roundNumber, roundName,
              interviewerId, interviewerName, interviewDate, interviewTime, interviewMode,
              meetingLink, officeLocation, instructions, status, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'Revival International Hub', 'Live evaluation started by Interviewer', 'Confirmed', ?, ?)`,
            [
              roundId,
              candidateId,
              existingPipeline.jobId || '',
              existingPipeline.jobTitle || '',
              existingPipeline.companyName || '',
              nextRoundNum,
              nextRoundNum > 1 ? `Round ${nextRoundNum} — Assessment` : roundName,
              existingPipeline.assignedInterviewerId || actor.employeeId,
              existingPipeline.assignedInterviewerName || actor.employeeName,
              todayDate,
              nowTime,
              interviewMode,
              now,
              now
            ]
          );

          await db.run(
            `UPDATE recruitment_pipeline_records SET interviewStatus = 'Confirmed', pipelineStage = 'Interview Confirmed', updatedAt = ? WHERE candidateId = ?`,
            [now, candidateId]
          );

          const saved = await db.get('SELECT * FROM interview_rounds WHERE id = ?', [roundId]);
          return { created: true, round: saved };
        };

        const lockPromise = runStartLive().then((r) => r.round);
        startLiveLockMap.set(candidateId, lockPromise);
        try {
          const savedRound = await lockPromise;
          res.status(201).json({ success: true, round: savedRound });
        } finally {
          if (startLiveLockMap.get(candidateId) === lockPromise) {
            startLiveLockMap.delete(candidateId);
          }
        }
      } catch (err) {
        console.error('Start live interview error:', err);
        res.status(500).json({ success: false, message: 'Failed to start interview session.' });
      }
    }
  );

  // 5. Update Interview Round Status / Attendance (blocks marking Completed without evaluation!)
  app.patch(
    '/api/interview-placement/interviews/:roundId/status',
    requireAllowedRoles(
      ['Interviewer', 'Placement Coordinator', 'Super Admin', 'Admin', 'HR Lead'],
      'Forbidden: Your role cannot update interview status.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { roundId } = req.params;
        const { status, candidateName, notes = '' } = req.body || {};
        const actor = getActor(req);
        const now = new Date().toISOString();

        const compInt = await db.get('SELECT * FROM company_interviews WHERE id = ?', [roundId]).catch(() => null);
        if (compInt) {
          const pipeline = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [compInt.candidateId]);
          if (actor.employeeRole === 'Placement Coordinator' && pipeline && !canCoordinatorManageCandidate(pipeline, actor)) {
            return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
          }
          const allowedCompStatuses = ['Scheduled', 'Completed', 'Cancelled', 'No Show'];
          if (!allowedCompStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: 'Company interview status must be Scheduled, Completed, Cancelled, or No Show.' });
          }
          await db.run('UPDATE company_interviews SET status = ?, updatedAt = ? WHERE id = ?', [status, now, roundId]);
          const currentPlacementStatus = pipeline?.placement_status || '';
          const preserveLaterStage = ['Selected', 'Rejected', 'On Hold', 'Offer Released', 'Offer Accepted', 'Offer Declined', 'Joined'].includes(currentPlacementStatus);
          if (preserveLaterStage && status !== 'Completed') {
            return res.status(400).json({
              success: false,
              message: `Invalid transition: Cannot set interview status to "${status}" after placement has progressed to "${currentPlacementStatus}".`
            });
          }
          const nextPlacementStatus = preserveLaterStage
            ? currentPlacementStatus
            : (status === 'Completed' ? 'Interview Completed' : 'Interview Scheduled');
          const nextStage = preserveLaterStage
            ? pipeline?.pipelineStage
            : (status === 'Completed' ? 'Interview Completed' : 'Interview Scheduled');
          await db.run(
            'UPDATE recruitment_pipeline_records SET interviewStatus = ?, placement_status = ?, pipelineStage = ?, updatedAt = ? WHERE candidateId = ?',
            [status, nextPlacementStatus, nextStage, now, compInt.candidateId]
          );
          await addActivityAndNotify(db, {
            candidateId: compInt.candidateId,
            candidateName: candidateName || compInt.candidateId,
            employeeName: actor.employeeName,
            employeeRole: actor.employeeRole,
            action: `Company Interview Status Changed to ${status}`,
            previousStatus: compInt.status,
            newStatus: status,
            remarks: notes,
            targetRole: 'Placement Coordinator'
          });
          return res.json({ success: true });
        }

        const round = await db.get('SELECT * FROM interview_rounds WHERE id = ?', [roundId]);
        if (!round) {
          return res.status(404).json({ success: false, message: 'Interview round not found.' });
        }

        const pipeline = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [round.candidateId]);
        if (actor.employeeRole === 'Interviewer') {
          const isAssigned =
            matchesActorPerson(round.interviewerId, round.interviewerName, actor) ||
            (pipeline && matchesActorPerson(pipeline.assignedInterviewerId, pipeline.assignedInterviewerName, actor));
          if (!isAssigned) {
            return res.status(403).json({ success: false, message: 'Forbidden: You can only update interviews assigned to you.' });
          }
        } else if (actor.employeeRole === 'Placement Coordinator' && pipeline) {
          if (!canCoordinatorManageCandidate(pipeline, actor)) {
            return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
          }
        }

        if (status === 'Completed' && !round.finalRecommendation) {
          return res.status(400).json({
            success: false,
            message: 'Interview evaluation is mandatory before marking the interview as Completed.'
          });
        }

        await db.run('UPDATE interview_rounds SET status = ?, updatedAt = ? WHERE id = ?', [status, now, roundId]);
        await db.run('UPDATE recruitment_pipeline_records SET interviewStatus = ?, updatedAt = ? WHERE candidateId = ?', [status, now, round.candidateId]);

        await addActivityAndNotify(db, {
          candidateId: round.candidateId,
          candidateName: candidateName || round.candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Interview Status Changed to ${status}`,
          previousStatus: round.status,
          newStatus: status,
          remarks: notes
        });

        res.json({ success: true });
      } catch (err) {
        console.error('Update interview status error:', err);
        res.status(500).json({ success: false, message: 'Failed to update interview status.' });
      }
    }
  );

  // 6. Submit Mandatory Interview Evaluation (Strictly Interviewer / Super Admin / Admin; BLOCKED for Placement Coordinator)
  app.post(
    '/api/interview-placement/interviews/:roundId/evaluate',
    requireAllowedRoles(
      ['Interviewer', 'Super Admin', 'Admin'],
      'Forbidden: Only authorized Interviewers can submit or modify interview evaluations.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { roundId } = req.params;
        const {
          candidateName,
          scoreCommunication,
          scoreTechnical,
          scoreJobKnowledge,
          scoreExperience,
          scoreProblemSolving,
          scoreConfidence,
          scoreOverall,
          strengths = '',
          areasOfImprovement = '',
          interviewerRemarks = '',
          finalRecommendation
        } = req.body || {};

        const coreScores = [
          Number(scoreTechnical),
          Number(scoreCommunication),
          Number(scoreProblemSolving),
          Number(scoreJobKnowledge),
          Number(scoreOverall)
        ];
        if (coreScores.some((s) => Number.isNaN(s) || s < 1 || s > 5)) {
          return res.status(400).json({ success: false, message: 'All evaluation criteria must be rated between 1 and 5.' });
        }

        const optExp = Number(scoreExperience);
        const optConf = Number(scoreConfidence);
        const effExp = (!Number.isNaN(optExp) && optExp >= 1 && optExp <= 5) ? optExp : Number(scoreOverall);
        const effConf = (!Number.isNaN(optConf) && optConf >= 1 && optConf <= 5) ? optConf : Number(scoreOverall);
        const providedScores = [
          Number(scoreTechnical),
          Number(scoreCommunication),
          Number(scoreProblemSolving),
          Number(scoreJobKnowledge),
          Number(scoreOverall),
          ...((!Number.isNaN(optExp) && optExp >= 1 && optExp <= 5) ? [optExp] : []),
          ...((!Number.isNaN(optConf) && optConf >= 1 && optConf <= 5) ? [optConf] : [])
        ];

        const validRecs = ['Selected', 'Rejected', 'On Hold', 'Next Round Recommended', 'Second Round Required', 'Re-interview Required'];
        if (!validRecs.includes(finalRecommendation)) {
          return res.status(400).json({ success: false, message: 'Valid Interview Recommendation is required.' });
        }

        const round = await db.get('SELECT * FROM interview_rounds WHERE id = ?', [roundId]);
        if (!round) {
          return res.status(404).json({ success: false, message: 'Interview round not found.' });
        }

        const actor = getActor(req);
        const pipeline = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [round.candidateId]);
        if (actor.employeeRole === 'Interviewer') {
          const isAssigned =
            matchesActorPerson(round.interviewerId, round.interviewerName, actor) ||
            (pipeline && matchesActorPerson(pipeline.assignedInterviewerId, pipeline.assignedInterviewerName, actor));
          if (!isAssigned) {
            return res.status(403).json({ success: false, message: 'Forbidden: You can only evaluate interviews assigned to you.' });
          }
        }

        const avg = Number((providedScores.reduce((a, b) => a + b, 0) / providedScores.length).toFixed(2));
        const now = new Date().toISOString();

        await db.run(
          `UPDATE interview_rounds SET
            status = 'Completed',
            scoreCommunication = ?, scoreTechnical = ?, scoreJobKnowledge = ?,
            scoreExperience = ?, scoreProblemSolving = ?, scoreConfidence = ?, scoreOverall = ?,
            averageScore = ?, strengths = ?, areasOfImprovement = ?,
            interviewerRemarks = ?, finalRecommendation = ?, evaluatedBy = ?, evaluatedAt = ?, updatedAt = ?
           WHERE id = ?`,
          [
            Number(scoreCommunication), Number(scoreTechnical), Number(scoreJobKnowledge),
            effExp, Number(scoreProblemSolving), effConf, Number(scoreOverall),
            avg, strengths, areasOfImprovement, interviewerRemarks, finalRecommendation,
            actor.employeeName, now, now, roundId
          ]
        );

        let newPipelineStage = 'Interview Completed';
        let newFinalPlacementStatus = pipeline?.finalPlacementStatus || 'Placement In Progress';
        let notifyTitle = 'Interview Evaluation Submitted';
        let notifyMessage = `${candidateName || round.candidateId} evaluated by ${actor.employeeName}: ${finalRecommendation} (Score ${avg}/5).`;
        let verificationGate = null;

        if (finalRecommendation === 'Selected') {
          const candRow = await db.get('SELECT * FROM candidates WHERE id = ? LIMIT 1', [round.candidateId]).catch(() => null);
          const profRow = await db.get('SELECT * FROM candidate_profiles WHERE id = ? LIMIT 1', [round.candidateId]).catch(() => null);
          const jobLoc = pipeline?.jobLocation || round.jobLocation || '';
          const isDom = /india|chennai|mumbai|bangalore|delhi|hyderabad|domestic/i.test(jobLoc);

          await ensureSelectedCandidateVisaCase(db, {
            candidateId: round.candidateId,
            candidateName: candidateName || candRow?.name || profRow?.name || round.candidateId,
            candidateEmail: candRow?.email || profRow?.email || '',
            candidatePhone: candRow?.phone || profRow?.phone || '',
            jobTitle: pipeline?.jobTitle || round.jobTitle || '',
            jobLocation: jobLoc,
            isDomestic: isDom,
            actor
          });

          verificationGate = await evaluateCandidatePlacementClearance(db, {
            candidateId: round.candidateId,
            candidateEmail: candRow?.email || profRow?.email || '',
            isDomestic: isDom
          });

          if (verificationGate.clearedForPlacement) {
            newPipelineStage = 'Selection Confirmed';
            newFinalPlacementStatus = 'Selection Confirmed';
            notifyTitle = 'Candidate Selected & Verified — Ready for Placement';
            notifyMessage = `${candidateName || round.candidateId} passed interview (${avg}/5) and Visa/Documents are verified — Ready for Placement Coordinator.`;
          } else {
            newPipelineStage = 'Visa & Verification Pending';
            newFinalPlacementStatus = 'Visa & Verification Pending';
            notifyTitle = 'Candidate Selected — Visa & Verification Check Required';
            notifyMessage = `${candidateName || round.candidateId} passed interview (${avg}/5). Pending Visa & Verification (${verificationGate.blockers.join('; ')}) before Placement.`;
          }
        } else if (finalRecommendation === 'Rejected') {
          newPipelineStage = 'Rejected';
          newFinalPlacementStatus = 'Rejected';
          notifyTitle = 'Candidate Rejected in Interview';
          notifyMessage = `${candidateName || round.candidateId} was marked Rejected by ${actor.employeeName}. Remarks: ${interviewerRemarks}`;
        } else if (finalRecommendation === 'On Hold') {
          newPipelineStage = 'On Hold';
        } else if (['Next Round Recommended', 'Second Round Required', 'Re-interview Required'].includes(finalRecommendation)) {
          newPipelineStage = 'Next Round Recommended';
          notifyTitle = 'Next Interview Round Recommended';
          notifyMessage = `${actor.employeeName} recommended next round for ${candidateName || round.candidateId} (${avg}/5). Please coordinate schedule.`;
        }

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            interviewStatus = 'Completed',
            latestInterviewResult = ?,
            latestInterviewScore = ?,
            pipelineStage = ?,
            finalPlacementStatus = ?,
            rejectionReason = ?,
            updatedAt = ?
           WHERE candidateId = ?`,
          [
            finalRecommendation,
            avg,
            newPipelineStage,
            newFinalPlacementStatus,
            finalRecommendation === 'Rejected' ? interviewerRemarks : '',
            now,
            round.candidateId
          ]
        );

        await addActivityAndNotify(db, {
          candidateId: round.candidateId,
          candidateName: candidateName || round.candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Interview Evaluation: ${finalRecommendation}`,
          previousStatus: round.status,
          newStatus: newPipelineStage,
          remarks: `Avg Score: ${avg}/5 • Strengths: ${strengths} • Feedback: ${interviewerRemarks}`,
          notifyTitle,
          notifyMessage,
          targetRole: 'Placement Coordinator'
        });

        await db.run(
          `INSERT INTO recruitment_notifications (id, candidateId, candidateName, targetRole, title, message, type, isRead, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, 'workflow', 0, ?)`,
          [`NTF-HROPS-${round.candidateId}-${Date.now()}`, round.candidateId, candidateName || round.candidateId, 'HR Operations', notifyTitle, notifyMessage, now]
        ).catch(() => {});

        res.json({ success: true, averageScore: avg, newPipelineStage, finalRecommendation, verificationGate });
      } catch (err) {
        console.error('Evaluate interview error:', err);
        res.status(500).json({ success: false, message: 'Failed to submit interview evaluation.' });
      }
    }
  );

  // 6b. Candidate & Company Communication History / Interview Reminders (Placement Coordinator, HR Ops, Super Admin)
  app.post(
    '/api/interview-placement/placement/:candidateId/communication',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin', 'HR Operations', 'HR Lead'],
      'Forbidden: Interviewers cannot log placement communications.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { candidateId } = req.params;
        const {
          candidateName = '',
          communicationType = 'Candidate Follow-up',
          channel = 'Phone / Email',
          notes = '',
          sendReminder = false,
          nextStepStatus = ''
        } = req.body || {};

        if (!String(notes).trim() && !sendReminder) {
          return res.status(400).json({ success: false, message: 'Communication notes are required.' });
        }

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (!existing) {
          return res.status(404).json({ success: false, message: 'Candidate record not found.' });
        }

        const actor = getActor(req);
        if (actor.employeeRole === 'Placement Coordinator') {
          if (!canCoordinatorManageCandidate(existing, actor)) {
            return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
          }
        }

        const now = new Date().toISOString();
        const isEmailChannel = /email/i.test(String(channel || ''));
        let deliveryStatus = isEmailChannel ? 'Pending' : 'Logged';
        let deliveryError = '';

        if (isEmailChannel) {
          const [candRow, profRow, appRow, visaRow] = await Promise.all([
            db.get('SELECT name, email FROM candidates WHERE id = ? LIMIT 1', [candidateId]).catch(() => null),
            db.get('SELECT name, email FROM candidate_profiles WHERE id = ? OR userId = ? LIMIT 1', [candidateId, candidateId]).catch(() => null),
            db.get('SELECT applicantName, applicantEmail FROM candidate_applications WHERE candidateId = ? ORDER BY appliedDate DESC LIMIT 1', [candidateId]).catch(() => null),
            db.get('SELECT candidateName, candidateEmail FROM visa_verification_cases WHERE candidateId = ? OR candidateKey = ? LIMIT 1', [candidateId, candidateId]).catch(() => null)
          ]);
          const toEmail = candRow?.email || profRow?.email || appRow?.applicantEmail || visaRow?.candidateEmail || '';
          const resolvedCandName = candidateName || candRow?.name || profRow?.name || appRow?.applicantName || visaRow?.candidateName || candidateId;
          if (!toEmail) {
            deliveryStatus = 'Failed';
            deliveryError = 'No candidate email address found.';
          } else {
            const subject = `${communicationType} — The Revival International`;
            const html = `
              <div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
                <h2 style="margin:0 0 8px;color:#0f172a;">${communicationType}</h2>
                <p style="color:#475569;margin:0 0 16px;">Dear ${resolvedCandName},</p>
                <p style="color:#0f172a;line-height:1.6;white-space:pre-line;">${String(notes || 'Please find your placement update below.').replace(/</g, '&lt;')}</p>
                ${sendReminder ? `<p style="margin-top:14px;padding:10px 14px;background:#fef3c7;border-radius:8px;color:#92400e;font-weight:600;">Reminder: Please ensure your availability for your scheduled company interview.</p>` : ''}
                <p style="margin-top:20px;font-size:12px;color:#64748b;">Sent by ${actor.employeeName} (${actor.employeeRole}) • The Revival International</p>
              </div>
            `;
            const mailRes = await safeSendMail({ to: toEmail, subject, html });
            if (mailRes?.ok) {
              deliveryStatus = 'Sent';
            } else {
              deliveryStatus = 'Failed';
              deliveryError = mailRes?.error || 'Email delivery failed';
            }
          }
        }

        const actionLabel = sendReminder
          ? `Communication: Interview Reminder Sent (${channel})`
          : `Communication: ${communicationType} (${channel})`;

        if (nextStepStatus) {
          await db.run(
            `UPDATE recruitment_pipeline_records SET interviewStatus = ?, updatedAt = ? WHERE candidateId = ?`,
            [nextStepStatus, now, candidateId]
          );
        }

        const deliveryTag = isEmailChannel ? ` [Delivery: ${deliveryStatus}${deliveryError ? ` — ${deliveryError}` : ''}]` : '';
        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candidateName || candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: actionLabel,
          previousStatus: existing.interviewStatus || existing.pipelineStage,
          newStatus: nextStepStatus || existing.pipelineStage,
          remarks: `${String(notes).trim() || 'Sent interview reminder notification with schedule details.'}${deliveryTag}`,
          notifyTitle: sendReminder ? 'Interview Reminder Sent' : undefined,
          notifyMessage: sendReminder ? `Reminder sent for ${candidateName || candidateId} by ${actor.employeeName}.` : undefined,
          targetRole: 'Placement Coordinator'
        });

        res.status(201).json({ success: true, action: actionLabel, deliveryStatus, deliveryError });
      } catch (err) {
        console.error('Communication log error:', err);
        res.status(500).json({ success: false, message: 'Failed to log communication.' });
      }
    }
  );

  const requireVerifiedForPlacement = async (db, res, candidateId, existingPipeline) => {
    const pipeline = existingPipeline || await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
    if (!pipeline || normalizeMatchStr(pipeline.latestInterviewResult) !== 'selected') {
      res.status(400).json({
        success: false,
        message: 'Candidate must be marked Selected by Interviewer before moving to Placement.'
      });
      return { ok: false };
    }
    const gate = await evaluateCandidatePlacementClearance(db, { candidateId });
    if (!gate.clearedForPlacement) {
      res.status(400).json({
        success: false,
        code: 'VISA_VERIFICATION_PENDING',
        verificationGate: gate,
        message: `Visa & Verification check required before Placement: ${gate.blockers.join(' • ')}`
      });
      return { ok: false, gate };
    }
    return { ok: true, gate };
  };

  // 7. Placement Coordinator Decision (Approve / Hold / Coordinate Next Round / Reject)
  app.post(
    '/api/interview-placement/placement/:candidateId/decision',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin'],
      'Forbidden: Only Placement Coordinator or Super Admin can manage placement decisions.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { candidateId } = req.params;
        const { decision, remarks = '', candidateName = '' } = req.body || {};

        const valid = [
          'Selection Confirmed',
          'Approved for Company Submission',
          'Offer Processing',
          'On Hold',
          'Return for Re-interview',
          'Coordinate Next Round',
          'Rejected'
        ];
        if (!valid.includes(decision)) {
          return res.status(400).json({ success: false, message: 'Invalid placement decision.' });
        }
        if (!String(remarks).trim()) {
          return res.status(400).json({ success: false, message: 'Remarks are required for every placement decision.' });
        }

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (!existing) {
          return res.status(404).json({ success: false, message: 'Candidate workflow record not found.' });
        }

        const actor = getActor(req);
        if (actor.employeeRole === 'Placement Coordinator' && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }

        if (['Selection Confirmed', 'Approved for Company Submission', 'Offer Processing'].includes(decision)) {
          const check = await requireVerifiedForPlacement(db, res, candidateId, existing);
          if (!check.ok) return;
        }

        const now = new Date().toISOString();
        let nextStage = decision;
        let nextInterviewStatus = existing.interviewStatus;
        if (decision === 'Return for Re-interview' || decision === 'Coordinate Next Round') {
          nextStage = 'Scheduling Pending';
          nextInterviewStatus = 'Scheduling Pending';
        } else if (decision === 'Rejected') {
          nextStage = 'Rejected';
        } else if (decision === 'On Hold') {
          nextStage = 'On Hold';
        }

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            placementDecision = ?,
            placementRemarks = ?,
            placementDecidedBy = ?,
            placementDecidedAt = ?,
            pipelineStage = ?,
            interviewStatus = ?,
            assignedCoordinatorName = COALESCE(NULLIF(assignedCoordinatorName, ''), ?),
            rejectionReason = ?,
            updatedAt = ?
           WHERE candidateId = ?`,
          [
            decision,
            remarks.trim(),
            actor.employeeName,
            now,
            nextStage,
            nextInterviewStatus,
            actor.employeeName,
            decision === 'Rejected' ? remarks.trim() : existing.rejectionReason,
            now,
            candidateId
          ]
        );

        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candidateName || candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Placement Coordination Decision: ${decision}`,
          previousStatus: existing.pipelineStage,
          newStatus: nextStage,
          remarks: remarks.trim()
        });

        res.json({ success: true, pipelineStage: nextStage });
      } catch (err) {
        console.error('Placement decision error:', err);
        res.status(500).json({ success: false, message: 'Failed to record placement decision.' });
      }
    }
  );

  // 8. Employer / Company Submission (Strictly Placement Coordinator / Super Admin / Admin)
  app.post(
    '/api/interview-placement/placement/:candidateId/submissions',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin'],
      'Forbidden: Interviewers cannot manage company submissions or placements.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { candidateId } = req.params;
        const {
          candidateName = '',
          companyName,
          employerContactName = '',
          employerEmail = '',
          jobTitle,
          jobLocation = '',
          proposedSalary = '',
          submissionDate,
          submissionRemarks = '',
          consentRecorded = true,
          status = 'Submitted'
        } = req.body || {};

        if (!companyName || !jobTitle) {
          return res.status(400).json({ success: false, message: 'Company Name and Job Title are required.' });
        }
        if (!consentRecorded) {
          return res.status(400).json({ success: false, message: 'Candidate consent must be recorded before company submission.' });
        }

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        const actor = getActor(req);
        if (actor.employeeRole === 'Placement Coordinator' && existing && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }
        const gateCheck = await requireVerifiedForPlacement(db, res, candidateId, existing);
        if (!gateCheck.ok) return;

        const now = new Date().toISOString();
        const subId = `SUB-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        await db.run(
          `INSERT INTO employer_submissions (
            id, candidateId, companyName, employerContactName, employerEmail,
            jobTitle, jobLocation, proposedSalary, submissionDate, submissionRemarks,
            consentRecorded, status, submittedBy, createdAt, updatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            subId, candidateId, companyName, employerContactName, employerEmail,
            jobTitle, jobLocation, proposedSalary, submissionDate || now.slice(0, 10),
            submissionRemarks, consentRecorded ? 1 : 0, status, actor.employeeName, now, now
          ]
        );

        await db.run(
          `UPDATE recruitment_pipeline_records SET pipelineStage = 'Submitted to Employer', updatedAt = ? WHERE candidateId = ?`,
          [now, candidateId]
        );

        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candidateName || candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Submitted to Employer: ${companyName}`,
          previousStatus: existing?.pipelineStage || 'Selection Confirmed',
          newStatus: 'Submitted to Employer',
          remarks: `${jobTitle} (${jobLocation}) — ${submissionRemarks}`,
          notifyTitle: 'Employer Submission Completed',
          notifyMessage: `${candidateName || candidateId} submitted to ${companyName} for ${jobTitle}.`
        });

        const created = await db.get('SELECT * FROM employer_submissions WHERE id = ?', [subId]);
        res.status(201).json({ success: true, submission: created });
      } catch (err) {
        console.error('Company submission error:', err);
        res.status(500).json({ success: false, message: 'Failed to submit candidate to employer.' });
      }
    }
  );

  app.patch(
    '/api/interview-placement/submissions/:subId/status',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin'],
      'Forbidden: Only Placement Coordinator or Admin can update company submission status.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { subId } = req.params;
        const { status, candidateName = '' } = req.body || {};
        const actor = getActor(req);
        const now = new Date().toISOString();

        const sub = await db.get('SELECT * FROM employer_submissions WHERE id = ?', [subId]);
        if (!sub) return res.status(404).json({ success: false, message: 'Submission not found.' });

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [sub.candidateId]);
        if (actor.employeeRole === 'Placement Coordinator' && existing && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }

        await db.run('UPDATE employer_submissions SET status = ?, updatedAt = ? WHERE id = ?', [status, now, subId]);

        if (status === 'Selected by Employer') {
          await db.run(`UPDATE recruitment_pipeline_records SET pipelineStage = 'Selection Confirmed', updatedAt = ? WHERE candidateId = ?`, [now, sub.candidateId]);
        } else if (status === 'Interview Scheduled') {
          await db.run(`UPDATE recruitment_pipeline_records SET pipelineStage = 'Employer Interview', updatedAt = ? WHERE candidateId = ?`, [now, sub.candidateId]);
        }

        await addActivityAndNotify(db, {
          candidateId: sub.candidateId,
          candidateName: candidateName || sub.candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Employer Submission Status: ${status}`,
          previousStatus: sub.status,
          newStatus: status,
          remarks: `${sub.companyName} — ${sub.jobTitle}`
        });

        res.json({ success: true });
      } catch (err) {
        console.error('Submission status error:', err);
        res.status(500).json({ success: false, message: 'Failed to update submission status.' });
      }
    }
  );

  // 9. Employer Interview Scheduling & Feedback (Strictly Placement Coordinator / Super Admin / Admin)
  app.post(
    '/api/interview-placement/placement/:candidateId/employer-interviews',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin'],
      'Forbidden: Interviewers cannot manage company placement interviews.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { candidateId } = req.params;
        const {
          candidateName = '',
          submissionId = '',
          companyName,
          jobRole,
          interviewRound = 'Round 1',
          employerInterviewer = '',
          interviewDate,
          interviewTime,
          interviewMode = 'Online',
          meetingLink = '',
          instructions = ''
        } = req.body || {};

        if (!companyName || !jobRole || !interviewDate || !interviewTime) {
          return res.status(400).json({ success: false, message: 'Company, Job Role, Date, and Time are required.' });
        }

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        const actor = getActor(req);
        if (actor.employeeRole === 'Placement Coordinator' && existing && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }
        const gateCheck = await requireVerifiedForPlacement(db, res, candidateId, existing);
        if (!gateCheck.ok) return;

        const now = new Date().toISOString();
        const eiId = `EINT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        await db.run(
          `INSERT INTO employer_interviews (
            id, candidateId, submissionId, companyName, jobRole, interviewRound,
            employerInterviewer, interviewDate, interviewTime, interviewMode,
            meetingLink, instructions, feedback, createdBy, createdAt, updatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Awaiting Feedback', ?, ?, ?)`,
          [eiId, candidateId, submissionId, companyName, jobRole, interviewRound, employerInterviewer, interviewDate, interviewTime, interviewMode, meetingLink, instructions, actor.employeeName, now, now]
        );

        await db.run(`UPDATE recruitment_pipeline_records SET pipelineStage = 'Employer Interview', updatedAt = ? WHERE candidateId = ?`, [now, candidateId]);

        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candidateName || candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Employer Interview Scheduled (${companyName})`,
          previousStatus: existing?.pipelineStage || 'Submitted to Employer',
          newStatus: 'Employer Interview',
          remarks: `${interviewRound} on ${interviewDate} at ${interviewTime}`,
          notifyTitle: 'Employer Interview Scheduled',
          notifyMessage: `Employer interview with ${companyName} scheduled for ${candidateName || candidateId} on ${interviewDate}.`
        });

        const created = await db.get('SELECT * FROM employer_interviews WHERE id = ?', [eiId]);
        res.status(201).json({ success: true, employerInterview: created });
      } catch (err) {
        console.error('Employer interview error:', err);
        res.status(500).json({ success: false, message: 'Failed to schedule employer interview.' });
      }
    }
  );

  app.patch(
    '/api/interview-placement/employer-interviews/:eiId/feedback',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin'],
      'Forbidden: Only Placement Coordinator or Admin can record company interview follow-up.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { eiId } = req.params;
        const { feedback, feedbackNotes = '', nextInterviewDate = '', candidateName = '' } = req.body || {};
        const actor = getActor(req);
        const now = new Date().toISOString();

        const ei = await db.get('SELECT * FROM employer_interviews WHERE id = ?', [eiId]);
        if (!ei) return res.status(404).json({ success: false, message: 'Employer interview not found.' });

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [ei.candidateId]);
        if (actor.employeeRole === 'Placement Coordinator' && existing && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }

        await db.run(
          `UPDATE employer_interviews SET feedback = ?, feedbackNotes = ?, nextInterviewDate = ?, updatedAt = ? WHERE id = ?`,
          [feedback, feedbackNotes, nextInterviewDate, now, eiId]
        );

        if (feedback === 'Selected') {
          await db.run(`UPDATE recruitment_pipeline_records SET pipelineStage = 'Selection Confirmed', finalPlacementStatus = 'Selection Confirmed', updatedAt = ? WHERE candidateId = ?`, [now, ei.candidateId]);
        } else if (feedback === 'Rejected') {
          await db.run(`UPDATE recruitment_pipeline_records SET pipelineStage = 'Rejected', rejectionReason = ?, updatedAt = ? WHERE candidateId = ?`, [feedbackNotes, now, ei.candidateId]);
        }

        await addActivityAndNotify(db, {
          candidateId: ei.candidateId,
          candidateName: candidateName || ei.candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Employer Feedback: ${feedback}`,
          previousStatus: ei.feedback,
          newStatus: feedback,
          remarks: feedbackNotes,
          notifyTitle: 'Employer Feedback Received',
          notifyMessage: `${ei.companyName} feedback for ${candidateName || ei.candidateId}: ${feedback}.`
        });

        res.json({ success: true });
      } catch (err) {
        console.error('Employer feedback error:', err);
        res.status(500).json({ success: false, message: 'Failed to record employer feedback.' });
      }
    }
  );

  // 10. Offer & Placement Management (Strictly Placement Coordinator / Super Admin / Admin; BLOCKED for Interviewer)
  app.post(
    '/api/interview-placement/placement/:candidateId/offers',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin'],
      'Forbidden: Interviewers cannot handle offer letters, joining formalities, or placement coordination.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { candidateId } = req.params;
        const {
          candidateName = '',
          submissionId = '',
          offeredJobRole,
          companyName,
          salary = '',
          currency = 'AED',
          benefits = '',
          offerReleaseDate,
          offerExpiryDate = '',
          joiningDate = '',
          actualJoiningDate = '',
          joiningConfirmed = false,
          offerLetterRef = '',
          candidateAcceptance = 'Pending',
          offerStatus = 'Offer Released',
          finalPlacementStatus = 'Offer Released'
        } = req.body || {};

        if (!offeredJobRole || !companyName) {
          return res.status(400).json({ success: false, message: 'Offered Job Role and Company Name are required.' });
        }

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        const actor = getActor(req);
        if (actor.employeeRole === 'Placement Coordinator' && existing && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }
        const gateCheck = await requireVerifiedForPlacement(db, res, candidateId, existing);
        if (!gateCheck.ok) return;

        const now = new Date().toISOString();
        const offerId = `OFF-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        const completedLike = ['Joined', 'Placement Completed', 'Successfully Placed'];
        let safeFinalStatus = finalPlacementStatus;
        if (completedLike.includes(safeFinalStatus) && !joiningConfirmed) {
          safeFinalStatus = 'Joining Pending';
        }
        if (joiningConfirmed) {
          safeFinalStatus = completedLike.includes(finalPlacementStatus) ? finalPlacementStatus : 'Placement Completed';
        }

        const joiningConfirmedAt = joiningConfirmed ? (actualJoiningDate || now) : '';

        await db.run(
          `INSERT INTO placement_offers (
            id, candidateId, submissionId, offeredJobRole, companyName, salary, currency,
            benefits, offerReleaseDate, offerExpiryDate, joiningDate, offerLetterRef,
            candidateAcceptance, offerStatus, finalPlacementStatus, joiningConfirmedAt, createdBy, createdAt, updatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            offerId, candidateId, submissionId, offeredJobRole, companyName, salary, currency,
            benefits, offerReleaseDate || now.slice(0, 10), offerExpiryDate, joiningDate, offerLetterRef,
            candidateAcceptance, offerStatus, safeFinalStatus, joiningConfirmedAt, actor.employeeName, now, now
          ]
        );

        let nextStage = safeFinalStatus;
        if (!['Selection Confirmed', 'Offer Processing', 'Offer Released', 'Offer Accepted', 'Offer Declined', 'Joining Pending', 'Joined', 'Placement Completed', 'Successfully Placed'].includes(nextStage)) {
          nextStage = offerStatus === 'Offer Processing' || offerStatus === 'Processing' ? 'Offer Processing' : 'Offer Released';
        }

        await db.run(
          `UPDATE recruitment_pipeline_records SET companyName = COALESCE(NULLIF(?, ''), companyName), jobTitle = COALESCE(NULLIF(?, ''), jobTitle), pipelineStage = ?, finalPlacementStatus = ?, updatedAt = ? WHERE candidateId = ?`,
          [companyName, offeredJobRole, nextStage, safeFinalStatus, now, candidateId]
        );

        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candidateName || candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: `Offer ${offerStatus}: ${offeredJobRole} at ${companyName}`,
          previousStatus: existing?.pipelineStage || 'Selection Confirmed',
          newStatus: nextStage,
          remarks: `${salary} ${currency} • Acceptance: ${candidateAcceptance} • Expected Joining: ${joiningDate || 'TBD'}`,
          notifyTitle: joiningConfirmed ? 'Candidate Joined & Placement Completed' : 'Placement Offer Recorded',
          notifyMessage: `Placement update for ${candidateName || candidateId} at ${companyName}: ${safeFinalStatus}.`
        });

        const created = await db.get('SELECT * FROM placement_offers WHERE id = ?', [offerId]);
        res.status(201).json({
          success: true,
          offer: {
            ...created,
            actualJoiningDate: created?.joiningConfirmedAt ? String(created.joiningConfirmedAt).slice(0, 10) : ''
          }
        });
      } catch (err) {
        console.error('Create offer error:', err);
        res.status(500).json({ success: false, message: 'Failed to save placement offer.' });
      }
    }
  );

  app.patch(
    '/api/interview-placement/offers/:offerId',
    requireAllowedRoles(
      ['Placement Coordinator', 'Super Admin', 'Admin'],
      'Forbidden: Interviewers cannot update offer acceptance or joining status.'
    ),
    async (req, res) => {
      try {
        const db = req.db;
        const { offerId } = req.params;
        const {
          companyName,
          offeredJobRole,
          salary,
          currency,
          offerReleaseDate,
          joiningDate,
          actualJoiningDate,
          offerStatus,
          candidateAcceptance,
          finalPlacementStatus,
          joiningConfirmed,
          candidateName = ''
        } = req.body || {};
        const actor = getActor(req);
        const now = new Date().toISOString();

        const offer = await db.get('SELECT * FROM placement_offers WHERE id = ?', [offerId]);
        if (!offer) return res.status(404).json({ success: false, message: 'Offer not found.' });

        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [offer.candidateId]);
        if (actor.employeeRole === 'Placement Coordinator' && existing && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: Candidate is not assigned to you.' });
        }

        const nextCompany = companyName || offer.companyName;
        const nextRole = offeredJobRole || offer.offeredJobRole;
        const nextSalary = salary !== undefined ? salary : offer.salary;
        const nextCurrency = currency || offer.currency;
        const nextReleaseDate = offerReleaseDate || offer.offerReleaseDate;
        const nextExpectedJoining = joiningDate !== undefined ? joiningDate : offer.joiningDate;
        const nextOfferStatus = offerStatus || offer.offerStatus;
        const nextAcceptance = candidateAcceptance || offer.candidateAcceptance;
        let nextFinalStatus = finalPlacementStatus || offer.finalPlacementStatus;

        const isConfirmedJoin = Boolean(joiningConfirmed) || Boolean(actualJoiningDate && ['Joined', 'Placement Completed', 'Successfully Placed'].includes(nextFinalStatus));

        if (['Successfully Placed', 'Placement Completed', 'Joined'].includes(nextFinalStatus) && !isConfirmedJoin && !offer.joiningConfirmedAt) {
          return res.status(400).json({
            success: false,
            message: 'Actual joining confirmation is required before marking candidate Joined or Placement Completed.'
          });
        }

        const joiningConfirmedAt = isConfirmedJoin
          ? (actualJoiningDate || offer.joiningConfirmedAt || now)
          : offer.joiningConfirmedAt;

        if (joiningConfirmed && !['Joined', 'Placement Completed'].includes(nextFinalStatus)) {
          nextFinalStatus = 'Placement Completed';
        }

        await db.run(
          `UPDATE placement_offers SET
            companyName = ?, offeredJobRole = ?, salary = ?, currency = ?,
            offerReleaseDate = ?, joiningDate = ?, offerStatus = ?, candidateAcceptance = ?,
            finalPlacementStatus = ?, joiningConfirmedAt = ?, updatedAt = ?
           WHERE id = ?`,
          [
            nextCompany, nextRole, nextSalary, nextCurrency, nextReleaseDate, nextExpectedJoining,
            nextOfferStatus, nextAcceptance, nextFinalStatus, joiningConfirmedAt, now, offerId
          ]
        );

        let nextPipelineStage = nextFinalStatus;
        if (nextAcceptance === 'Declined' || nextOfferStatus === 'Declined' || nextFinalStatus === 'Offer Declined') {
          nextPipelineStage = 'Offer Declined';
        } else if (nextFinalStatus === 'Placement Completed' || nextFinalStatus === 'Successfully Placed') {
          nextPipelineStage = 'Placement Completed';
        } else if (nextFinalStatus === 'Joined') {
          nextPipelineStage = 'Joined';
        } else if (nextAcceptance === 'Accepted' || nextFinalStatus === 'Joining Pending') {
          nextPipelineStage = nextFinalStatus === 'Offer Accepted' ? 'Offer Accepted' : 'Joining Pending';
        } else if (['Selection Confirmed', 'Offer Processing', 'Offer Released'].includes(nextFinalStatus)) {
          nextPipelineStage = nextFinalStatus;
        }

        await db.run(
          `UPDATE recruitment_pipeline_records SET pipelineStage = ?, finalPlacementStatus = ?, updatedAt = ? WHERE candidateId = ?`,
          [nextPipelineStage, nextFinalStatus, now, offer.candidateId]
        );

        await addActivityAndNotify(db, {
          candidateId: offer.candidateId,
          candidateName: candidateName || offer.candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: isConfirmedJoin ? `Joining Confirmed — ${nextPipelineStage}` : `Placement Updated: ${nextPipelineStage}`,
          previousStatus: offer.finalPlacementStatus,
          newStatus: nextPipelineStage,
          remarks: `${nextCompany} — ${nextRole}${actualJoiningDate ? ` • Joined: ${actualJoiningDate}` : ''}`,
          notifyTitle: isConfirmedJoin ? 'Joining Confirmed!' : undefined,
          notifyMessage: isConfirmedJoin ? `${candidateName || offer.candidateId} joined ${nextCompany} — Placement status: ${nextPipelineStage}.` : undefined
        });

        res.json({
          success: true,
          pipelineStage: nextPipelineStage,
          finalPlacementStatus: nextFinalStatus,
          actualJoiningDate: joiningConfirmedAt ? String(joiningConfirmedAt).slice(0, 10) : ''
        });
      } catch (err) {
        console.error('Update offer error:', err);
        res.status(500).json({ success: false, message: 'Failed to update offer status.' });
      }
    }
  );

  // 10b. Interviewer 4-Step Linear Workflow APIs (Role-Protected: Interviewer sees & edits only own candidates)
  const INTERVIEWER_ALLOWED_ROLES = ['Interviewer', 'Super Admin', 'Admin'];

  const requireInterviewerCandidateAccess = async (db, candidateId, actor) => {
    const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
    if (!existing) {
      return { errorStatus: 404, errorMessage: 'Assigned candidate record not found.' };
    }
    if (actor.employeeRole === 'Interviewer') {
      const rounds = await db.all('SELECT interviewerId, interviewerName FROM interview_rounds WHERE candidateId = ?', [candidateId]).catch(() => []);
      const assignedToActor =
        matchesActorPerson(existing.assignedInterviewerId, existing.assignedInterviewerName, actor) ||
        (rounds || []).some((r) => matchesActorPerson(r.interviewerId, r.interviewerName, actor));
      if (!assignedToActor) {
        return { errorStatus: 403, errorMessage: 'Forbidden: You can only access candidates assigned to you.' };
      }
    }
    const [candRow, profRow, candApps] = await Promise.all([
      db.get('SELECT id, name, email, phone FROM candidates WHERE id = ? LIMIT 1', [candidateId]).catch(() => null),
      db.get('SELECT id, userId, name, email, phone FROM candidate_profiles WHERE id = ? OR userId = ? LIMIT 1', [candidateId, candidateId]).catch(() => null),
      db.all('SELECT id FROM candidate_applications WHERE candidateId = ?', [candidateId]).catch(() => [])
    ]);
    const candidateEmail = (candRow?.email || profRow?.email || '').toLowerCase().trim();
    const candidateName = candRow?.name || profRow?.name || candidateId;
    const candidatePhone = candRow?.phone || profRow?.phone || '';
    const idsSet = new Set([
      candidateId,
      candRow?.id,
      profRow?.id,
      profRow?.userId,
      ...(candApps || []).map((a) => a.id)
    ].filter(Boolean));

    await ensureVisaVerificationTables(db);
    const [allCases, allBgvs, allInterviews] = await Promise.all([
      db.all('SELECT * FROM visa_verification_cases ORDER BY updatedAt DESC, createdAt DESC').catch(() => []),
      db.all('SELECT * FROM visa_case_bgv_records ORDER BY updatedAt DESC, createdAt DESC').catch(() => []),
      db.all('SELECT * FROM interviews WHERE candidateId = ? ORDER BY createdAt DESC', [candidateId]).catch(() => [])
    ]);
    const matchedVisaCase = (allCases || []).find((vc) =>
      (vc.candidateId && idsSet.has(vc.candidateId)) ||
      (vc.candidateKey && idsSet.has(vc.candidateKey)) ||
      (vc.enquiryId && idsSet.has(vc.enquiryId)) ||
      (candidateEmail && (String(vc.candidateEmail || '').toLowerCase().trim() === candidateEmail || String(vc.candidateKey || '').toLowerCase().trim() === `email:${candidateEmail}`))
    ) || null;
    const matchedBgvRecord = (allBgvs || []).find((b) =>
      (b.candidateKey && idsSet.has(b.candidateKey)) ||
      (b.enquiryId && idsSet.has(b.enquiryId)) ||
      (candidateEmail && String(b.candidateKey || '').toLowerCase().trim() === `email:${candidateEmail}`) ||
      (matchedVisaCase?.candidateKey && b.candidateKey === matchedVisaCase.candidateKey)
    ) || null;
    const matchedInterview = (allInterviews || [])[0] || null;
    const wfState = resolveWorkflowStateFromSources({
      pr: existing,
      matchedVisaCase,
      matchedBgvRecord,
      matchedInterview,
      isDomestic: /india|chennai|mumbai|bangalore|delhi|hyderabad/i.test(existing.jobLocation || '')
    });

    const enrichedExisting = {
      ...existing,
      application_confirmed: wfState.appConfirmed ? 1 : 0,
      background_status: wfState.bgStatus,
      visa_status: wfState.vStatus,
      interview_result: wfState.interviewResult
    };
    return {
      existing: enrichedExisting,
      candidateName,
      candidateEmail,
      candidatePhone,
      matchedVisaCase,
      idsSet
    };
  };

  const logInterviewerStage = async (db, {
    candidateId,
    candidateName,
    stage,
    status,
    notes = '',
    actor,
    previousStatus = '',
    notifyTitle,
    notifyMessage,
    targetRole = 'Interviewer'
  }) => {
    const now = new Date().toISOString();
    const logId = `ISL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await db.run(
      `INSERT INTO interviewer_stage_logs (id, candidateId, stage, status, notes, actorId, actorName, actorRole, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [logId, candidateId, stage, status, notes, actor.employeeId || '', actor.employeeName || 'Interviewer', actor.employeeRole || 'Interviewer', now]
    );
    await addActivityAndNotify(db, {
      candidateId,
      candidateName,
      employeeName: actor.employeeName,
      employeeRole: actor.employeeRole,
      action: `${stage}: ${status}`,
      previousStatus,
      newStatus: status,
      remarks: notes,
      notifyTitle,
      notifyMessage,
      targetRole
    });
  };

  const saveInterviewerDoc = async (db, { candidateId, stage, docName, fileData, mimeType, fileSize, actor }) => {
    if (!docName || !fileData) return null;
    const docId = `IDOC-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await db.run(
      `INSERT INTO interviewer_documents (id, candidateId, stage, docName, fileData, mimeType, fileSize, uploadedBy, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [docId, candidateId, stage, docName, fileData, mimeType || 'application/octet-stream', Number(fileSize || 0), actor.employeeName || 'Interviewer', new Date().toISOString()]
    );
    return {
      docId,
      docName,
      docUrl: `/api/interview-placement/interviewer/documents/${docId}/file`
    };
  };

  // Serve uploaded interviewer verification documents
  app.get('/api/interview-placement/interviewer/documents/:docId/file', async (req, res) => {
    try {
      const db = await getDb();
      await ensureTables(db);
      const doc = await db.get('SELECT * FROM interviewer_documents WHERE id = ?', [req.params.docId]);
      if (!doc || !doc.fileData) {
        return res.status(404).json({ success: false, message: 'Document not found.' });
      }
      const base64 = String(doc.fileData).includes(',') ? String(doc.fileData).split(',')[1] : String(doc.fileData);
      const buf = Buffer.from(base64, 'base64');
      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `inline; filename="${String(doc.docName || 'document').replace(/"/g, '')}"`);
      res.send(buf);
    } catch (err) {
      console.error('Serve interviewer document error:', err);
      res.status(500).json({ success: false, message: 'Failed to load document.' });
    }
  });

  // Step 1: Confirm Job Application
  app.post(
    '/api/interview-placement/interviewer/candidates/:candidateId/confirm-application',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can confirm job application.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        const now = new Date().toISOString();
        const { docName = '', fileData = '', mimeType = '', fileSize = 0 } = req.body || {};
        const savedResume = await saveInterviewerDoc(db, { candidateId, stage: 'Resume', docName, fileData, mimeType, fileSize, actor });
        if (savedResume?.docUrl) {
          await db.run('UPDATE candidates SET resumeUrl = ?, resumeName = ? WHERE id = ?', [savedResume.docUrl, savedResume.docName, candidateId]).catch(() => {});
          await db.run('UPDATE candidate_profiles SET resumeUrl = ?, resumeName = ? WHERE id = ?', [savedResume.docUrl, savedResume.docName, candidateId]).catch(() => {});
        }
        await db.run(
          `UPDATE recruitment_pipeline_records SET
            application_confirmed = 1,
            confirmed_at = COALESCE(NULLIF(confirmed_at, ''), ?),
            interviewer_status = CASE WHEN interviewer_status IN ('Forwarded', 'Rejected') THEN interviewer_status ELSE 'Application Confirmed' END,
            pipelineStage = CASE WHEN pipelineStage IN ('Placement Coordinator Review', 'Rejected') THEN pipelineStage ELSE 'Application Confirmed' END,
            updatedAt = ?
           WHERE candidateId = ?`,
          [now, now, candidateId]
        );

        await logInterviewerStage(db, {
          candidateId,
          candidateName: access.candidateName,
          stage: 'Confirm Job Application',
          status: 'Confirmed by candidate',
          notes: req.body?.notes || 'Candidate confirmed job application.',
          actor,
          previousStatus: access.existing.interviewer_status || 'Assigned',
          notifyTitle: 'Job Application Confirmed',
          notifyMessage: `${access.candidateName} confirmed job application. Background Verification is now unlocked.`,
          targetRole: 'Interviewer'
        });

        res.json({ success: true, confirmed_at: now });
      } catch (err) {
        console.error('Confirm application error:', err);
        res.status(500).json({ success: false, message: 'Failed to confirm job application.' });
      }
    }
  );

  // Step 2 & 3 Dossier: Fetch candidate's submitted Visa & BGV verification data, 4-item checklist & audit trail
  app.get(
    '/api/interview-placement/interviewer/candidates/:candidateId/dossier',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can view verification dossier.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        const emailKey = (access.candidateEmail || '').toLowerCase().trim();
        const candKeyEmail = emailKey ? `email:${emailKey}` : '';
        const [candRow, profRow, vDocs, cDocs, vBgvs, vActs, stageLogs] = await Promise.all([
          db.get('SELECT id, name, email, phone, nationality, passport, experience, education FROM candidates WHERE id = ? LIMIT 1', [candidateId]).catch(() => null),
          db.get('SELECT id, userId, name, email, phone, nationality, qualification, experience, dob, passportNumber, passportExpiry FROM candidate_profiles WHERE id = ? LIMIT 1', [candidateId]).catch(() => null),
          db.all('SELECT id, caseId, candidateKey, enquiryId, docName, docType, fileUrl, mimeType, fileSize, verificationStatus, remarks, submittedAt FROM visa_case_documents ORDER BY submittedAt DESC').catch(() => []),
          db.all('SELECT id, candidateId, userId, documentType, fileName, fileUrl, uploadDate FROM candidate_documents ORDER BY uploadDate DESC').catch(() => []),
          db.all('SELECT id, candidateKey, enquiryId, checkType, status, progress, notes, updatedAt FROM visa_case_bgv_records ORDER BY updatedAt DESC').catch(() => []),
          db.all('SELECT id, caseId, candidateKey, enquiryId, action, details, actorName, actorRole, createdAt FROM visa_case_activities ORDER BY createdAt DESC LIMIT 50').catch(() => []),
          db.all('SELECT id, candidateId, stage, status, notes, actorName, actorRole, createdAt FROM interviewer_stage_logs WHERE candidateId = ? ORDER BY createdAt DESC LIMIT 30', [candidateId]).catch(() => [])
        ]);

        const matchedCase = access.matchedVisaCase || null;
        const idsSet = new Set([
          ...(access.idsSet ? Array.from(access.idsSet) : [candidateId]),
          candRow?.id,
          profRow?.id,
          profRow?.userId
        ].filter(Boolean));
        const matchedVDocs = (vDocs || []).filter((d) =>
          (matchedCase?.id && d.caseId === matchedCase.id) ||
          (d.enquiryId && idsSet.has(d.enquiryId)) ||
          (d.candidateKey && idsSet.has(d.candidateKey)) ||
          (candKeyEmail && String(d.candidateKey || '').toLowerCase().trim() === candKeyEmail)
        );
        const matchedCDocs = (cDocs || []).filter((d) =>
          ((d.candidateId && idsSet.has(d.candidateId)) || (d.userId && idsSet.has(d.userId))) &&
          !/resume|cv|curriculum/i.test(`${d.documentType || ''} ${d.fileName || ''}`)
        );
        const allDocs = [
          ...matchedVDocs.map((d) => ({
            id: d.id,
            source: 'visa_case_documents',
            docName: d.docName,
            docType: d.docType || 'Supporting Document',
            fileUrl: d.fileUrl && d.fileUrl !== '#' ? d.fileUrl : `/api/interview-placement/interviewer/vault-documents/${d.id}/file`,
            mimeType: d.mimeType || '',
            fileSize: d.fileSize || '—',
            verificationStatus: d.verificationStatus || 'Pending',
            remarks: d.remarks || '',
            submittedAt: d.submittedAt || ''
          })),
          ...matchedCDocs.map((d) => ({
            id: d.id,
            source: 'candidate_documents',
            docName: d.fileName,
            docType: d.documentType || 'Profile Document',
            fileUrl: d.fileUrl || `/api/interview-placement/interviewer/vault-documents/${d.id}/file`,
            mimeType: '',
            fileSize: '—',
            verificationStatus: 'Submitted',
            remarks: '',
            submittedAt: d.uploadDate || ''
          }))
        ];

        const findDocByPatterns = (regex) =>
          allDocs.find((d) => regex.test(`${d.docType || ''} ${d.docName || ''}`)) || null;

        const checklistDefs = [
          { key: 'identity', label: 'Identity (Passport)', pattern: /passport|identity|id_card|emirates/i },
          { key: 'education', label: 'Education (Degree Certificate)', pattern: /degree|diploma|education|transcript|certificate/i },
          { key: 'employment', label: 'Employment (Service Letters / Experience)', pattern: /experience|employment|service|relieving|offer/i },
          { key: 'pcc', label: 'Police Clearance (PCC)', pattern: /pcc|police|clearance|criminal|bgv|background/i }
        ];

        const bgvOverall = access.existing.background_status || 'Pending';
        const checklist = checklistDefs.map((def) => {
          const doc = findDocByPatterns(def.pattern);
          let itemStatus = 'Missing';
          if (doc) {
            const ds = String(doc.verificationStatus || '').toLowerCase();
            if (ds === 'verified' || bgvOverall === 'Verified') itemStatus = 'Verified';
            else if (ds.includes('reject') || bgvOverall === 'Rejected' || bgvOverall === 'Failed') itemStatus = 'Rejected';
            else itemStatus = 'Submitted';
          }
          return {
            key: def.key,
            label: def.label,
            status: itemStatus,
            doc
          };
        });

        const missingDocs = checklist.filter((item) => item.status === 'Missing').map((item) => item.label);
        const visaDoc = findDocByPatterns(/visa|permit|entry|passport|attestation/i);

        const matchedBgv = (vBgvs || []).find((b) =>
          (candKeyEmail && String(b.candidateKey || '').toLowerCase().trim() === candKeyEmail) ||
          (b.enquiryId && idsSet.has(b.enquiryId)) ||
          (b.candidateKey && idsSet.has(b.candidateKey))
        ) || null;

        const passportMatch = String(matchedCase?.assessmentNotes || '').match(/Passport:\s*([A-Za-z0-9-]+)/i);
        const passportNumber = profRow?.passportNumber || passportMatch?.[1] || '';
        const passportExpiry = profRow?.passportExpiry || access.existing.visa_expiry_date || '';

        const matchedActivities = [
          ...(vActs || []).filter((a) =>
            (matchedCase?.id && a.caseId === matchedCase.id) ||
            (a.enquiryId && idsSet.has(a.enquiryId)) ||
            (candKeyEmail && String(a.candidateKey || '').toLowerCase().trim() === candKeyEmail)
          ).map((a) => ({
            id: a.id,
            action: a.action,
            details: a.details,
            actorName: a.actorName || 'System',
            actorRole: a.actorRole || '',
            createdAt: a.createdAt
          })),
          ...(stageLogs || [])
            .filter((l) => /background|visa|document/i.test(String(l.stage || '')))
            .map((l) => ({
              id: l.id,
              action: `${l.stage}: ${l.status}`,
              details: l.notes || '',
              actorName: l.actorName || 'Interviewer',
              actorRole: l.actorRole || 'Interviewer',
              createdAt: l.createdAt
            }))
        ].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

        res.json({
          success: true,
          dossier: {
            candidateId,
            candidateName: access.candidateName,
            caseId: matchedCase?.id || '',
            targetCountry: matchedCase?.destinationCountry || access.existing.jobLocation || 'UAE',
            overallStatus: matchedCase?.caseStatus || access.existing.background_status || 'Pending',
            bgvStatus: bgvOverall,
            bgvNotes: access.existing.background_notes || matchedBgv?.notes || '',
            visaStatus: access.existing.visa_status || 'Pending',
            visaType: access.existing.visa_type || matchedCase?.visaCategory || 'Work Visa',
            passportNumber,
            passportExpiry,
            visaDocument: visaDoc,
            eligibilityScore: candRow?.score ?? null,
            roadmapStage: matchedCase?.caseStatus === 'Eligible' || access.existing.visa_status === 'Verified'
              ? 'Entry Permit'
              : matchedCase?.documentStatus === 'Verified'
                ? 'Degree Attestation'
                : 'Quota & Offer Clearance',
            checklist,
            missingDocs,
            allDocs,
            activities: matchedActivities.slice(0, 20)
          }
        });
      } catch (err) {
        console.error('Interviewer dossier error:', err);
        res.status(500).json({ success: false, message: 'Failed to load candidate verification dossier.' });
      }
    }
  );

  // On-demand document preview / download for Interviewer (visa_case_documents + candidate_documents)
  app.get('/api/interview-placement/interviewer/vault-documents/:docId/file', async (req, res) => {
    try {
      const db = req.db;
      const { docId } = req.params;
      const isDownload = req.query.download === '1';
      const vDoc = await db.get('SELECT id, docName, docType, fileUrl, fileData, mimeType FROM visa_case_documents WHERE id = ? LIMIT 1', [docId]).catch(() => null);
      const cDoc = !vDoc ? await db.get('SELECT id, fileName, documentType, fileUrl FROM candidate_documents WHERE id = ? LIMIT 1', [docId]).catch(() => null) : null;

      if (!vDoc && !cDoc) {
        return res.status(404).json({ success: false, message: 'Document not found.' });
      }
      const docName = vDoc?.docName || cDoc?.fileName || 'document.pdf';
      const rawData = vDoc?.fileData || (String(cDoc?.fileUrl || '').startsWith('data:') ? cDoc.fileUrl : '') || (String(vDoc?.fileUrl || '').startsWith('data:') ? vDoc.fileUrl : '');

      if (rawData && rawData.startsWith('data:')) {
        const match = rawData.match(/^data:([^;]+);base64,(.*)$/);
        if (match) {
          const buf = Buffer.from(match[2], 'base64');
          res.setHeader('Content-Type', match[1] || vDoc?.mimeType || 'application/pdf');
          res.setHeader('Content-Disposition', `${isDownload ? 'attachment' : 'inline'}; filename="${docName}"`);
          return res.send(buf);
        }
      }
      const extUrl = (vDoc?.fileUrl && !vDoc.fileUrl.includes('/vault-documents/') && vDoc.fileUrl !== '#')
        ? vDoc.fileUrl
        : (cDoc?.fileUrl && !String(cDoc.fileUrl).startsWith('data:') ? cDoc.fileUrl : '');
      if (extUrl) {
        return res.redirect(extUrl);
      }
      res.status(200).json({
        success: true,
        metadataOnly: true,
        document: { id: docId, docName, docType: vDoc?.docType || cDoc?.documentType || 'Document' },
        message: 'Document metadata is recorded, but the binary file was not uploaded by the candidate yet.'
      });
    } catch (err) {
      console.error('Vault document fetch error:', err);
      res.status(500).json({ success: false, message: 'Failed to load document.' });
    }
  });

  // Request missing documents from candidate
  app.post(
    '/api/interview-placement/interviewer/candidates/:candidateId/request-documents',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can request documents.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        const { documents = [], missingItems = [], note = '', message = '' } = req.body || {};
        const requestedList = Array.isArray(documents) && documents.length > 0
          ? documents.map((d) => String(d).trim()).filter(Boolean)
          : Array.isArray(missingItems) && missingItems.length > 0
            ? missingItems.map((d) => String(d).trim()).filter(Boolean)
            : ['Missing Verification Documents'];
        const itemsText = requestedList.join(', ');
        const customNote = String(note || message || '').trim();
        const noteText = customNote ? `${itemsText} — ${customNote}` : `Please upload: ${itemsText}`;
        const now = new Date().toISOString();
        const candKey = access.matchedVisaCase?.candidateKey || (access.candidateEmail ? `email:${access.candidateEmail}` : candidateId);

        await db.run(
          `INSERT INTO visa_case_activities (id, caseId, candidateKey, enquiryId, action, details, actorId, actorName, actorRole, createdAt)
           VALUES (?, ?, ?, ?, 'DOCUMENTS_REQUESTED', ?, ?, ?, ?, ?)`,
          [
            `VVA-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
            access.matchedVisaCase?.id || null,
            candKey,
            candidateId,
            noteText,
            actor.employeeId || '',
            actor.employeeName || 'Interviewer',
            actor.employeeRole || 'Interviewer',
            now
          ]
        ).catch(() => {});

        await logInterviewerStage(db, {
          candidateId,
          candidateName: access.candidateName,
          stage: 'Document Request',
          status: 'Need More Info',
          notes: noteText,
          actor,
          previousStatus: access.existing.background_status || 'Pending',
          notifyTitle: 'Missing Verification Documents Requested',
          notifyMessage: noteText,
          targetRole: 'Candidate'
        });

        // Non-blocking async email notification to candidate
        if (access.candidateEmail) {
          void safeSendMail({
            to: access.candidateEmail,
            subject: `Action Required: Missing Verification Documents - The Revival`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #0f172a;">
                <h2 style="margin-top: 0; color: #0f172a;">Verification Documents Requested</h2>
                <p>Dear <strong>${access.candidateName}</strong>,</p>
                <p>Your interviewer (<strong>${actor.employeeName || 'Interviewer'}</strong>) has requested the following verification documents:</p>
                <ul style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 14px 28px;">
                  ${requestedList.map((item) => `<li><strong>${item}</strong></li>`).join('')}
                </ul>
                ${customNote ? `<p><strong>Interviewer Note:</strong> ${customNote}</p>` : ''}
                <p style="font-size: 12px; color: #64748b; margin-top: 20px;">Please upload these in your Candidate Portal under <strong>Visa &amp; Verification</strong>.</p>
              </div>
            `
          }).catch((mailErr) => {
            console.warn('[Request Documents Email Notice]:', mailErr?.message || mailErr);
          });
        }

        res.json({ success: true, requested: requestedList, message: `Document request sent to ${access.candidateName}.` });
      } catch (err) {
        console.error('Request documents error:', err);
        res.status(500).json({ success: false, message: 'Failed to send document request.' });
      }
    }
  );

  // Step 2: Background Verification
  app.post(
    '/api/interview-placement/interviewer/candidates/:candidateId/background-verification',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can update background verification.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        if (Number(access.existing.application_confirmed || 0) !== 1) {
          return res.status(400).json({ success: false, message: 'Step 1 (Confirm Job Application) must be completed first.' });
        }

        const { background_status = 'Pending', background_notes = '', docName = '', fileData = '', mimeType = '', fileSize = 0 } = req.body || {};
        const allowedBgv = ['Pending', 'In Review', 'Verified', 'Rejected', 'Need More Info', 'Failed'];
        if (!allowedBgv.includes(background_status)) {
          return res.status(400).json({ success: false, message: 'Invalid background_status.' });
        }
        const normalizedBgv = background_status === 'Failed' ? 'Rejected' : background_status;
        if (['Rejected', 'Need More Info'].includes(normalizedBgv) && !String(background_notes || '').trim()) {
          return res.status(400).json({ success: false, message: `Notes are required when marking Background Verification as ${normalizedBgv}.` });
        }

        const savedDoc = await saveInterviewerDoc(db, { candidateId, stage: 'Background Verification', docName, fileData, mimeType, fileSize, actor });
        const now = new Date().toISOString();
        const nextIntStatus =
          normalizedBgv === 'Verified' ? 'Background Verified' :
          normalizedBgv === 'Rejected' ? 'Background Failed' :
          normalizedBgv === 'Need More Info' ? 'Need More Info' :
          normalizedBgv === 'In Review' ? 'Background In Review' : 'Background Pending';
        const nextDocStat =
          normalizedBgv === 'Verified' ? 'BGV Verified' :
          normalizedBgv === 'Rejected' ? 'BGV Failed' :
          normalizedBgv === 'Need More Info' ? 'Action Required' : 'BGV Pending';

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            background_status = ?,
            background_notes = ?,
            background_doc_url = COALESCE(?, background_doc_url),
            background_doc_name = COALESCE(?, background_doc_name),
            background_updated_at = ?,
            docVerificationStatus = CASE WHEN docVerificationStatus = 'All Verified' AND ? = 'Verified' THEN 'All Verified' ELSE ? END,
            interviewer_status = CASE WHEN interviewer_status IN ('Forwarded', 'Rejected') THEN interviewer_status ELSE ? END,
            pipelineStage = CASE WHEN pipelineStage IN ('Placement Coordinator Review', 'Submitted to Employer', 'Selected', 'Rejected') THEN pipelineStage ELSE ? END,
            updatedAt = ?
           WHERE candidateId = ?`,
          [normalizedBgv, background_notes, savedDoc?.docUrl || null, savedDoc?.docName || null, now, normalizedBgv, nextDocStat, nextIntStatus, nextIntStatus, now, candidateId]
        );

        // Single Source of Truth sync: visa_case_bgv_records + visa_verification_cases + visa_case_documents + audit trail
        const candKey = access.matchedVisaCase?.candidateKey || (access.candidateEmail ? `email:${access.candidateEmail}` : candidateId);
        const bgvMappedStatus =
          normalizedBgv === 'Rejected' ? 'Flagged Discrepancy' :
          normalizedBgv === 'Need More Info' ? 'Need More Info' :
          normalizedBgv === 'In Review' ? 'In Progress' : normalizedBgv;
        const bgvProgress = normalizedBgv === 'Verified' ? '100%' : normalizedBgv === 'In Review' ? '50%' : '0%';
        const existingBgv = await db.get(
          'SELECT id FROM visa_case_bgv_records WHERE candidateKey = ? OR enquiryId = ? ORDER BY updatedAt DESC LIMIT 1',
          [candKey, candidateId]
        ).catch(() => null);
        if (existingBgv?.id) {
          await db.run(
            `UPDATE visa_case_bgv_records SET status = ?, progress = ?, reviewerId = ?, reviewerName = ?, notes = ?, updatedAt = ? WHERE id = ?`,
            [bgvMappedStatus, bgvProgress, actor.employeeId || '', actor.employeeName || 'Interviewer', background_notes || '', now, existingBgv.id]
          ).catch(() => {});
        } else {
          await db.run(
            `INSERT INTO visa_case_bgv_records (id, candidateKey, enquiryId, checkType, status, progress, reviewerId, reviewerName, notes, createdAt, updatedAt)
             VALUES (?, ?, ?, 'Interviewer Background Check', ?, ?, ?, ?, ?, ?, ?)`,
            [`BGV-${Date.now()}-${Math.floor(Math.random() * 1000)}`, candKey, candidateId, bgvMappedStatus, bgvProgress, actor.employeeId || '', actor.employeeName || 'Interviewer', background_notes || '', now, now]
          ).catch(() => {});
        }
        if (access.matchedVisaCase?.id) {
          await db.run(
            `UPDATE visa_verification_cases SET documentStatus = ?, assessmentNotes = COALESCE(NULLIF(?, ''), assessmentNotes), updatedAt = ? WHERE id = ?`,
            [normalizedBgv === 'Verified' ? 'Verified' : normalizedBgv === 'Rejected' ? 'Action Required' : 'Under Review', background_notes || '', now, access.matchedVisaCase.id]
          ).catch(() => {});
        }
        await db.run(
          `INSERT INTO visa_case_activities (id, caseId, candidateKey, enquiryId, action, details, actorId, actorName, actorRole, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `VVA-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
            access.matchedVisaCase?.id || null,
            candKey,
            candidateId,
            `BGV_${normalizedBgv.toUpperCase().replace(/\s+/g, '_')}`,
            background_notes || `Background verification marked ${normalizedBgv}`,
            actor.employeeId || '',
            actor.employeeName || 'Interviewer',
            actor.employeeRole || 'Interviewer',
            now
          ]
        ).catch(() => {});

        await logInterviewerStage(db, {
          candidateId,
          candidateName: access.candidateName,
          stage: 'Background Verification',
          status: normalizedBgv,
          notes: background_notes || (savedDoc ? `Document uploaded: ${savedDoc.docName}` : ''),
          actor,
          previousStatus: access.existing.background_status || 'Pending',
          notifyTitle: normalizedBgv === 'Need More Info' ? 'More Information Requested (BGV)' : `Background Verification: ${normalizedBgv}`,
          notifyMessage: normalizedBgv === 'Need More Info' ? background_notes : `${access.candidateName} background verification marked ${normalizedBgv}.`,
          targetRole: normalizedBgv === 'Need More Info' ? 'Candidate' : 'Interviewer'
        });

        res.json({ success: true, background_status: normalizedBgv, docUrl: savedDoc?.docUrl || access.existing.background_doc_url || '' });
      } catch (err) {
        console.error('Background verification error:', err);
        res.status(500).json({ success: false, message: 'Failed to update background verification.' });
      }
    }
  );

  // Step 3: Visa Verification
  app.post(
    '/api/interview-placement/interviewer/candidates/:candidateId/visa-verification',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can update visa verification.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        if (Number(access.existing.application_confirmed || 0) !== 1 || access.existing.background_status !== 'Verified') {
          return res.status(400).json({ success: false, message: 'Background Verification must be Verified before updating Visa Verification.' });
        }

        const {
          visa_status = 'Pending',
          visa_type = '',
          visa_expiry_date = '',
          visa_notes = '',
          docName = '',
          fileData = '',
          mimeType = '',
          fileSize = 0
        } = req.body || {};

        if (!['Pending', 'Verified', 'Rejected', 'Failed', 'Not Required'].includes(visa_status)) {
          return res.status(400).json({ success: false, message: 'Invalid visa_status.' });
        }
        const normalizedVisa = visa_status === 'Failed' ? 'Rejected' : visa_status;
        if (normalizedVisa === 'Rejected' && !String(visa_notes || '').trim()) {
          return res.status(400).json({ success: false, message: 'Notes are required when marking Visa Verification as Rejected.' });
        }

        const savedDoc = await saveInterviewerDoc(db, { candidateId, stage: 'Visa Verification', docName, fileData, mimeType, fileSize, actor });
        const now = new Date().toISOString();
        const nextIntStatus =
          normalizedVisa === 'Verified' || normalizedVisa === 'Not Required' ? 'Visa Cleared' :
          normalizedVisa === 'Rejected' ? 'Visa Failed' : 'Visa Pending';
        const nextDocStat =
          normalizedVisa === 'Verified' || normalizedVisa === 'Not Required' ? 'All Verified' :
          normalizedVisa === 'Rejected' ? 'Visa Failed' : 'BGV Verified';

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            visa_status = ?,
            visa_type = ?,
            visa_expiry_date = ?,
            visa_notes = ?,
            visa_doc_url = COALESCE(?, visa_doc_url),
            visa_doc_name = COALESCE(?, visa_doc_name),
            visa_updated_at = ?,
            docVerificationStatus = ?,
            interviewer_status = CASE WHEN interviewer_status IN ('Forwarded', 'Rejected') THEN interviewer_status ELSE ? END,
            pipelineStage = CASE WHEN pipelineStage IN ('Placement Coordinator Review', 'Submitted to Employer', 'Selected', 'Rejected') THEN pipelineStage ELSE ? END,
            updatedAt = ?
           WHERE candidateId = ?`,
          [normalizedVisa, visa_type, visa_expiry_date, visa_notes, savedDoc?.docUrl || null, savedDoc?.docName || null, now, nextDocStat, nextIntStatus, nextIntStatus, now, candidateId]
        );

        // Single Source of Truth sync: visa_verification_cases
        const caseStatusVal =
          normalizedVisa === 'Verified' ? 'Eligible' :
          normalizedVisa === 'Not Required' ? 'Not Required' :
          normalizedVisa === 'Rejected' ? 'Ineligible' : 'Needs Assessment';
        const officialDecisionVal =
          normalizedVisa === 'Verified' ? 'Officially Approved' :
          normalizedVisa === 'Not Required' ? 'Not Required' :
          normalizedVisa === 'Rejected' ? 'Officially Rejected' : 'Pending';
        const eligStatusVal =
          normalizedVisa === 'Verified' ? 'Eligible' :
          normalizedVisa === 'Not Required' ? 'Not Required' :
          normalizedVisa === 'Rejected' ? 'Ineligible' : 'Eligibility Assessment Pending';
        const expiryNote = visa_expiry_date ? `Expiry: ${visa_expiry_date}` : '';
        const candKey = access.matchedVisaCase?.candidateKey || (access.candidateEmail ? `email:${access.candidateEmail}` : candidateId);

        if (access.matchedVisaCase?.id) {
          await db.run(
            `UPDATE visa_verification_cases SET
              caseStatus = ?,
              officialDecision = ?,
              eligibilityStatus = ?,
              visaCategory = COALESCE(NULLIF(?, ''), visaCategory),
              assessmentNotes = COALESCE(NULLIF(?, ''), assessmentNotes),
              officialDecisionNotes = COALESCE(NULLIF(?, ''), officialDecisionNotes),
              assignedReviewerId = ?,
              assignedReviewerName = ?,
              updatedAt = ?
             WHERE id = ?`,
            [
              caseStatusVal,
              officialDecisionVal,
              eligStatusVal,
              visa_type || '',
              visa_notes || '',
              expiryNote,
              actor.employeeId || '',
              actor.employeeName || 'Interviewer',
              now,
              access.matchedVisaCase.id
            ]
          ).catch(() => {});
        } else {
          await db.run(
            `INSERT INTO visa_verification_cases (
              id, candidateKey, candidateId, candidateName, candidateEmail, candidatePhone,
              visaCategory, documentStatus, eligibilityStatus, caseStatus, officialDecision,
              assessmentNotes, officialDecisionNotes, assignedReviewerId, assignedReviewerName, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `VVC-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
              candKey,
              candidateId,
              access.candidateName,
              access.candidateEmail || '',
              access.candidatePhone || '',
              visa_type || 'Work Visa',
              nextDocStat,
              eligStatusVal,
              caseStatusVal,
              officialDecisionVal,
              visa_notes || '',
              expiryNote,
              actor.employeeId || '',
              actor.employeeName || 'Interviewer',
              now,
              now
            ]
          ).catch(() => {});
        }
        await db.run(
          `INSERT INTO visa_case_activities (id, caseId, candidateKey, enquiryId, action, details, actorId, actorName, actorRole, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `VVA-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
            access.matchedVisaCase?.id || null,
            candKey,
            candidateId,
            `VISA_${normalizedVisa.toUpperCase().replace(/\s+/g, '_')}`,
            [visa_type ? `Type: ${visa_type}` : '', visa_notes].filter(Boolean).join(' • ') || `Visa verification marked ${normalizedVisa}`,
            actor.employeeId || '',
            actor.employeeName || 'Interviewer',
            actor.employeeRole || 'Interviewer',
            now
          ]
        ).catch(() => {});

        await logInterviewerStage(db, {
          candidateId,
          candidateName: access.candidateName,
          stage: 'Visa Verification',
          status: normalizedVisa,
          notes: [visa_type ? `Type: ${visa_type}` : '', visa_expiry_date ? `Exp: ${visa_expiry_date}` : '', visa_notes].filter(Boolean).join(' • '),
          actor,
          previousStatus: access.existing.visa_status || 'Pending',
          notifyTitle: `Visa Verification: ${normalizedVisa}`,
          notifyMessage: `${access.candidateName} visa verification marked ${normalizedVisa}.`,
          targetRole: 'Interviewer'
        });

        res.json({ success: true, visa_status: normalizedVisa, docUrl: savedDoc?.docUrl || access.existing.visa_doc_url || '' });
      } catch (err) {
        console.error('Visa verification error:', err);
        res.status(500).json({ success: false, message: 'Failed to update visa verification.' });
      }
    }
  );

  // Step 4: Short Interview
  app.post(
    '/api/interview-placement/interviewer/candidates/:candidateId/short-interview',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can conduct short interview.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        if (
          Number(access.existing.application_confirmed || 0) !== 1 ||
          access.existing.background_status !== 'Verified' ||
          !['Verified', 'Not Required'].includes(access.existing.visa_status)
        ) {
          return res.status(400).json({ success: false, message: 'Complete Application Confirmation, Background Verification, and Visa Verification first.' });
        }

        const {
          interview_mode = 'Google Meet',
          interview_link = '',
          interview_date = '',
          interview_time = '',
          interview_notes = '',
          interview_result = '',
          interview_score = null
        } = req.body || {};

        if (!['Google Meet', 'Normal Call'].includes(interview_mode)) {
          return res.status(400).json({ success: false, message: 'interview_mode must be Google Meet or Normal Call.' });
        }
        if (interview_mode === 'Google Meet' && !String(interview_link || '').trim()) {
          return res.status(400).json({ success: false, message: 'Meeting link is required for Google Meet.' });
        }
        if (!String(interview_date || '').trim() || !String(interview_time || '').trim()) {
          return res.status(400).json({ success: false, message: 'Interview date and time are required.' });
        }
        if (interview_result && !['Pending', 'Pass', 'Fail'].includes(interview_result)) {
          return res.status(400).json({ success: false, message: 'interview_result must be Pass or Fail.' });
        }

        const now = new Date().toISOString();
        const isFinalResult = interview_result === 'Pass' || interview_result === 'Fail';
        const nextIntStatus =
          interview_result === 'Pass' ? 'Interview Passed' :
          interview_result === 'Fail' ? 'Interview Failed' : 'Interview Scheduled';
        const nextLatestResult = interview_result === 'Pass' ? 'Selected' : interview_result === 'Fail' ? 'Rejected' : (access.existing.latestInterviewResult || '');

        const parsedScore = interview_score !== null && interview_score !== '' ? Number(interview_score) : null;
        await db.run(
          `UPDATE recruitment_pipeline_records SET
            interview_mode = ?,
            interview_link = ?,
            interview_date = ?,
            interview_time = ?,
            interview_notes = ?,
            interview_result = ?,
            interview_score = COALESCE(?, interview_score),
            latestInterviewScore = COALESCE(?, latestInterviewScore),
            interview_completed_at = ?,
            notes = COALESCE(NULLIF(?, ''), notes),
            interviewStatus = ?,
            interviewer_status = CASE WHEN interviewer_status IN ('Forwarded', 'Rejected') THEN interviewer_status ELSE ? END,
            latestInterviewResult = COALESCE(NULLIF(?, ''), latestInterviewResult),
            pipelineStage = CASE WHEN pipelineStage IN ('Placement Coordinator Review', 'Rejected') THEN pipelineStage ELSE ? END,
            updatedAt = ?
           WHERE candidateId = ?`,
          [
            interview_mode,
            interview_mode === 'Google Meet' ? interview_link.trim() : '',
            interview_date,
            interview_time,
            interview_notes,
            interview_result || 'Pending',
            Number.isFinite(parsedScore) ? parsedScore : null,
            Number.isFinite(parsedScore) ? parsedScore : null,
            isFinalResult ? now : (access.existing.interview_completed_at || ''),
            interview_notes,
            isFinalResult ? 'Completed' : 'Scheduled',
            nextIntStatus,
            nextLatestResult,
            isFinalResult ? 'Interview Completed' : 'Interview Scheduled',
            now,
            candidateId
          ]
        );

        // Sync with interviews table (Single Source of Truth in Supabase for Step 4 Short Interview)
        const existingIntRow = await db.get(
          "SELECT id FROM interviews WHERE candidateId = ? AND roundtype = 'Interviewer Short Interview' LIMIT 1",
          [candidateId]
        ).catch(() => null);
        const intPayload = {
          date: interview_date,
          time: interview_time,
          platform: interview_mode,
          meetinglink: interview_mode === 'Google Meet' ? interview_link.trim() : '',
          feedback: interview_notes,
          rating: Number.isFinite(parsedScore) ? parsedScore : null,
          result: interview_result || 'Pending',
          status: isFinalResult ? 'Completed' : 'Scheduled'
        };
        if (existingIntRow?.id) {
          await db.run(
            `UPDATE interviews SET date = ?, time = ?, platform = ?, meetinglink = ?, feedback = ?, rating = COALESCE(?, rating), result = ?, status = ? WHERE id = ?`,
            [intPayload.date, intPayload.time, intPayload.platform, intPayload.meetinglink, intPayload.feedback, intPayload.rating, intPayload.result, intPayload.status, existingIntRow.id]
          ).catch(() => {});
        } else {
          await db.run(
            `INSERT INTO interviews (id, candidateId, candidateName, jobId, jobTitle, company, date, time, platform, status, createdAt, feedback, meetinglink, rating, result, roundtype)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Interviewer Short Interview')`,
            [
              `INT-SHORT-${candidateId}-${Date.now()}`,
              candidateId,
              access.candidateName,
              access.existing.jobId || '',
              access.existing.jobTitle || '',
              access.existing.companyName || '',
              intPayload.date,
              intPayload.time,
              intPayload.platform,
              intPayload.status,
              now,
              intPayload.feedback,
              intPayload.meetinglink,
              intPayload.rating,
              intPayload.result
            ]
          ).catch(() => {});
        }

        // Sync with interview_rounds so Interview Calendar shows this Short Interview entry
        const existingRound = await db.get(
          'SELECT id FROM interview_rounds WHERE candidateId = ? AND roundNumber = 1 LIMIT 1',
          [candidateId]
        ).catch(() => null);
        const roundId = existingRound?.id || `RND-SHORT-${candidateId}-${Date.now()}`;
        if (existingRound) {
          await db.run(
            `UPDATE interview_rounds SET
              roundName = 'Short Interview',
              interviewDate = ?,
              interviewTime = ?,
              interviewMode = ?,
              meetingLink = ?,
              interviewerRemarks = ?,
              status = ?,
              finalRecommendation = ?,
              evaluatedBy = ?,
              evaluatedAt = ?,
              updatedAt = ?
             WHERE id = ?`,
            [
              interview_date,
              interview_time,
              interview_mode,
              interview_mode === 'Google Meet' ? interview_link.trim() : '',
              interview_notes,
              isFinalResult ? 'Completed' : 'Scheduled',
              interview_result === 'Pass' ? 'Selected' : interview_result === 'Fail' ? 'Rejected' : null,
              isFinalResult ? actor.employeeName : null,
              isFinalResult ? now : null,
              now,
              roundId
            ]
          );
        } else {
          await db.run(
            `INSERT INTO interview_rounds (
              id, candidateId, jobId, jobTitle, companyName, roundNumber, roundName,
              interviewerId, interviewerName, interviewDate, interviewTime, interviewMode,
              meetingLink, status, interviewerRemarks, finalRecommendation, evaluatedBy, evaluatedAt, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, 1, 'Short Interview', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              roundId,
              candidateId,
              access.existing.jobId || '',
              access.existing.jobTitle || '',
              access.existing.companyName || '',
              access.existing.assignedInterviewerId || actor.employeeId || '',
              access.existing.assignedInterviewerName || actor.employeeName || '',
              interview_date,
              interview_time,
              interview_mode,
              interview_mode === 'Google Meet' ? interview_link.trim() : '',
              isFinalResult ? 'Completed' : 'Scheduled',
              interview_notes,
              interview_result === 'Pass' ? 'Selected' : interview_result === 'Fail' ? 'Rejected' : null,
              isFinalResult ? actor.employeeName : null,
              isFinalResult ? now : null,
              now,
              now
            ]
          );
        }

        await logInterviewerStage(db, {
          candidateId,
          candidateName: access.candidateName,
          stage: 'Short Interview',
          status: interview_result || 'Scheduled',
          notes: `${interview_mode} • ${interview_date} ${interview_time}${interview_notes ? ` • ${interview_notes}` : ''}`,
          actor,
          previousStatus: access.existing.interview_result || 'Pending',
          notifyTitle: isFinalResult ? `Short Interview: ${interview_result}` : 'Short Interview Scheduled',
          notifyMessage: `${access.candidateName} (${interview_mode}) on ${interview_date} at ${interview_time}${isFinalResult ? ` — Result: ${interview_result}` : ''}.`,
          targetRole: 'Interviewer'
        });

        // Send interview schedule/update email to candidate
        let emailDispatched = false;
        if (access.candidateEmail) {
          try {
            const jobTitleText = access.existing.jobTitle || 'Applied Position';
            const companyText = access.existing.companyName || 'The Revival International';
            const cleanMeetLink = interview_mode === 'Google Meet' ? String(interview_link || '').trim() : '';
            const statusText = isFinalResult ? `Interview ${interview_result}` : 'Interview Scheduled';
            const subject = `${statusText}: ${jobTitleText} at ${companyText} - The Revival`;
            const html = `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #0f172a;">
                <h2 style="margin-top: 0; color: #0f172a;">${statusText}</h2>
                <p>Dear <strong>${access.candidateName}</strong>,</p>
                <p>Your interviewer (<strong>${actor.employeeName || 'Interviewer'}</strong>) has ${isFinalResult ? 'updated' : 'scheduled'} your interview for <strong>${jobTitleText}</strong> at <strong>${companyText}</strong>.</p>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
                  <p style="margin: 4px 0;"><strong>Date:</strong> ${interview_date}</p>
                  <p style="margin: 4px 0;"><strong>Time:</strong> ${interview_time}</p>
                  <p style="margin: 4px 0;"><strong>Mode:</strong> ${interview_mode}</p>
                  ${cleanMeetLink ? `<p style="margin: 8px 0 0;"><strong>Meeting Link:</strong> <a href="${cleanMeetLink}" target="_blank" style="color: #2563eb;">${cleanMeetLink}</a></p>` : ''}
                  ${isFinalResult ? `<p style="margin: 8px 0 0;"><strong>Result:</strong> ${interview_result}</p>` : ''}
                </div>
                ${interview_notes ? `<p><strong>Notes:</strong> ${interview_notes}</p>` : ''}
                <p style="font-size: 12px; color: #64748b; margin-top: 24px;">You can also view this schedule anytime in your Candidate Portal under <strong>Interview Schedule</strong>.</p>
              </div>
            `;
            await safeSendMail({ to: access.candidateEmail, subject, html });
            emailDispatched = true;
          } catch (mailErr) {
            console.warn('[Short Interview Email Notice]:', mailErr?.message || mailErr);
          }
        }

        res.json({ success: true, interview_result: interview_result || 'Pending', emailDispatched });
      } catch (err) {
        console.error('Short interview error:', err);
        res.status(500).json({ success: false, message: 'Failed to save short interview.' });
      }
    }
  );

  // Final Action 1: Send to Placement Coordinator (requires all 4 steps passed)
  app.post(
    '/api/interview-placement/interviewer/candidates/:candidateId/forward',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can forward candidates.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        const ex = access.existing;
        if (
          Number(ex.application_confirmed || 0) !== 1 ||
          ex.background_status !== 'Verified' ||
          !['Verified', 'Not Required'].includes(ex.visa_status) ||
          ex.interview_result !== 'Pass'
        ) {
          return res.status(400).json({
            success: false,
            message: 'All steps (Application Confirmed, Background Verified, Visa Verified/Not Required, Short Interview Pass) must pass before forwarding.'
          });
        }

        const { coordinatorId = '', notes = '', remarks = '' } = req.body || {};
        const forwardRemarks = String(remarks || notes || '').trim();
        const allEmps = await db.all('SELECT * FROM employees').catch(() => []);
        const coordEmp = (allEmps || []).find(
          (e) =>
            e.role === 'Placement Coordinator' &&
            ((coordinatorId && (e.employeeId === coordinatorId || e.id === coordinatorId)) ||
              (!coordinatorId && String(e.status || 'Active').toLowerCase() !== 'inactive'))
        );

        if (!coordEmp) {
          return res.status(400).json({ success: false, message: 'Please select a valid Placement Coordinator.' });
        }

        const coordId = coordEmp.employeeId || coordEmp.id;
        const coordName = coordEmp.name;
        const now = new Date().toISOString();

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            forwarded_to = ?,
            forwarded_to_name = ?,
            forwarded_at = ?,
            assignedCoordinatorId = ?,
            assignedCoordinatorName = ?,
            interviewer_status = 'Forwarded',
            latestInterviewResult = 'Selected',
            pipelineStage = 'Placement Coordinator Review',
            finalPlacementStatus = 'Placement Coordinator Review',
            notes = COALESCE(NULLIF(?, ''), notes),
            updatedAt = ?
           WHERE candidateId = ?`,
          [coordId, coordName, now, coordId, coordName, forwardRemarks, now, candidateId]
        );

        await logInterviewerStage(db, {
          candidateId,
          candidateName: access.candidateName,
          stage: 'Final Decision',
          status: `Forwarded to ${coordName}`,
          notes: forwardRemarks || `Forwarded to Placement Coordinator ${coordName}`,
          actor,
          previousStatus: ex.interviewer_status || 'Interview Passed',
          notifyTitle: 'Candidate Forwarded to Placement Coordinator',
          notifyMessage: `${access.candidateName} passed all checks and was forwarded to ${coordName}.`,
          targetRole: 'Placement Coordinator'
        });

        res.json({ success: true, forwarded_to: coordId, forwarded_to_name: coordName, status: 'Forwarded' });
      } catch (err) {
        console.error('Forward candidate error:', err);
        res.status(500).json({ success: false, message: 'Failed to forward candidate.' });
      }
    }
  );

  // Final Action 2: Reject with mandatory reason
  app.post(
    '/api/interview-placement/interviewer/candidates/:candidateId/reject',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can reject candidates.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        const reason = String(req.body?.reason || req.body?.rejectionReason || '').trim();
        if (!reason) {
          return res.status(400).json({ success: false, message: 'A rejection reason is mandatory.' });
        }

        const now = new Date().toISOString();
        const { docName = '', fileData = '', mimeType = '', fileSize = 0 } = req.body || {};
        const savedResume = await saveInterviewerDoc(db, { candidateId, stage: 'Resume', docName, fileData, mimeType, fileSize, actor });
        if (savedResume?.docUrl) {
          await db.run('UPDATE candidates SET resumeUrl = ?, resumeName = ? WHERE id = ?', [savedResume.docUrl, savedResume.docName, candidateId]).catch(() => {});
          await db.run('UPDATE candidate_profiles SET resumeUrl = ?, resumeName = ? WHERE id = ?', [savedResume.docUrl, savedResume.docName, candidateId]).catch(() => {});
        }
        await db.run(
          `UPDATE recruitment_pipeline_records SET
            interviewer_status = 'Rejected',
            latestInterviewResult = 'Rejected',
            rejectionReason = ?,
            rejected_at = ?,
            pipelineStage = 'Rejected',
            finalPlacementStatus = 'Rejected',
            notes = ?,
            updatedAt = ?
           WHERE candidateId = ?`,
          [reason, now, reason, now, candidateId]
        );

        await logInterviewerStage(db, {
          candidateId,
          candidateName: access.candidateName,
          stage: 'Final Decision',
          status: 'Rejected',
          notes: reason,
          actor,
          previousStatus: access.existing.interviewer_status || 'Assigned',
          notifyTitle: 'Candidate Rejected',
          notifyMessage: `${access.candidateName} was rejected. Reason: ${reason}`,
          targetRole: 'Interviewer'
        });

        res.json({ success: true, status: 'Rejected', rejectionReason: reason });
      } catch (err) {
        console.error('Reject candidate error:', err);
        res.status(500).json({ success: false, message: 'Failed to reject candidate.' });
      }
    }
  );

  // Remove/Delete from Interviewer Queue -> returns candidate to HR Lead Assign queue
  app.delete(
    '/api/interview-placement/interviewer/candidates/:candidateId',
    requireAllowedRoles(INTERVIEWER_ALLOWED_ROLES, 'Forbidden: Only assigned Interviewer or Admin can remove candidates from interview queue.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const access = await requireInterviewerCandidateAccess(db, candidateId, actor);
        if (access.errorStatus) return res.status(access.errorStatus).json({ success: false, message: access.errorMessage });

        const now = new Date().toISOString();
        const { docName = '', fileData = '', mimeType = '', fileSize = 0 } = req.body || {};
        const savedResume = await saveInterviewerDoc(db, { candidateId, stage: 'Resume', docName, fileData, mimeType, fileSize, actor });
        if (savedResume?.docUrl) {
          await db.run('UPDATE candidates SET resumeUrl = ?, resumeName = ? WHERE id = ?', [savedResume.docUrl, savedResume.docName, candidateId]).catch(() => {});
          await db.run('UPDATE candidate_profiles SET resumeUrl = ?, resumeName = ? WHERE id = ?', [savedResume.docUrl, savedResume.docName, candidateId]).catch(() => {});
        }
        await db.run(
          `UPDATE recruitment_pipeline_records SET
            assignedInterviewerId = '',
            assignedInterviewerName = '',
            assignedCoordinatorId = '',
            assignedCoordinatorName = '',
            pipelineStage = 'HR Operations Approved',
            finalPlacementStatus = 'Placement In Progress',
            interviewStatus = 'Pending',
            latestInterviewResult = '',
            latestInterviewScore = NULL,
            rejectionReason = '',
            application_confirmed = 0,
            confirmed_at = '',
            background_status = 'Pending',
            background_notes = '',
            background_doc_url = '',
            background_doc_name = '',
            background_updated_at = '',
            visa_status = 'Pending',
            visa_type = '',
            visa_expiry_date = '',
            visa_notes = '',
            visa_doc_url = '',
            visa_doc_name = '',
            visa_updated_at = '',
            interview_mode = '',
            interview_link = '',
            interview_date = '',
            interview_time = '',
            interview_notes = '',
            interview_result = '',
            interview_completed_at = '',
            notes = '',
            forwarded_to = '',
            forwarded_to_name = '',
            forwarded_at = '',
            rejected_at = '',
            interviewer_status = 'Assigned',
            assigned_at = '',
            updatedAt = ?
           WHERE candidateId = ?`,
          [now, candidateId]
        );

        await db.run('DELETE FROM interview_rounds WHERE candidateId = ?', [candidateId]).catch(() => {});

        await addActivityAndNotify(db, {
          candidateId,
          candidateName: access.candidateName,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: 'Removed from Interviewer Queue — Returned to HR Lead',
          previousStatus: access.existing.interviewer_status || access.existing.pipelineStage || 'Assigned',
          newStatus: 'Pending HR Lead Assignment',
          remarks: 'Candidate returned to HR Lead Interview Assign queue for re-assignment.',
          notifyTitle: 'Candidate Returned to HR Lead Queue',
          notifyMessage: `${access.candidateName} was removed from Interviewer queue and is ready to be assigned again.`,
          targetRole: 'HR Lead'
        });

        res.json({ success: true, message: 'Candidate removed and returned to HR Lead assign queue.' });
      } catch (err) {
        console.error('Remove from interviewer queue error:', err);
        res.status(500).json({ success: false, message: 'Failed to remove candidate from interviewer queue.' });
      }
    }
  );

  // 10c. Placement Coordinator Workflow APIs (Role-Protected)
  const PLACEMENT_ALLOWED_ROLES = ['Placement Coordinator', 'Super Admin', 'Admin'];

  const logPlacementStage = async (db, {
    candidateId,
    candidateName,
    stage,
    status,
    remarks = '',
    actor,
    previousStatus = '',
    notifyTitle,
    notifyMessage
  }) => {
    const now = new Date().toISOString();
    const logId = `PSL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await db.run(
      `INSERT INTO placement_stage_logs (id, candidateId, stage, status, remarks, actorId, actorName, actorRole, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [logId, candidateId, stage, status, remarks, actor.employeeId || '', actor.employeeName || 'Placement Coordinator', actor.employeeRole || 'Placement Coordinator', now]
    );
    await addActivityAndNotify(db, {
      candidateId,
      candidateName,
      employeeName: actor.employeeName,
      employeeRole: actor.employeeRole,
      action: `${stage}: ${status}`,
      previousStatus,
      newStatus: status,
      remarks,
      notifyTitle,
      notifyMessage,
      targetRole: 'Placement Coordinator'
    });
  };

  // List companies for dropdown
  app.get(
    '/api/interview-placement/placement/companies',
    requireAllowedRoles(PLACEMENT_ALLOWED_ROLES, 'Forbidden: Placement Coordinator access required.'),
    async (req, res) => {
      try {
        const db = req.db;
        const [saved, jobsRows, subRows] = await Promise.all([
          db.all('SELECT id, name, email, createdAt FROM placement_companies ORDER BY name ASC').catch(() => []),
          db.all('SELECT DISTINCT company FROM jobs WHERE company IS NOT NULL').catch(() => []),
          db.all('SELECT DISTINCT companyName, employerEmail FROM employer_submissions WHERE companyName IS NOT NULL').catch(() => [])
        ]);
        const byName = new Map();
        for (const c of saved || []) {
          const key = normalizeMatchStr(c.name);
          if (key) byName.set(key, c);
        }
        for (const s of subRows || []) {
          const key = normalizeMatchStr(s.companyName);
          if (key && !byName.has(key)) {
            byName.set(key, { id: `SUB-${key}`, name: s.companyName, email: s.employerEmail || '' });
          }
        }
        for (const j of jobsRows || []) {
          const key = normalizeMatchStr(j.company);
          if (key && !byName.has(key)) {
            byName.set(key, { id: `JOB-${key}`, name: j.company, email: '' });
          }
        }
        res.json({ success: true, companies: Array.from(byName.values()) });
      } catch (err) {
        console.error('Load placement companies error:', err);
        res.status(500).json({ success: false, message: 'Failed to load companies.' });
      }
    }
  );

  // Create a new company
  app.post(
    '/api/interview-placement/placement/companies',
    requireAllowedRoles(PLACEMENT_ALLOWED_ROLES, 'Forbidden: Placement Coordinator access required.'),
    async (req, res) => {
      try {
        const db = req.db;
        const name = String(req.body?.name || '').trim();
        const email = String(req.body?.email || '').trim();
        if (!name) {
          return res.status(400).json({ success: false, message: 'Company name is required.' });
        }
        const id = `CMP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        await db.run('INSERT INTO placement_companies (id, name, email, createdAt) VALUES (?, ?, ?, ?)', [id, name, email, new Date().toISOString()]);
        res.status(201).json({ success: true, company: { id, name, email } });
      } catch (err) {
        console.error('Create placement company error:', err);
        res.status(500).json({ success: false, message: 'Failed to create company.' });
      }
    }
  );

  // Send candidate(s) to company (single or bulk)
  app.post(
    '/api/interview-placement/placement/send-to-company',
    requireAllowedRoles(PLACEMENT_ALLOWED_ROLES, 'Forbidden: Only Placement Coordinator or Admin can send profiles to companies.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const {
          candidateId,
          candidateIds,
          companyId = '',
          companyName = '',
          companyEmail = '',
          message = ''
        } = req.body || {};

        const targetIds = Array.isArray(candidateIds) && candidateIds.length > 0
          ? candidateIds
          : (candidateId ? [candidateId] : []);

        if (targetIds.length === 0) {
          return res.status(400).json({ success: false, message: 'Select at least one candidate to send.' });
        }
        const resolvedCompanyName = String(companyName || '').trim();
        if (!resolvedCompanyName) {
          return res.status(400).json({ success: false, message: 'Company name is required.' });
        }

        let resolvedCompanyId = String(companyId || '').trim();
        const existingComp = resolvedCompanyId
          ? await db.get('SELECT * FROM placement_companies WHERE id = ?', [resolvedCompanyId]).catch(() => null)
          : await db.get('SELECT * FROM placement_companies WHERE LOWER(name) = LOWER(?)', [resolvedCompanyName]).catch(() => null);

        const resolvedCompanyEmail = String(companyEmail || existingComp?.email || '').trim();
        if (!resolvedCompanyEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedCompanyEmail)) {
          return res.status(400).json({
            success: false,
            message: 'A valid company email is required before sending. Please enter the company email.'
          });
        }

        if (existingComp) {
          resolvedCompanyId = existingComp.id;
          if (!existingComp.email || (companyEmail && companyEmail.trim() !== existingComp.email)) {
            await db.run('UPDATE placement_companies SET email = ? WHERE id = ?', [resolvedCompanyEmail, existingComp.id]).catch(() => {});
          }
        } else {
          resolvedCompanyId = `CMP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          await db.run(
            'INSERT INTO placement_companies (id, name, email, createdAt) VALUES (?, ?, ?, ?)',
            [resolvedCompanyId, resolvedCompanyName, resolvedCompanyEmail, new Date().toISOString()]
          );
        }

        const now = new Date().toISOString();
        const sentDate = now.slice(0, 10);
        const processed = [];
        const failedEmails = [];
        const coverMsg = String(message || '').trim();

        for (const cid of targetIds) {
          const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [cid]);
          if (!existing) continue;
          if (actor.employeeRole === 'Placement Coordinator' && !canCoordinatorManageCandidate(existing, actor)) {
            return res.status(403).json({ success: false, message: `Forbidden: Candidate ${cid} is not assigned to you.` });
          }

          const [candRow, profRow, candApps] = await Promise.all([
            db.get('SELECT name, email, phone, skills, experience, resumeName, resumeUrl FROM candidates WHERE id = ? LIMIT 1', [cid]).catch(() => null),
            db.get('SELECT name, email, phone, skills, experience, resumeName, resumeUrl FROM candidate_profiles WHERE id = ? LIMIT 1', [cid]).catch(() => null),
            db.all('SELECT resumeName, resumeUrl FROM candidate_applications WHERE candidateId = ? ORDER BY appliedDate DESC LIMIT 5', [cid]).catch(() => [])
          ]);

          const candName = candRow?.name || profRow?.name || cid;
          const jobTitle = existing.jobTitle || 'Applied Position';
          const candExp = candRow?.experience || profRow?.experience || 'Experienced Professional';
          const rawSkills = candRow?.skills || profRow?.skills || '';
          let parsedSkillsText = '—';
          try {
            const arr = typeof rawSkills === 'string' && rawSkills.trim().startsWith('[') ? JSON.parse(rawSkills) : String(rawSkills || '').split(',');
            const cleanArr = (Array.isArray(arr) ? arr : []).map((s) => String(s || '').trim()).filter(Boolean);
            if (cleanArr.length > 0) parsedSkillsText = cleanArr.join(', ');
          } catch {
            if (rawSkills) parsedSkillsText = String(rawSkills);
          }

          const bgvStat = existing.background_status || existing.docVerificationStatus || 'Verified';
          const visaStat = existing.visa_status || 'Verified';
          const appResume = (candApps || []).find((a) => String(a.resumeUrl || '').trim());
          const resumeUrl = appResume?.resumeUrl || profRow?.resumeUrl || candRow?.resumeUrl || '';
          const resumeName = (appResume?.resumeUrl ? appResume.resumeName : '') || profRow?.resumeName || candRow?.resumeName || 'Candidate-Resume.pdf';

          const attachments = [];
          let resumeLinkHtml = '<p style="color:#64748b;">No resume attached.</p>';
          if (resumeUrl && String(resumeUrl).startsWith('data:')) {
            const m = String(resumeUrl).match(/^data:([^;]+);base64,(.*)$/);
            if (m) {
              attachments.push({
                filename: resumeName,
                content: Buffer.from(m[2], 'base64'),
                contentType: m[1] || 'application/pdf'
              });
              resumeLinkHtml = `<p><strong>Resume Attached:</strong> ${resumeName}</p>`;
            }
          } else if (resumeUrl) {
            const baseOrigin = process.env.FRONTEND_URL || 'https://www.therevivalinternational.com';
            const fullUrl = resumeUrl.startsWith('http') ? resumeUrl : `${baseOrigin}${resumeUrl}`;
            resumeLinkHtml = `<p><strong>Resume / Profile Link:</strong> <a href="${fullUrl}" target="_blank" style="color:#2563eb;">View ${resumeName}</a></p>`;
          }

          const subject = `Candidate Profile: ${candName} - ${jobTitle}`;
          const html = `
            <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #0f172a;">
              <h2 style="margin-top:0; color:#0f172a;">Candidate Profile Submission</h2>
              <p>Dear <strong>${resolvedCompanyName}</strong> Hiring Team,</p>
              <p>Please find below the candidate profile shared by <strong>${actor.employeeName || 'Placement Coordinator'}</strong> (${actor.employeeRole || 'Placement Coordinator'}) at <strong>The Revival International</strong>.</p>
              ${coverMsg ? `<div style="background:#fefce8; border:1px solid #fef08a; border-radius:8px; padding:12px 16px; margin:14px 0;"><strong>Cover Message:</strong><br/>${coverMsg}</div>` : ''}
              <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:16px; margin:16px 0;">
                <p style="margin:4px 0;"><strong>Candidate Name:</strong> ${candName}</p>
                <p style="margin:4px 0;"><strong>Position:</strong> ${jobTitle}</p>
                <p style="margin:4px 0;"><strong>Experience:</strong> ${candExp}</p>
                <p style="margin:4px 0;"><strong>Skills:</strong> ${parsedSkillsText}</p>
                <p style="margin:4px 0;"><strong>Verification Status:</strong> BGV: ${bgvStat} • Visa: ${visaStat}</p>
              </div>
              ${resumeLinkHtml}
              <p style="font-size:12px; color:#64748b; margin-top:20px;">Reply directly to this email to schedule an interview or share feedback.</p>
            </div>
          `;

          const emailLogId = `EML-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
          try {
            await safeSendMail({
              to: resolvedCompanyEmail,
              subject,
              html,
              attachments
            });
            await db.run(
              `INSERT INTO placement_email_logs (id, candidateId, candidateName, companyName, to_email, subject, status, error, sent_at, sent_by, createdAt)
               VALUES (?, ?, ?, ?, ?, ?, 'sent', '', ?, ?, ?)`,
              [emailLogId, cid, candName, resolvedCompanyName, resolvedCompanyEmail, subject, now, actor.employeeName || 'Placement Coordinator', now]
            ).catch(() => {});
          } catch (mailErr) {
            console.error('[Send to Company Email Failed]', cid, resolvedCompanyEmail, mailErr);
            const errText = mailErr?.message || 'SMTP dispatch failed';
            await db.run(
              `INSERT INTO placement_email_logs (id, candidateId, candidateName, companyName, to_email, subject, status, error, sent_at, sent_by, createdAt)
               VALUES (?, ?, ?, ?, ?, ?, 'failed', ?, ?, ?, ?)`,
              [emailLogId, cid, candName, resolvedCompanyName, resolvedCompanyEmail, subject, errText, now, actor.employeeName || 'Placement Coordinator', now]
            ).catch(() => {});
            failedEmails.push({ candidateId: cid, candidateName: candName, error: errText });
            continue;
          }

          await db.run(
            `UPDATE recruitment_pipeline_records SET
              company_id = ?,
              sent_company_name = ?,
              sent_company_email = ?,
              companyName = ?,
              sent_date = ?,
              sent_message = ?,
              company_response = '',
              response_date = '',
              placement_status = 'Sent to Company',
              pipelineStage = 'Submitted to Employer',
              finalPlacementStatus = 'Submitted to Employer',
              updatedAt = ?
             WHERE candidateId = ?`,
            [resolvedCompanyId, resolvedCompanyName, resolvedCompanyEmail, resolvedCompanyName, sentDate, coverMsg, now, cid]
          );

          const subId = `SUB-${cid}-${Date.now()}-${Math.floor(Math.random() * 100)}`;
          await db.run(
            `INSERT INTO employer_submissions (
              id, candidateId, companyName, employerEmail, jobTitle, jobLocation, submissionDate, submissionRemarks, consentRecorded, status, submittedBy, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'Submitted', ?, ?, ?)`,
            [subId, cid, resolvedCompanyName, resolvedCompanyEmail, existing.jobTitle || 'Role', existing.jobLocation || '', sentDate, coverMsg, actor.employeeName, now, now]
          );

          await logPlacementStage(db, {
            candidateId: cid,
            candidateName: candName,
            stage: 'Candidate Coordination',
            status: `Sent to Company (${resolvedCompanyName})`,
            remarks: coverMsg || `Profile emailed to ${resolvedCompanyName} (${resolvedCompanyEmail})`,
            actor,
            previousStatus: existing.placement_status || 'New',
            notifyTitle: 'Profile Sent to Company',
            notifyMessage: `${candName} emailed to ${resolvedCompanyName} (${resolvedCompanyEmail}).`
          });
          processed.push(cid);
        }

        if (failedEmails.length > 0 && processed.length === 0) {
          return res.status(502).json({
            success: false,
            emailFailed: true,
            message: `Failed to send email to ${resolvedCompanyEmail}: ${failedEmails[0].error}`,
            errors: failedEmails
          });
        }

        res.json({
          success: true,
          sentCount: processed.length,
          failedCount: failedEmails.length,
          errors: failedEmails,
          candidateIds: processed,
          companyId: resolvedCompanyId,
          companyName: resolvedCompanyName,
          companyEmail: resolvedCompanyEmail
        });
      } catch (err) {
        console.error('Send to company error:', err);
        res.status(500).json({ success: false, message: 'Failed to send candidate(s) to company.' });
      }
    }
  );

  // Record Company Response (Selected / Rejected / On Hold)
  app.post(
    '/api/interview-placement/placement/:candidateId/company-response',
    requireAllowedRoles(PLACEMENT_ALLOWED_ROLES, 'Forbidden: Placement Coordinator access required.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (!existing) {
          return res.status(404).json({ success: false, message: 'Candidate pipeline record not found.' });
        }
        if (actor.employeeRole === 'Placement Coordinator' && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: You can only update your own assigned candidates.' });
        }

        const { company_response, response_date, remarks = '' } = req.body || {};
        const hasSent = Boolean(
          existing.sent_date ||
          existing.sent_company_name ||
          existing.pipelineStage === 'Submitted to Employer' ||
          (existing.placement_status && existing.placement_status !== 'New')
        );
        if (!hasSent) {
          return res.status(400).json({ success: false, message: 'Invalid transition: Candidate must be Sent to Company before recording a company result.' });
        }
        const compIntRow = await db.get('SELECT status FROM company_interviews WHERE candidateId = ? ORDER BY updatedAt DESC LIMIT 1', [candidateId]).catch(() => null);
        const alreadyHasResult = ['Selected', 'Rejected', 'On Hold', 'Offer Released', 'Offer Accepted', 'Offer Declined', 'Joined'].includes(existing.placement_status);
        const isInterviewCompleted =
          compIntRow?.status === 'Completed' ||
          existing.placement_status === 'Interview Completed' ||
          existing.interviewStatus === 'Completed' ||
          alreadyHasResult;
        if (!isInterviewCompleted) {
          return res.status(400).json({
            success: false,
            message: 'Invalid transition: Company Interview must be marked Completed before recording a company result.'
          });
        }
        if (!['Selected', 'Rejected', 'On Hold'].includes(company_response)) {
          return res.status(400).json({ success: false, message: 'company_response must be Selected, Rejected, or On Hold.' });
        }
        if (!String(response_date || '').trim()) {
          return res.status(400).json({ success: false, message: 'Response date is required.' });
        }

        const cleanRemarks = String(remarks || '').trim();
        const contactParts = [
          String(req.body?.employerContactName || '').trim(),
          String(req.body?.employerContactEmail || '').trim(),
          String(req.body?.employerContactPhone || '').trim()
        ].filter(Boolean);
        const contactSummary = contactParts.join(' • ');

        // Idempotency: do not create duplicate history/stage logs if result and date are unchanged
        if (
          existing.company_response === company_response &&
          existing.response_date === response_date &&
          String(existing.company_remarks || '').trim() === cleanRemarks
        ) {
          if (contactSummary) {
            await db.run(
              'UPDATE company_interviews SET companyContact = ?, updatedAt = ? WHERE candidateId = ?',
              [contactSummary, new Date().toISOString(), candidateId]
            ).catch(() => {});
          }
          return res.json({ success: true, company_response, placement_status: existing.placement_status || company_response, deduplicated: true });
        }

        const now = new Date().toISOString();
        const nextPipelineStage =
          company_response === 'Selected' ? 'Employer Selected' :
          company_response === 'Rejected' ? 'Employer Rejected' : 'Employer On Hold';

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            company_response = ?,
            response_date = ?,
            company_remarks = ?,
            placement_status = ?,
            pipelineStage = ?,
            finalPlacementStatus = ?,
            updatedAt = ?
           WHERE candidateId = ?`,
          [company_response, response_date, cleanRemarks, company_response, nextPipelineStage, nextPipelineStage, now, candidateId]
        );
        if (contactSummary) {
          await db.run(
            'UPDATE company_interviews SET companyContact = ?, updatedAt = ? WHERE candidateId = ?',
            [contactSummary, now, candidateId]
          ).catch(() => {});
        }

        const candRow = await db.get('SELECT name FROM candidates WHERE id = ? LIMIT 1', [candidateId]).catch(() => null);
        const profRow = !candRow ? await db.get('SELECT name FROM candidate_profiles WHERE id = ? LIMIT 1', [candidateId]).catch(() => null) : null;
        const candName = candRow?.name || profRow?.name || candidateId;

        await logPlacementStage(db, {
          candidateId,
          candidateName: candName,
          stage: 'Results & Follow-up',
          status: company_response,
          remarks: `${response_date}${cleanRemarks ? ` • ${cleanRemarks}` : ''}${contactSummary ? ` • Contact: ${contactSummary}` : ''}`,
          actor,
          previousStatus: existing.placement_status || 'Interview Completed',
          notifyTitle: `Company Response: ${company_response}`,
          notifyMessage: `${candName} marked ${company_response} by ${existing.sent_company_name || existing.companyName || 'Company'} on ${response_date}.`
        });

        res.json({ success: true, company_response, placement_status: company_response });
      } catch (err) {
        console.error('Company response error:', err);
        res.status(500).json({ success: false, message: 'Failed to record company response.' });
      }
    }
  );

  // Release Offer (Placement & Offers)
  app.post(
    '/api/interview-placement/placement/:candidateId/release-offer',
    requireAllowedRoles(PLACEMENT_ALLOWED_ROLES, 'Forbidden: Placement Coordinator access required.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { candidateId } = req.params;
        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [candidateId]);
        if (!existing) {
          return res.status(404).json({ success: false, message: 'Candidate record not found.' });
        }
        if (actor.employeeRole === 'Placement Coordinator' && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: You can only manage offers for your assigned candidates.' });
        }

        const isSelected = existing.company_response === 'Selected' || existing.placement_status === 'Selected' || existing.pipelineStage === 'Employer Selected';
        if (!isSelected) {
          return res.status(400).json({ success: false, message: 'Offer can only be released for Selected candidates.' });
        }
        const gateCheck = await requireVerifiedForPlacement(db, res, candidateId, existing);
        if (!gateCheck.ok) return;

        const {
          company = existing.sent_company_name || existing.companyName || '',
          position = existing.jobTitle || '',
          salary = '',
          currency = 'AED',
          joiningDate = '',
          remarks = '',
          docName = '',
          fileData = '',
          mimeType = ''
        } = req.body || {};

        if (!String(company).trim() || !String(position).trim() || !String(salary).trim() || !String(joiningDate).trim()) {
          return res.status(400).json({ success: false, message: 'Company, position, salary, and joining date are required.' });
        }

        const now = new Date().toISOString();
        const offerId = `OFR-${candidateId}-${Date.now()}`;
        const letterUrl = docName && fileData ? `/api/interview-placement/placement/offers/${offerId}/letter` : '';

        await db.run(
          `INSERT INTO placement_offers (
            id, candidateId, offeredJobRole, companyName, salary, currency, offerReleaseDate, joiningDate,
            candidateAcceptance, offerStatus, finalPlacementStatus, offer_letter_url, offer_letter_name, offer_letter_data, offer_letter_mime, remarks, createdBy, createdAt, updatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 'Offer Released', 'Offer Released', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [offerId, candidateId, position.trim(), company.trim(), salary.trim(), currency, now.slice(0, 10), joiningDate, letterUrl, docName || '', fileData || '', mimeType || '', remarks, actor.employeeName, now, now]
        );

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            placement_status = 'Offer Released',
            pipelineStage = 'Offer Released',
            finalPlacementStatus = 'Offer Released',
            updatedAt = ?
           WHERE candidateId = ?`,
          [now, candidateId]
        );

        const candRow = await db.get('SELECT name FROM candidates WHERE id = ? LIMIT 1', [candidateId]).catch(() => null);
        const profRow = !candRow ? await db.get('SELECT name FROM candidate_profiles WHERE id = ? LIMIT 1', [candidateId]).catch(() => null) : null;
        const candName = candRow?.name || profRow?.name || candidateId;

        await logPlacementStage(db, {
          candidateId,
          candidateName: candName,
          stage: 'Placement & Offers',
          status: 'Offer Released',
          remarks: `${company} • ${position} • ${currency} ${salary} • Joining: ${joiningDate}`,
          actor,
          previousStatus: existing.placement_status || 'Selected',
          notifyTitle: 'Offer Released',
          notifyMessage: `Offer released for ${candName} at ${company} (${position}).`
        });

        res.status(201).json({ success: true, offerId, offerStatus: 'Offer Released', letterUrl });
      } catch (err) {
        console.error('Release offer error:', err);
        res.status(500).json({ success: false, message: 'Failed to release offer.' });
      }
    }
  );

  // Update Offer Status (Accepted / Declined / Joined)
  app.post(
    '/api/interview-placement/placement/offers/:offerId/status',
    requireAllowedRoles(PLACEMENT_ALLOWED_ROLES, 'Forbidden: Placement Coordinator access required.'),
    async (req, res) => {
      try {
        const db = req.db;
        const actor = getActor(req);
        const { offerId } = req.params;
        const { status, remarks = '' } = req.body || {};

        if (!['Accepted', 'Declined', 'Joined'].includes(status)) {
          return res.status(400).json({ success: false, message: 'Status must be Accepted, Declined, or Joined.' });
        }

        const offer = await db.get('SELECT * FROM placement_offers WHERE id = ?', [offerId]);
        if (!offer) {
          return res.status(404).json({ success: false, message: 'Offer not found.' });
        }
        const existing = await db.get('SELECT * FROM recruitment_pipeline_records WHERE candidateId = ?', [offer.candidateId]);
        if (actor.employeeRole === 'Placement Coordinator' && existing && !canCoordinatorManageCandidate(existing, actor)) {
          return res.status(403).json({ success: false, message: 'Forbidden: You can only update offers for your assigned candidates.' });
        }
        const curOfferStatus = String(offer.offerStatus || '').trim();
        if (status === 'Joined' && !['Accepted', 'Offer Accepted'].includes(curOfferStatus)) {
          return res.status(400).json({ success: false, message: 'Invalid transition: Offer must be Accepted before marking Joined.' });
        }
        if (['Accepted', 'Declined'].includes(status) && !['Offer Released', 'Released', 'Pending'].includes(curOfferStatus)) {
          return res.status(400).json({ success: false, message: `Invalid transition: Cannot mark offer as ${status} from status "${curOfferStatus || 'Unknown'}".` });
        }

        const now = new Date().toISOString();
        const acceptedAt = status === 'Accepted' ? now : (offer.accepted_at || null);
        const declinedAt = status === 'Declined' ? now : (offer.declined_at || null);
        const joinedAt = status === 'Joined' ? now : (offer.joiningConfirmedAt || null);
        const candidateAcceptance = status === 'Declined' ? 'Declined' : 'Accepted';
        const nextPipelineStage = status === 'Accepted' ? 'Offer Accepted' : status === 'Declined' ? 'Offer Declined' : 'Joined';

        await db.run(
          `UPDATE placement_offers SET
            offerStatus = ?,
            candidateAcceptance = ?,
            finalPlacementStatus = ?,
            accepted_at = COALESCE(?, accepted_at),
            declined_at = COALESCE(?, declined_at),
            joiningConfirmedAt = COALESCE(?, joiningConfirmedAt),
            remarks = COALESCE(NULLIF(?, ''), remarks),
            updatedAt = ?
           WHERE id = ?`,
          [status, candidateAcceptance, nextPipelineStage, acceptedAt, declinedAt, joinedAt, remarks, now, offerId]
        );

        await db.run(
          `UPDATE recruitment_pipeline_records SET
            placement_status = ?,
            pipelineStage = ?,
            finalPlacementStatus = ?,
            updatedAt = ?
           WHERE candidateId = ?`,
          [status, nextPipelineStage, nextPipelineStage, now, offer.candidateId]
        );

        const candRow = await db.get('SELECT name FROM candidates WHERE id = ? LIMIT 1', [offer.candidateId]).catch(() => null);
        const profRow = !candRow ? await db.get('SELECT name FROM candidate_profiles WHERE id = ? LIMIT 1', [offer.candidateId]).catch(() => null) : null;
        const candName = candRow?.name || profRow?.name || offer.candidateId;

        await logPlacementStage(db, {
          candidateId: offer.candidateId,
          candidateName: candName,
          stage: 'Placement & Offers',
          status,
          remarks: remarks || `${offer.companyName} • ${offer.offeredJobRole}`,
          actor,
          previousStatus: offer.offerStatus || 'Offer Released',
          notifyTitle: `Offer ${status}`,
          notifyMessage: `${candName} offer at ${offer.companyName} marked ${status}.`
        });

        res.json({ success: true, status, updatedAt: now });
      } catch (err) {
        console.error('Update placement offer status error:', err);
        res.status(500).json({ success: false, message: 'Failed to update offer status.' });
      }
    }
  );

  // Serve Offer Letter file
  app.get('/api/interview-placement/placement/offers/:offerId/letter', async (req, res) => {
    try {
      const db = await getDb();
      await ensureTables(db);
      const offer = await db.get('SELECT offer_letter_data, offer_letter_mime, offer_letter_name FROM placement_offers WHERE id = ?', [req.params.offerId]);
      if (!offer || !offer.offer_letter_data) {
        return res.status(404).json({ success: false, message: 'Offer letter not found.' });
      }
      const base64 = String(offer.offer_letter_data).includes(',') ? String(offer.offer_letter_data).split(',')[1] : String(offer.offer_letter_data);
      const buf = Buffer.from(base64, 'base64');
      res.setHeader('Content-Type', offer.offer_letter_mime || 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${String(offer.offer_letter_name || 'offer-letter').replace(/"/g, '')}"`);
      res.send(buf);
    } catch (err) {
      console.error('Serve offer letter error:', err);
      res.status(500).json({ success: false, message: 'Failed to load offer letter.' });
    }
  });

  // 11. Activity History & Notifications
  app.get('/api/interview-placement/activity', async (req, res) => {
    try {
      const db = await getDb();
      await ensureTables(db);
      const { candidateId } = req.query || {};
      const actor = await resolveWorkflowActor(req, db);
      const effectiveRole = (actor.verified ? actor.role : (req.query?.role || actor.role)) || '';
      const effectiveEmpId = (actor.verified ? actor.employeeId : (req.query?.employeeId || actor.employeeId)) || '';
      const effectiveEmpName = (actor.verified ? actor.name : (req.query?.employeeName || actor.name)) || '';
      const actorRef = { id: actor.id, employeeId: effectiveEmpId, employeeName: effectiveEmpName };

      let logs = candidateId
        ? await db.all('SELECT * FROM recruitment_activity_logs WHERE candidateId = ? ORDER BY createdAt DESC LIMIT 100', [candidateId])
        : await db.all('SELECT * FROM recruitment_activity_logs ORDER BY createdAt DESC LIMIT 100');
      let notifications = await db.all('SELECT * FROM recruitment_notifications ORDER BY createdAt DESC LIMIT 50');

      if (effectiveRole === 'Interviewer') {
        const assignedRows = await db.all('SELECT candidateId, assignedInterviewerId, assignedInterviewerName FROM recruitment_pipeline_records').catch(() => []);
        const ownCandidateIds = new Set(
          (assignedRows || [])
            .filter((r) => matchesActorPerson(r.assignedInterviewerId, r.assignedInterviewerName, actorRef))
            .map((r) => r.candidateId)
        );
        logs = (logs || []).filter((l) => !l.candidateId || ownCandidateIds.has(l.candidateId));
        notifications = (notifications || []).filter(
          (n) => (!n.candidateId || ownCandidateIds.has(n.candidateId)) && ['Interviewer', 'All'].includes(n.targetRole || 'All')
        );
      } else if (effectiveRole === 'Placement Coordinator') {
        const assignedRows = await db.all('SELECT candidateId, assignedCoordinatorId, assignedCoordinatorName, latestInterviewResult, pipelineStage, finalPlacementStatus FROM recruitment_pipeline_records').catch(() => []);
        const ownCandidateIds = new Set(
          (assignedRows || [])
            .filter((r) => canCoordinatorManageCandidate(r, actorRef))
            .map((r) => r.candidateId)
        );
        logs = (logs || []).filter((l) => !l.candidateId || ownCandidateIds.has(l.candidateId));
        notifications = (notifications || []).filter(
          (n) => (!n.candidateId || ownCandidateIds.has(n.candidateId)) && ['Placement Coordinator', 'All'].includes(n.targetRole || 'All')
        );
      }

      res.json({ success: true, logs, notifications });
    } catch (err) {
      console.error('Activity log error:', err);
      res.status(500).json({ success: false, message: 'Failed to load activity history.' });
    }
  });

  app.post('/api/interview-placement/notifications/mark-read', async (req, res) => {
    try {
      const db = await getDb();
      await ensureTables(db);
      await db.run('UPDATE recruitment_notifications SET isRead = 1');
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false });
    }
  });

  // 12. Role-Wide CRM Team Directory & Real Work Activity (excludes Admin & Super Admin)
  app.get('/api/crm/team-work-directory', async (req, res) => {
    try {
      const db = await getDb();
      await ensureTables(db);
      const actor = await resolveWorkflowActor(req, db);
      if (!actor) {
        return res.status(401).json({ success: false, message: 'CRM authentication required.' });
      }

      // Compute IST date boundaries cleanly so Day / Week / Month / Overall align with attendance dates
      const now = new Date();
      const istOffsetMs = 5.5 * 60 * 60 * 1000;
      const istNow = new Date(now.getTime() + istOffsetMs);
      const todayStr = istNow.toISOString().slice(0, 10);
      const weekStartDate = new Date(istNow);
      weekStartDate.setUTCDate(weekStartDate.getUTCDate() - 6);
      const weekStartStr = weekStartDate.toISOString().slice(0, 10);
      const monthStartStr = `${todayStr.slice(0, 7)}-01`;

      const toIstDateStr = (ts) => {
        if (!ts) return '';
        const s = String(ts).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        const parsed = new Date(s);
        if (Number.isNaN(parsed.getTime())) return s.slice(0, 10);
        return new Date(parsed.getTime() + istOffsetMs).toISOString().slice(0, 10);
      };

      const isInPeriod = (tsOrDate, period) => {
        if (period === 'overall') return true;
        const dStr = toIstDateStr(tsOrDate);
        if (!dStr) return false;
        if (period === 'day') return dStr === todayStr;
        if (period === 'week') return dStr >= weekStartStr && dStr <= todayStr;
        if (period === 'month') return dStr >= monthStartStr && dStr <= todayStr;
        return true;
      };

      const formatMinsHuman = (mins) => {
        const safe = Math.max(0, Math.round(Number(mins) || 0));
        return `${Math.floor(safe / 60)}h ${String(safe % 60).padStart(2, '0')}m`;
      };

      const [
        employees,
        pipelineRecords,
        interviewRounds,
        employerSubmissions,
        employerInterviews,
        placementOffers,
        hrTasks,
        activityLogs,
        dailyReports,
        enquiryActivities,
        followUps,
        verifications,
        attendanceRecords,
        attendanceAudits,
        lateApprovals,
        leaveRequests,
        shiftAssignments,
        regularizations,
        announcements,
        auditLogs,
        candidateRows
      ] = await Promise.all([
        db.all(`SELECT id, employeeId, name, email, phone, role, department, status, createdAt FROM employees WHERE LOWER(COALESCE(status, 'Active')) != 'inactive' ORDER BY role ASC, name ASC`).catch(() => []),
        db.all(`SELECT * FROM recruitment_pipeline_records ORDER BY updatedAt DESC`).catch(() => []),
        db.all(`SELECT * FROM interview_rounds ORDER BY updatedAt DESC`).catch(() => []),
        db.all(`SELECT * FROM employer_submissions ORDER BY createdAt DESC`).catch(() => []),
        db.all(`SELECT * FROM employer_interviews ORDER BY createdAt DESC`).catch(() => []),
        db.all(`SELECT * FROM placement_offers ORDER BY updatedAt DESC`).catch(() => []),
        db.all(`SELECT * FROM hr_task_assignments ORDER BY updatedAt DESC`).catch(() => []),
        db.all(`SELECT * FROM recruitment_activity_logs ORDER BY createdAt DESC LIMIT 1000`).catch(() => []),
        db.all(`SELECT * FROM daily_work_reports ORDER BY reportDate DESC, submittedAt DESC LIMIT 500`).catch(() => []),
        db.all(`SELECT * FROM enquiry_activities ORDER BY createdAt DESC LIMIT 500`).catch(() => []),
        db.all(`SELECT * FROM follow_ups ORDER BY createdAt DESC LIMIT 500`).catch(() => []),
        db.all(`SELECT * FROM candidate_verifications ORDER BY updatedAt DESC LIMIT 500`).catch(() => []),
        db.all(`SELECT * FROM attendance_records ORDER BY workDate DESC, checkInAt DESC LIMIT 1000`).catch(() => []),
        db.all(`SELECT * FROM attendance_audit_logs ORDER BY createdAt DESC LIMIT 500`).catch(() => []),
        db.all(`SELECT * FROM late_login_approval_requests ORDER BY decisionTimestamp DESC, createdAt DESC LIMIT 300`).catch(() => []),
        db.all(`SELECT * FROM employee_leave_requests ORDER BY reviewedAt DESC, createdAt DESC LIMIT 300`).catch(() => []),
        db.all(`SELECT * FROM employee_shift_assignments ORDER BY assignedAt DESC, createdAt DESC LIMIT 300`).catch(() => []),
        db.all(`SELECT * FROM attendance_regularizations ORDER BY reviewedAt DESC, createdAt DESC LIMIT 300`).catch(() => []),
        db.all(`SELECT * FROM company_announcements ORDER BY created_at DESC LIMIT 200`).catch(() => []),
        db.all(`SELECT * FROM audit_logs ORDER BY createdAt DESC LIMIT 500`).catch(() => []),
        db.all(`SELECT id, name, currentRole FROM candidates`).catch(() => [])
      ]);

      const candidateNameMap = new Map((candidateRows || []).map((c) => [c.id, c.name]));

      const isExcludedAdminRole = (role) => ['admin', 'super admin', 'superadmin'].includes(normalizeMatchStr(role));
      const matchesEmpField = (val, emp) => {
        const needle = normalizeMatchStr(val);
        if (!needle) return false;
        const empId = normalizeMatchStr(emp.employeeId);
        const rowId = normalizeMatchStr(emp.id);
        const empName = normalizeMatchStr(emp.name);
        const empEmail = normalizeMatchStr(emp.email);
        return (
          (empId && needle === empId) ||
          (rowId && needle === rowId) ||
          (empName && (needle === empName || needle.startsWith(`${empName} (`))) ||
          (empEmail && needle === empEmail)
        );
      };

      const computeAttNetMinutes = (a) => {
        const stored = Number(a.netWorkMinutes ?? a.networkminutes ?? 0);
        if (stored > 0) return stored;
        if (a.checkInAt && a.checkOutAt) {
          const diff = Math.round((new Date(a.checkOutAt).getTime() - new Date(a.checkInAt).getTime()) / 60000);
          return Math.max(0, diff - (Number(a.totalBreakMinutes || 0)));
        }
        if (a.checkInAt && !a.checkOutAt && a.workDate === todayStr) {
          const diff = Math.round((now.getTime() - new Date(a.checkInAt).getTime()) / 60000);
          return Math.max(0, diff - (Number(a.totalBreakMinutes || 0)));
        }
        return 0;
      };

      const teamMembers = (employees || [])
        .filter((emp) => !isExcludedAdminRole(emp.role))
        .map((emp) => {
          const empActor = { id: emp.id, employeeId: emp.employeeId, employeeName: emp.name };
          const empKey = emp.employeeId || emp.id;

          const assignedTasks = (hrTasks || []).filter(
            (t) =>
              matchesActorPerson(t.assignedEmployeeId, t.assignedEmployeeName, empActor) ||
              matchesEmpField(t.assignedEmployeeEmail, emp) ||
              matchesActorPerson(t.assignedById, t.assignedByName, empActor)
          );

          const myRounds = (interviewRounds || []).filter(
            (r) =>
              matchesActorPerson(r.interviewerId, r.interviewerName, empActor) ||
              matchesEmpField(r.evaluatedBy, emp)
          );

          const myPipeline = (pipelineRecords || []).filter(
            (p) =>
              matchesActorPerson(p.assignedInterviewerId, p.assignedInterviewerName, empActor) ||
              matchesActorPerson(p.assignedCoordinatorId, p.assignedCoordinatorName, empActor) ||
              matchesEmpField(p.hrApprovedBy, emp) ||
              matchesEmpField(p.placementDecidedBy, emp)
          );

          const mySubmissions = (employerSubmissions || []).filter((s) => matchesEmpField(s.submittedBy, emp));
          const myEmployerInterviews = (employerInterviews || []).filter((i) => matchesEmpField(i.createdBy, emp));
          const myOffers = (placementOffers || []).filter((o) => matchesEmpField(o.createdBy, emp));
          const myReports = (dailyReports || []).filter((r) => matchesEmpField(r.employeeId, emp));
          const myEnquiryActs = (enquiryActivities || []).filter((ea) => matchesEmpField(ea.createdBy, emp));
          const myFollowUps = (followUps || []).filter(
            (f) => matchesEmpField(f.assignedTo, emp) || matchesEmpField(f.createdBy, emp)
          );
          const myVerifications = (verifications || []).filter(
            (v) =>
              matchesActorPerson(v.assignedReviewerId, v.assignedReviewerName, empActor) ||
              matchesActorPerson(v.reviewerId, v.reviewerName, empActor)
          );
          const myAttAudits = (attendanceAudits || []).filter(
            (aa) => matchesActorPerson(aa.actorId, aa.actorName, empActor)
          );
          const myLateApprovals = (lateApprovals || []).filter(
            (la) =>
              matchesActorPerson(la.approverId, la.approverName, empActor) ||
              matchesEmpField(la.reviewedBy, emp)
          );
          const myLeaveReviews = (leaveRequests || []).filter(
            (lv) => matchesEmpField(lv.reviewedBy, emp)
          );
          const myShiftAssigns = (shiftAssignments || []).filter(
            (sh) => matchesActorPerson(sh.assignedBy, sh.assignedByName, empActor)
          );
          const myRegReviews = (regularizations || []).filter(
            (reg) => matchesActorPerson(reg.reviewerId, reg.reviewerName, empActor)
          );
          const myAnnouncements = (announcements || []).filter(
            (an) => matchesEmpField(an.created_by, emp) || matchesEmpField(an.created_by_name, emp)
          );
          const myRecruitLogs = (activityLogs || []).filter((al) => matchesEmpField(al.employeeName, emp));
          const myAuditLogs = (auditLogs || []).filter(
            (au) => matchesActorPerson(au.userId, au.userName, empActor)
          );
          const myAttendanceRows = (attendanceRecords || []).filter(
            (a) => matchesActorPerson(a.employeeId, a.employeeName, empActor)
          );

          const humanizeAuditAction = (au) => {
            const act = String(au.action || '').trim();
            const ent = String(au.entityType || '').trim();
            if (/APPROVE_LATE/i.test(act)) return 'Approved Late Check-In';
            if (/REJECT_LATE/i.test(act)) return 'Rejected Late Check-In';
            if (/ASSIGN_SHIFT/i.test(act)) return 'Assigned Employee Shift';
            if (/CREATE|POST/i.test(act) && /job/i.test(ent)) return 'Published New Vacancy';
            if (/UPDATE|EDIT/i.test(act) && /job/i.test(ent)) return 'Updated Vacancy Details';
            if (/CREATE|ADD/i.test(act) && /cand/i.test(ent)) return 'Added Candidate Profile';
            if (/UPDATE|STAGE/i.test(act) && /cand/i.test(ent)) return 'Updated Candidate Pipeline';
            return `${act.replace(/_/g, ' ')}${ent ? ` — ${ent}` : ''}`;
          };

          const humanizeAttendanceAction = (aa) => {
            const act = String(aa.action || '').trim();
            if (act === 'CHECK_IN') return `Checked In for Shift (${aa.workDate})`;
            if (act === 'CHECK_OUT' || act === 'REPORT_AND_CHECK_OUT') return `Checked Out & Closed Shift (${aa.workDate})`;
            if (act === 'LATE_APPROVED') return `Approved Late Entry (${aa.workDate})`;
            if (act === 'LATE_REJECTED') return `Declined Late Entry (${aa.workDate})`;
            return `${act.replace(/_/g, ' ')} (${aa.workDate})`;
          };

          const timeline = [
            ...myRecruitLogs.map((l) => ({
              id: `rec-${l.id}`,
              category: 'Recruitment Pipeline',
              title: l.action || 'Workflow Action',
              targetName: l.candidateName || candidateNameMap.get(l.candidateId) || l.candidateId || '',
              status: l.newStatus || l.previousStatus || '',
              detail: l.remarks || '',
              timestamp: l.createdAt,
              dateKey: toIstDateStr(l.createdAt)
            })),
            ...assignedTasks.map((t) => {
              const isAssigner = matchesActorPerson(t.assignedById, t.assignedByName, empActor);
              return {
                id: `tsk-${t.id}`,
                category: isAssigner ? 'Task Assigned' : 'Task Handled',
                title: isAssigner
                  ? `Assigned "${t.serviceTitle || t.operationTeam || 'Task'}" to ${t.assignedEmployeeName || 'Team Member'}`
                  : `Handled "${t.serviceTitle || t.operationTeam || 'Task'}"`,
                targetName: t.customerName || t.referenceNumber || t.candidateKey || '',
                status: Number(t.isCompleted) === 1 ? 'Completed' : (t.taskStatus || t.assignmentStatus || 'Assigned'),
                detail: t.completionNotes || t.notes || '',
                timestamp: t.completedAt || t.updatedAt || t.assignedAt || t.createdAt,
                dateKey: toIstDateStr(t.completedAt || t.updatedAt || t.assignedAt || t.createdAt)
              };
            }),
            ...myRounds.map((r) => ({
              id: `int-${r.id}`,
              category: 'Interview Evaluation',
              title: `${r.roundName || 'Interview'} — ${r.jobTitle || 'Role'} (${r.companyName || 'Company'})`,
              targetName: candidateNameMap.get(r.candidateId) || r.candidateId || '',
              status: r.finalRecommendation || r.status || 'Scheduled',
              detail: r.interviewerRemarks || (r.averageScore ? `Score: ${r.averageScore}/10` : ''),
              timestamp: r.evaluatedAt || r.updatedAt || r.createdAt,
              dateKey: toIstDateStr(r.evaluatedAt || r.updatedAt || r.createdAt)
            })),
            ...mySubmissions.map((s) => ({
              id: `sub-${s.id}`,
              category: 'Company Submission',
              title: `Submitted to ${s.companyName} — ${s.jobTitle}`,
              targetName: candidateNameMap.get(s.candidateId) || s.candidateId || '',
              status: s.status || 'Submitted',
              detail: s.submissionRemarks || '',
              timestamp: s.updatedAt || s.createdAt,
              dateKey: toIstDateStr(s.updatedAt || s.createdAt)
            })),
            ...myEmployerInterviews.map((ei) => ({
              id: `empint-${ei.id}`,
              category: 'Employer Interview',
              title: `${ei.interviewRound || 'Interview'} with ${ei.companyName} (${ei.jobRole})`,
              targetName: candidateNameMap.get(ei.candidateId) || ei.candidateId || '',
              status: ei.feedback || 'Scheduled',
              detail: ei.feedbackNotes || '',
              timestamp: ei.updatedAt || ei.createdAt,
              dateKey: toIstDateStr(ei.updatedAt || ei.createdAt)
            })),
            ...myOffers.map((o) => ({
              id: `off-${o.id}`,
              category: 'Placement & Offer',
              title: `${o.offeredJobRole} @ ${o.companyName}`,
              targetName: candidateNameMap.get(o.candidateId) || o.candidateId || '',
              status: o.finalPlacementStatus || o.offerStatus || 'Pending',
              detail: o.salary ? `Offered: ${o.salary} ${o.currency || ''}`.trim() : '',
              timestamp: o.joiningConfirmedAt || o.updatedAt || o.createdAt,
              dateKey: toIstDateStr(o.joiningConfirmedAt || o.updatedAt || o.createdAt)
            })),
            ...myReports.map((rep) => ({
              id: `rep-${rep.id}`,
              category: 'Daily Work Report',
              title: `Submitted EOD Report (${rep.reportDate})`,
              targetName: rep.department || emp.department || '',
              status: rep.submissionStatus || 'SUBMITTED',
              detail: rep.workCompleted || rep.tasksCompleted || '',
              timestamp: rep.submittedAt || rep.createdAt,
              dateKey: rep.reportDate || toIstDateStr(rep.submittedAt || rep.createdAt)
            })),
            ...myFollowUps.map((f) => ({
              id: `fup-${f.id}`,
              category: 'Enquiry Follow-Up',
              title: `${f.title || 'Follow-Up'} (${f.purpose || 'General'})`,
              targetName: f.enquiryId || f.organizationId || '',
              status: f.status || 'Pending',
              detail: f.completionNotes || `Due: ${f.dueDateTime || '—'}`,
              timestamp: f.completedAt || f.createdAt,
              dateKey: toIstDateStr(f.completedAt || f.createdAt)
            })),
            ...myVerifications.map((v) => ({
              id: `ver-${v.id}`,
              category: 'Document Verification',
              title: `${v.verificationPackage || 'Verification'} — ${v.caseId || v.id}`,
              targetName: v.candidateName || v.candidateId || '',
              status: v.overallStatus || 'Submitted',
              detail: v.remarks || '',
              timestamp: v.updatedAt || v.createdAt,
              dateKey: toIstDateStr(v.updatedAt || v.createdAt)
            })),
            ...myEnquiryActs.map((ea) => ({
              id: `enq-${ea.id}`,
              category: 'Enquiry Follow-Up',
              title: ea.title || ea.type || 'Enquiry Activity',
              targetName: ea.enquiryId || '',
              status: ea.type || 'Logged',
              detail: ea.notes || '',
              timestamp: ea.createdAt,
              dateKey: toIstDateStr(ea.createdAt)
            })),
            ...myLateApprovals.map((la) => ({
              id: `late-${la.id}`,
              category: 'Late Login Approval',
              title: `${la.status || 'Reviewed'} Late Arrival (+${la.delayMinutes || 0}m) for ${la.employeeName || la.employeeId}`,
              targetName: la.attendanceDate || la.workDate || '',
              status: la.status || 'Reviewed',
              detail: la.rejectionReason || la.explanation || la.shiftName || '',
              timestamp: la.decisionTimestamp || la.reviewedAt || la.updatedAt || la.createdAt,
              dateKey: la.attendanceDate || toIstDateStr(la.decisionTimestamp || la.createdAt)
            })),
            ...myLeaveReviews.map((lv) => ({
              id: `lv-${lv.id}`,
              category: 'Leave Approval',
              title: `${lv.status || 'Reviewed'} ${lv.leaveType} (${lv.days || 1}d) for ${lv.employeeName}`,
              targetName: `${lv.startDate} → ${lv.endDate}`,
              status: lv.status || 'Reviewed',
              detail: lv.reason || '',
              timestamp: lv.reviewedAt || lv.createdAt,
              dateKey: toIstDateStr(lv.reviewedAt || lv.createdAt)
            })),
            ...myShiftAssigns.map((sh) => ({
              id: `sh-${sh.id}`,
              category: 'Shift Assignment',
              title: `Assigned ${sh.shiftName} to ${sh.employeeName}`,
              targetName: `${sh.startDate}${sh.endDate ? ` → ${sh.endDate}` : ''}`,
              status: sh.status || 'Active',
              detail: sh.notes || `Timing: ${sh.scheduledStartTime} – ${sh.scheduledEndTime}`,
              timestamp: sh.assignedAt || sh.createdAt,
              dateKey: toIstDateStr(sh.assignedAt || sh.createdAt)
            })),
            ...myRegReviews.map((reg) => ({
              id: `reg-${reg.id}`,
              category: 'Attendance Approval',
              title: `${reg.status || 'Reviewed'} Attendance Correction for ${reg.employeeName}`,
              targetName: reg.attendanceDate || '',
              status: reg.status || 'Reviewed',
              detail: reg.reviewerComments || reg.reason || '',
              timestamp: reg.reviewedAt || reg.updatedAt || reg.createdAt,
              dateKey: toIstDateStr(reg.reviewedAt || reg.createdAt)
            })),
            ...myAttAudits.map((aa) => ({
              id: `attaud-${aa.id}`,
              category: 'Attendance & Shift',
              title: humanizeAttendanceAction(aa),
              targetName: aa.employeeId || '',
              status: 'Recorded',
              detail: aa.details || '',
              timestamp: aa.createdAt,
              dateKey: toIstDateStr(aa.createdAt)
            })),
            ...myAnnouncements.map((an) => ({
              id: `ann-${an.id}`,
              category: 'Announcement Published',
              title: `Published Notice: ${an.title || 'Company Notice'}`,
              targetName: an.target_audience || 'All Employees',
              status: an.status || 'Published',
              detail: an.description || '',
              timestamp: an.published_at || an.created_at,
              dateKey: toIstDateStr(an.published_at || an.created_at)
            })),
            ...myAuditLogs.map((au) => ({
              id: `aud-${au.id}`,
              category: 'Dashboard Activity',
              title: humanizeAuditAction(au),
              targetName: au.entityId || '',
              status: 'Recorded',
              detail: au.details || '',
              timestamp: au.createdAt,
              dateKey: toIstDateStr(au.createdAt)
            }))
          ].sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

          const buildPeriodSummary = (period) => {
            const pTimeline = timeline.filter((item) => isInPeriod(item.dateKey || item.timestamp, period));
            const pTasks = assignedTasks.filter((t) => isInPeriod(t.completedAt || t.updatedAt || t.assignedAt || t.createdAt, period));
            const pRounds = myRounds.filter((r) => isInPeriod(r.evaluatedAt || r.updatedAt || r.interviewDate || r.createdAt, period));
            const pPipeline = myPipeline.filter((p) => isInPeriod(p.updatedAt || p.createdAt, period));
            const pSubs = mySubmissions.filter((s) => isInPeriod(s.updatedAt || s.createdAt, period));
            const pOffers = myOffers.filter((o) => isInPeriod(o.joiningConfirmedAt || o.updatedAt || o.createdAt, period));
            const pReports = myReports.filter((r) => isInPeriod(r.reportDate || r.submittedAt || r.createdAt, period));
            const pFollowUps = myFollowUps.filter((f) => isInPeriod(f.completedAt || f.createdAt, period));
            const pVerifs = myVerifications.filter((v) => isInPeriod(v.updatedAt || v.createdAt, period));
            const pAtt = myAttendanceRows.filter((a) => isInPeriod(a.workDate || a.checkInAt, period));
            const pLateApps = myLateApprovals.filter((la) => isInPeriod(la.attendanceDate || la.decisionTimestamp || la.createdAt, period));
            const pLeaveApps = myLeaveReviews.filter((lv) => isInPeriod(lv.reviewedAt || lv.createdAt, period));
            const pShiftAss = myShiftAssigns.filter((sh) => isInPeriod(sh.assignedAt || sh.createdAt, period));
            const pRegApps = myRegReviews.filter((reg) => isInPeriod(reg.reviewedAt || reg.createdAt, period));
            const pAnns = myAnnouncements.filter((an) => isInPeriod(an.published_at || an.created_at, period));
            const pRecLogs = myRecruitLogs.filter((rl) => isInPeriod(rl.createdAt, period));

            const hoursWorkedMinutes = pAtt.reduce((sum, a) => sum + computeAttNetMinutes(a), 0);
            const lateDays = pAtt.filter((a) => Number(a.lateMinutes || 0) > 0 || normalizeMatchStr(a.status) === 'late').length;

            const categoryCounts = {};
            for (const item of pTimeline) {
              categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
            }

            const tasksAssignedCount = pTasks.filter((t) => matchesActorPerson(t.assignedById, t.assignedByName, empActor)).length;
            const tasksExecutedCount = pTasks.filter((t) => !matchesActorPerson(t.assignedById, t.assignedByName, empActor)).length;
            const approvalsCount = pLateApps.length + pLeaveApps.length + pShiftAss.length + pRegApps.length;

            return {
              totalActions: pTimeline.length,
              tasksTotal: pTasks.length,
              tasksCompleted: pTasks.filter((t) => Number(t.isCompleted) === 1 || normalizeMatchStr(t.taskStatus) === 'completed').length,
              tasksAssignedCount,
              tasksExecutedCount,
              interviewsCount: pRounds.length,
              evaluatedInterviews: pRounds.filter((r) => Boolean(r.evaluatedAt || r.finalRecommendation)).length,
              pipelineManagedCount: pPipeline.length,
              recruitmentActionsCount: pRecLogs.length,
              submissionsCount: pSubs.length,
              offersCount: pOffers.length,
              placedCount:
                pPipeline.filter((p) => ['successfully placed', 'placement completed', 'joined'].includes(normalizeMatchStr(p.finalPlacementStatus || p.pipelineStage))).length +
                pOffers.filter((o) => ['joined', 'placement completed', 'offer accepted'].includes(normalizeMatchStr(o.finalPlacementStatus || o.offerStatus))).length,
              followUpsCount: pFollowUps.length,
              verificationsCount: pVerifs.length,
              approvalsCount,
              lateApprovalsCount: pLateApps.length,
              leaveApprovalsCount: pLeaveApps.length,
              shiftAssignmentsCount: pShiftAss.length,
              announcementsCount: pAnns.length,
              dailyReportsCount: pReports.length,
              attendanceDays: pAtt.length,
              lateDays,
              hoursWorkedMinutes,
              hoursWorkedFormatted: formatMinsHuman(hoursWorkedMinutes),
              categoryCounts
            };
          };

          const periodSummaries = {
            day: buildPeriodSummary('day'),
            week: buildPeriodSummary('week'),
            month: buildPeriodSummary('month'),
            overall: buildPeriodSummary('overall')
          };

          const activeWorkCount =
            assignedTasks.filter((t) => Number(t.isCompleted) !== 1).length +
            myRounds.filter((r) => !r.evaluatedAt && !r.finalRecommendation).length +
            myPipeline.filter((p) => !['successfully placed', 'placement completed', 'joined', 'rejected'].includes(normalizeMatchStr(p.finalPlacementStatus || p.pipelineStage))).length;

          const attToday = myAttendanceRows.find((a) => a.workDate === todayStr) || null;

          return {
            id: emp.id,
            employeeId: empKey,
            name: emp.name,
            email: emp.email,
            phone: emp.phone || '—',
            role: emp.role,
            department: emp.department || 'Operations',
            status: emp.status || 'Active',
            todayAttendanceStatus: attToday ? (attToday.status || 'Present') : 'Not Checked In',
            todayCheckIn: attToday?.checkInAt || null,
            todayHoursWorked: attToday ? formatMinsHuman(computeAttNetMinutes(attToday)) : '0h 00m',
            metrics: {
              activeWorkCount,
              ...periodSummaries.overall
            },
            periodSummaries,
            tasks: assignedTasks.slice(0, 60).map((t) => ({
              id: t.id,
              title: t.serviceTitle || t.operationTeam || 'Assigned Task',
              customerName: t.customerName || t.referenceNumber || '',
              roleType: matchesActorPerson(t.assignedById, t.assignedByName, empActor) ? 'Assigned By' : 'Executed By',
              status: Number(t.isCompleted) === 1 ? 'Completed' : (t.taskStatus || t.assignmentStatus || 'Assigned'),
              priority: t.priority || 'Normal',
              notes: t.completionNotes || t.notes || '',
              date: t.completedAt || t.updatedAt || t.assignedAt || t.createdAt,
              dateKey: toIstDateStr(t.completedAt || t.updatedAt || t.assignedAt || t.createdAt)
            })),
            interviews: myRounds.slice(0, 60).map((r) => ({
              id: r.id,
              candidateId: r.candidateId,
              candidateName: candidateNameMap.get(r.candidateId) || r.candidateId,
              jobTitle: r.jobTitle || '',
              companyName: r.companyName || '',
              roundName: r.roundName || `Round ${r.roundNumber || 1}`,
              status: r.status || 'Scheduled',
              recommendation: r.finalRecommendation || '',
              averageScore: r.averageScore || null,
              remarks: r.interviewerRemarks || '',
              date: r.evaluatedAt || r.updatedAt || r.interviewDate || r.createdAt,
              dateKey: toIstDateStr(r.evaluatedAt || r.updatedAt || r.interviewDate || r.createdAt)
            })),
            placements: myPipeline.slice(0, 60).map((p) => ({
              candidateId: p.candidateId,
              candidateName: candidateNameMap.get(p.candidateId) || p.candidateId,
              jobTitle: p.jobTitle || '',
              companyName: p.companyName || '',
              pipelineStage: p.pipelineStage || '',
              finalPlacementStatus: p.finalPlacementStatus || '',
              updatedAt: p.updatedAt || p.createdAt,
              dateKey: toIstDateStr(p.updatedAt || p.createdAt)
            })),
            followUpsAndVerifications: [
              ...myVerifications.map((v) => ({
                id: `ver-${v.id}`,
                kind: 'Verification',
                title: v.verificationPackage || 'Candidate Verification',
                target: `${v.candidateName || v.candidateId || ''} (${v.caseId || v.id})`,
                status: v.overallStatus || 'Submitted',
                notes: v.remarks || '',
                date: v.updatedAt || v.createdAt,
                dateKey: toIstDateStr(v.updatedAt || v.createdAt)
              })),
              ...myFollowUps.map((f) => ({
                id: `fup-${f.id}`,
                kind: 'Follow-Up',
                title: `${f.title || 'Follow-Up'} • ${f.purpose || 'Check-in'}`,
                target: f.enquiryId || f.organizationId || 'Enquiry',
                status: f.status || 'Pending',
                notes: f.completionNotes || '',
                date: f.completedAt || f.createdAt,
                dateKey: toIstDateStr(f.completedAt || f.createdAt)
              }))
            ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
            attendanceLogs: myAttendanceRows.slice(0, 60).map((a) => ({
              id: a.id,
              workDate: a.workDate,
              dateKey: a.workDate,
              shiftName: a.shiftName || 'General Shift',
              checkInAt: a.checkInAt,
              checkOutAt: a.checkOutAt,
              status: a.status || 'Present',
              lateMinutes: Number(a.lateMinutes || 0),
              netMinutes: computeAttNetMinutes(a),
              hoursFormatted: formatMinsHuman(computeAttNetMinutes(a)),
              notes: a.notes || ''
            })),
            dailyReports: myReports.slice(0, 30).map((rep) => ({
              id: rep.id,
              reportDate: rep.reportDate,
              dateKey: rep.reportDate || toIstDateStr(rep.submittedAt || rep.createdAt),
              workCompleted: rep.workCompleted,
              tasksCompleted: rep.tasksCompleted,
              workInProgress: rep.workInProgress,
              issuesBlockers: rep.issuesBlockers,
              plannedNextSteps: rep.plannedNextSteps,
              workingHoursAtReport: formatMinsHuman(rep.workingMinutesAtReport || 0),
              submittedAt: rep.submittedAt
            })),
            activityTimeline: timeline.slice(0, 150)
          };
        });

      const roles = [...new Set(teamMembers.map((m) => m.role).filter(Boolean))];
      res.json({
        success: true,
        dateWindows: { todayStr, weekStartStr, monthStartStr },
        roles,
        employees: teamMembers
      });
    } catch (err) {
      console.error('Failed to load CRM team work directory:', err);
      res.status(500).json({ success: false, message: 'Failed to load team directory & activity.' });
    }
  });
};
