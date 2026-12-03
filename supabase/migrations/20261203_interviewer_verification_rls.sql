-- Phase 2: Idempotent RLS & Indexes for Interviewer Verification Dossier
-- Allows assigned interviewers (via (select auth.uid())) read-only access to their assigned candidates' verification records.

CREATE INDEX IF NOT EXISTS idx_rpr_candidate_interviewer ON recruitment_pipeline_records (candidateid, assignedinterviewerid);
CREATE INDEX IF NOT EXISTS idx_vvc_candidate_email ON visa_verification_cases (candidateid, candidateemail, candidatekey);
CREATE INDEX IF NOT EXISTS idx_vcd_case_cand ON visa_case_documents (caseid, candidatekey, enquiryid);
CREATE INDEX IF NOT EXISTS idx_vcb_cand ON visa_case_bgv_records (candidatekey, enquiryid);
CREATE INDEX IF NOT EXISTS idx_vca_case_cand ON visa_case_activities (caseid, candidatekey, enquiryid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'visa_verification_cases') THEN
    DROP POLICY IF EXISTS interviewer_read_assigned_visa_cases ON public.visa_verification_cases;
    CREATE POLICY interviewer_read_assigned_visa_cases ON public.visa_verification_cases
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.recruitment_pipeline_records rpr
          JOIN public.employees emp ON (emp.employeeid = rpr.assignedinterviewerid OR emp.id = rpr.assignedinterviewerid)
          WHERE (rpr.candidateid = visa_verification_cases.candidateid OR rpr.candidateid = visa_verification_cases.candidatekey)
            AND (emp.id = (select auth.uid())::text OR LOWER(emp.email) = LOWER((select auth.jwt() ->> 'email')))
        )
      );
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'visa_case_documents') THEN
    DROP POLICY IF EXISTS interviewer_read_assigned_visa_docs ON public.visa_case_documents;
    CREATE POLICY interviewer_read_assigned_visa_docs ON public.visa_case_documents
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.recruitment_pipeline_records rpr
          JOIN public.employees emp ON (emp.employeeid = rpr.assignedinterviewerid OR emp.id = rpr.assignedinterviewerid)
          WHERE (rpr.candidateid = visa_case_documents.enquiryid OR rpr.candidateid = visa_case_documents.candidatekey)
            AND (emp.id = (select auth.uid())::text OR LOWER(emp.email) = LOWER((select auth.jwt() ->> 'email')))
        )
      );
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'visa_case_bgv_records') THEN
    DROP POLICY IF EXISTS interviewer_read_assigned_bgv_records ON public.visa_case_bgv_records;
    CREATE POLICY interviewer_read_assigned_bgv_records ON public.visa_case_bgv_records
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.recruitment_pipeline_records rpr
          JOIN public.employees emp ON (emp.employeeid = rpr.assignedinterviewerid OR emp.id = rpr.assignedinterviewerid)
          WHERE (rpr.candidateid = visa_case_bgv_records.enquiryid OR rpr.candidateid = visa_case_bgv_records.candidatekey)
            AND (emp.id = (select auth.uid())::text OR LOWER(emp.email) = LOWER((select auth.jwt() ->> 'email')))
        )
      );
  END IF;
END $$;
