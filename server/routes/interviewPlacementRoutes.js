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
  `);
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

/**
 * Resolve authenticated CRM actor from Bearer token (preferred) or verified employee lookup.
 */
const resolveWorkflowActor = async (req, db) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = token ? verifyCrmSessionToken(token) : null;
  const allEmps = await db.all('SELECT * FROM employees').catch(() => []);

  if (decoded && (decoded.employeeId || decoded.id || decoded.email)) {
    const matched = (allEmps || []).find(
      (e) =>
        (decoded.employeeId && e.employeeId === decoded.employeeId) ||
        (decoded.id && e.id === decoded.id) ||
        (decoded.email && normalizeMatchStr(e.email) === normalizeMatchStr(decoded.email))
    );
    if (matched) {
      return {
        id: matched.id,
        employeeId: matched.employeeId || matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
        verified: true
      };
    }
    return {
      id: decoded.id || '',
      employeeId: decoded.employeeId || decoded.id || '',
      name: decoded.name || decoded.email || 'CRM User',
      email: decoded.email || '',
      role: decoded.role || '',
      verified: true
    };
  }

  const headerRole = String(req.headers['x-crm-role'] || req.query?.role || '').trim();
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
    if (matched && (!headerRole || matched.role === headerRole)) {
      return {
        id: matched.id,
        employeeId: matched.employeeId || matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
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
    visaBgvs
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
    db.all('SELECT * FROM placement_offers ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT * FROM recruitment_activity_logs ORDER BY createdAt DESC').catch(() => []),
    db.all('SELECT * FROM visa_verification_cases ORDER BY updatedAt DESC, createdAt DESC').catch(() => []),
    db.all('SELECT id, caseId, candidateKey, enquiryId, docName, docType, verificationStatus, remarks FROM visa_case_documents ORDER BY submittedAt DESC').catch(() => []),
    db.all('SELECT * FROM visa_case_bgv_records ORDER BY updatedAt DESC, createdAt DESC').catch(() => [])
  ]);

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
  for (const a of applications) {
    const key = a.candidateId || a.userId;
    if (!key) continue;
    if (!appsByCand.has(key)) appsByCand.set(key, []);
    appsByCand.get(key).push(a);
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
    const candApps = appsByCand.get(candidateId) || appsByCand.get(p.id) || appsByCand.get(p.userId) || [];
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
    const hasResumeFile = Boolean(p.resumeUrl || c.resumeUrl);
    const matchScore = Math.min(
      100,
      Math.round(skillMatchPct * 0.75 + (hasResumeFile ? 15 : 0) + (verificationGate.docCleared ? 10 : 0))
    );

    enriched.push({
      candidateId,
      name: c.name || p.name || 'Candidate',
      email: c.email || p.email || '',
      phone: c.phone || p.phone || '',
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
      resumeName: p.resumeName || c.resumeName || '',
      resumeUrl: p.resumeUrl || c.resumeUrl || '',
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
        visaAndVerificationReady: Boolean(verificationGate.clearedForPlacement)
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
      docVerificationStatus: verificationGate.docStatus || verif.overallStatus || pr.docVerificationStatus || 'Pending',
      verificationGate,
      verifiedDocuments: candDocs,
      // Pipeline & Interview / Placement State
      pipelineStage: pr.pipelineStage || 'HR Operations Approved',
      assignedInterviewerId: pr.assignedInterviewerId || '',
      assignedInterviewerName: pr.assignedInterviewerName || '',
      interviewStatus: pr.interviewStatus || 'Pending',
      latestInterviewResult: pr.latestInterviewResult || '',
      latestInterviewScore: pr.latestInterviewScore || null,
      assignedCoordinatorId: pr.assignedCoordinatorId || '',
      assignedCoordinatorName: pr.assignedCoordinatorName || '',
      placementDecision: pr.placementDecision || '',
      placementRemarks: pr.placementRemarks || '',
      placementDecidedBy: pr.placementDecidedBy || '',
      placementDecidedAt: pr.placementDecidedAt || '',
      finalPlacementStatus: pr.finalPlacementStatus || 'Placement In Progress',
      rejectionReason: pr.rejectionReason || '',
      interviewRounds: roundsByCand.get(candidateId) || [],
      employerSubmissions: subsByCand.get(candidateId) || [],
      employerInterviews: empIntByCand.get(candidateId) || [],
      placementOffers: offersByCand.get(candidateId) || [],
      communicationLogs: commByCand.get(candidateId) || [],
      activityLogs: logsByCand.get(candidateId) || [],
      updatedAt: pr.updatedAt || pr.createdAt
    });
  }

  return enriched;
};

export const registerInterviewPlacementRoutes = (app, { getDb }) => {
  const requireAllowedRoles = (allowedRoles, forbiddenMessage = 'Forbidden: Your role does not have permission for this action.') => {
    return async (req, res, next) => {
      try {
        const db = await getDb();
        await ensureTables(db);
        const actor = await resolveWorkflowActor(req, db);
        req.db = db;
        req.workflowActor = actor;
        if (!actor.role) {
          return res.status(401).json({ success: false, message: 'CRM role authentication is required.' });
        }
        if (!allowedRoles.includes(actor.role)) {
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

      res.json({ success: true, candidates: filtered, allCount: candidates.length });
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
        const actionLabel = sendReminder
          ? `Communication: Interview Reminder Sent (${channel})`
          : `Communication: ${communicationType} (${channel})`;

        if (nextStepStatus) {
          await db.run(
            `UPDATE recruitment_pipeline_records SET interviewStatus = ?, updatedAt = ? WHERE candidateId = ?`,
            [nextStepStatus, now, candidateId]
          );
        }

        await addActivityAndNotify(db, {
          candidateId,
          candidateName: candidateName || candidateId,
          employeeName: actor.employeeName,
          employeeRole: actor.employeeRole,
          action: actionLabel,
          previousStatus: existing.interviewStatus || existing.pipelineStage,
          newStatus: nextStepStatus || existing.pipelineStage,
          remarks: String(notes).trim() || 'Sent interview reminder notification with schedule details.',
          notifyTitle: sendReminder ? 'Interview Reminder Sent' : undefined,
          notifyMessage: sendReminder ? `Reminder sent for ${candidateName || candidateId} by ${actor.employeeName}.` : undefined,
          targetRole: 'Interviewer'
        });

        res.status(201).json({ success: true, action: actionLabel });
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

  // 11. Activity History & Notifications
  app.get('/api/interview-placement/activity', async (req, res) => {
    try {
      const db = await getDb();
      await ensureTables(db);
      const { candidateId } = req.query || {};
      const logs = candidateId
        ? await db.all('SELECT * FROM recruitment_activity_logs WHERE candidateId = ? ORDER BY createdAt DESC LIMIT 100', [candidateId])
        : await db.all('SELECT * FROM recruitment_activity_logs ORDER BY createdAt DESC LIMIT 100');
      const notifications = await db.all('SELECT * FROM recruitment_notifications ORDER BY createdAt DESC LIMIT 50');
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
