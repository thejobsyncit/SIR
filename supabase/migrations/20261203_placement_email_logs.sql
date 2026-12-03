-- Email log table for Placement Coordinator -> Send to Company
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

CREATE INDEX IF NOT EXISTS idx_placement_email_logs_cand ON placement_email_logs (candidateId, createdAt DESC);
