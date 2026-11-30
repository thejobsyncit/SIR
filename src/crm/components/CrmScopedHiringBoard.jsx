import React, { useState, useEffect, useCallback, useMemo } from 'react';
import ScrollReveal from '../../components/ScrollReveal';
import { useCrm } from '../context/CrmContext';
import {
  Home, Globe, MapPin, Building2, Briefcase, Users, Plus, Search,
  RefreshCw, X, Eye, CheckCircle2, ShieldCheck, Calendar
} from 'lucide-react';

const INTERNATIONAL_COUNTRIES = [
  'UAE',
  'Saudi Arabia',
  'Qatar',
  'Oman',
  'Kuwait',
  'Bahrain',
  'Singapore',
  'United Kingdom',
  'Germany',
  'Canada',
  'Australia',
  'USA'
];

const SECTORS = [
  'Engineering',
  'Construction',
  'Healthcare',
  'IT & Software',
  'Hospitality',
  'Oil & Gas',
  'Logistics',
  'Aviation',
  'Finance & Banking',
  'General'
];

/**
 * Unified live database board for Domestic Hiring (India) vs International Hiring (Global/GCC/Europe).
 */
export const CrmScopedHiringBoard = ({ scope = 'Domestic' }) => {
  const { crmToken, currentRole } = useCrm();
  const isDomestic = scope === 'Domestic';

  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [banner, setBanner] = useState(null);

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [saving, setSaving] = useState(false);

  const defaultForm = useMemo(() => ({
    title: '',
    company: '',
    country: isDomestic ? 'India' : 'UAE',
    location: isDomestic ? 'Chennai, Tamil Nadu' : 'Dubai, UAE',
    category: 'Engineering',
    jobType: 'Full-time',
    salary: isDomestic ? '8 - 14 LPA (INR)' : 'AED 18,000 - 25,000 / month',
    experience: '3 - 5 Years',
    vacancies: '2',
    skills: '',
    visaSponsorship: isDomestic ? 'Domestic Hiring (No Visa Required)' : 'Visa sponsorship provided',
    contractDuration: isDomestic ? 'Indefinite' : '2 Years',
    description: ''
  }), [isDomestic]);

  const [jobForm, setJobForm] = useState(defaultForm);

  useEffect(() => {
    setJobForm(defaultForm);
  }, [defaultForm]);

  const loadData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const scopeParam = isDomestic ? 'domestic' : 'international';
      const leadReqs = isDomestic
        ? [fetch('/api/leads?service=dom-rec', { cache: 'no-store' })]
        : [
            fetch('/api/leads?service=intl-rec', { cache: 'no-store' }),
            fetch('/api/leads?service=overseas-place', { cache: 'no-store' })
          ];

      const [jobsRes, appsRes, ...leadResList] = await Promise.all([
        fetch(`/api/jobs?scope=${scopeParam}`, { cache: 'no-store' }),
        fetch('/api/applications', { cache: 'no-store' }).catch(() => null),
        ...leadReqs
      ]);

      const jobsJson = await jobsRes.json().catch(() => ({}));
      if (jobsRes.ok && jobsJson.success && Array.isArray(jobsJson.data)) {
        setJobs(jobsJson.data);
      }

      if (appsRes && appsRes.ok) {
        const appsJson = await appsRes.json().catch(() => ({}));
        setApplications(Array.isArray(appsJson.data) ? appsJson.data : (Array.isArray(appsJson) ? appsJson : []));
      }

      const leadRows = [];
      for (const lr of leadResList) {
        if (lr && lr.ok) {
          const lj = await lr.json().catch(() => ({}));
          if (Array.isArray(lj.leads)) leadRows.push(...lj.leads);
        }
      }
      setLeads(leadRows);
    } catch (err) {
      console.error(`Error loading ${scope} hiring data:`, err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isDomestic, scope]);

  useEffect(() => {
    loadData();
    const onJobsUpdate = () => loadData(true);
    window.addEventListener('sir-jobs-updated', onJobsUpdate);
    return () => window.removeEventListener('sir-jobs-updated', onJobsUpdate);
  }, [loadData]);

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (!jobForm.title.trim() || !jobForm.company.trim()) return;
    try {
      setSaving(true);
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-crm-role': currentRole || 'Super Admin',
          ...(crmToken ? { Authorization: `Bearer ${crmToken}` } : {})
        },
        body: JSON.stringify({
          ...jobForm,
          country: isDomestic ? 'India' : jobForm.country,
          hiringScope: scope,
          type: scope,
          visaSponsorship: isDomestic ? 'Domestic Hiring (No Visa Required)' : jobForm.visaSponsorship
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || `Failed to publish ${scope} job.` });
        return;
      }
      setPostModalOpen(false);
      setJobForm(defaultForm);
      setBanner({ type: 'success', text: `✓ ${scope} job "${jobForm.title}" posted & synced cleanly to ${scope} Hiring and public Jobs Portal!` });
      window.dispatchEvent(new Event('sir-jobs-updated'));
      await loadData(true);
    } catch {
      setBanner({ type: 'error', text: `Network error posting ${scope} job.` });
    } finally {
      setSaving(false);
    }
  };

  const appsByJobId = useMemo(() => {
    const map = new Map();
    for (const a of applications) {
      const key = a.jobId || '';
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(a);
    }
    return map;
  }, [applications]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((j) => {
      const matchesCountry = countryFilter === 'all' || String(j.country || '').toLowerCase() === countryFilter.toLowerCase();
      const matchesSearch =
        !q ||
        (j.title || '').toLowerCase().includes(q) ||
        (j.company || '').toLowerCase().includes(q) ||
        (j.location || '').toLowerCase().includes(q) ||
        (j.country || '').toLowerCase().includes(q) ||
        (j.category || '').toLowerCase().includes(q);
      return matchesCountry && matchesSearch;
    });
  }, [jobs, searchQuery, countryFilter]);

  const totalOpenings = useMemo(
    () => jobs.reduce((sum, j) => sum + (parseInt(j.vacancies, 10) || 1), 0),
    [jobs]
  );

  const totalScopedApps = useMemo(
    () => jobs.reduce((sum, j) => sum + (appsByJobId.get(j.id)?.length || 0), 0),
    [jobs, appsByJobId]
  );

  const countriesPresent = useMemo(() => {
    return Array.from(new Set(jobs.map((j) => j.country).filter(Boolean))).sort();
  }, [jobs]);

  const HeaderIcon = isDomestic ? Home : Globe;

  return (
    <ScrollReveal>
      <div className="space-y-6 text-xs font-sans">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-navy-950 p-6 rounded-3xl border border-slate-200 dark:border-navy-800 shadow-sm">
          <div>
            <span className="bg-gold-500/20 text-gold-700 dark:text-gold-400 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1.5 border border-gold-500/30">
              <HeaderIcon className="w-3.5 h-3.5" />
              {isDomestic ? 'India Domestic Talent Operations' : 'Cross-Border Overseas Deployment'}
            </span>
            <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
              {isDomestic ? 'Domestic Hiring — Live Domestic Jobs & Mandates' : 'International Hiring — Live Overseas Jobs & Mandates'}
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              {isDomestic
                ? 'Displays only Domestic (India) job postings, vacancies, applicants, and domestic hiring enquiries.'
                : 'Displays only International job postings (GCC, Singapore, Europe, UK, North America), visa sponsorships, applicants, and overseas enquiries.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadData()}
              className="px-3.5 py-2.5 bg-slate-100 dark:bg-navy-900 text-slate-700 dark:text-slate-200 font-bold rounded-xl border border-slate-300 dark:border-navy-700 hover:bg-slate-200 transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-gold-500' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setPostModalOpen(true)}
              className="px-4 py-2.5 bg-gold-500 text-navy-950 font-extrabold rounded-xl shadow-gold-glow hover:opacity-95 transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isDomestic ? 'Post Domestic Job' : 'Post International Job'}</span>
            </button>
          </div>
        </div>

        {banner && (
          <div className={`p-3.5 rounded-2xl border font-bold flex items-center justify-between ${
            banner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}>
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: isDomestic ? 'Live Domestic Jobs' : 'Live International Jobs', value: jobs.length, icon: Briefcase, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'Total Open Vacancies', value: totalOpenings, icon: Building2, color: 'text-gold-700 dark:text-gold-400' },
            { label: 'Job Applicants', value: totalScopedApps, icon: Users, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: isDomestic ? 'Domestic Enquiries' : 'Overseas Enquiries', value: leads.length, icon: CheckCircle2, color: 'text-purple-600 dark:text-purple-400' }
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 p-4 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400">{k.label}</span>
                  <Icon className={`w-4 h-4 ${k.color}`} />
                </div>
                <p className={`font-serif text-2xl font-bold ${k.color}`}>{k.value}</p>
              </div>
            );
          })}
        </div>

        {/* Live Jobs Table */}
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${scope.toLowerCase()} job title, company, city, country...`}
                className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold focus:outline-none focus:border-gold-500"
              />
            </div>

            {!isDomestic && countriesPresent.length > 0 && (
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl px-3 py-2 font-semibold"
              >
                <option value="all">All Overseas Countries</option>
                {countriesPresent.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500 font-bold">Loading {scope} jobs from database...</div>
          ) : filteredJobs.length === 0 ? (
            <div className="py-12 text-center bg-slate-50 dark:bg-navy-950 rounded-2xl border border-dashed border-slate-300 dark:border-navy-800 space-y-2">
              <p className="font-serif text-base font-bold text-slate-700 dark:text-slate-200">
                No {scope} Jobs Posted Yet
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Click &ldquo;{isDomestic ? 'Post Domestic Job' : 'Post International Job'}&rdquo; above (or post a {scope} job from Employer Portal / Vacancy Management) to see it listed here immediately.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-navy-800">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-gold-400 uppercase text-[10px] font-extrabold border-b border-slate-200 dark:border-navy-800">
                    <th className="p-3.5 whitespace-nowrap">Job Title</th>
                    <th className="p-3.5 whitespace-nowrap">Company</th>
                    <th className="p-3.5 whitespace-nowrap">{isDomestic ? 'City / State (India)' : 'Country & Location'}</th>
                    <th className="p-3.5 whitespace-nowrap">Sector</th>
                    <th className="p-3.5 whitespace-nowrap">Offered Salary</th>
                    <th className="p-3.5 whitespace-nowrap">Openings</th>
                    <th className="p-3.5 whitespace-nowrap">{isDomestic ? 'Contract Type' : 'Visa Support'}</th>
                    <th className="p-3.5 whitespace-nowrap">Applicants</th>
                    <th className="p-3.5 whitespace-nowrap">Status</th>
                    <th className="p-3.5 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-navy-800">
                  {filteredJobs.map((job) => {
                    const jobApps = appsByJobId.get(job.id) || [];
                    return (
                      <tr key={job.id} className="hover:bg-slate-50 dark:hover:bg-navy-950/60 transition">
                        <td className="p-3.5">
                          <p className="font-bold text-slate-900 dark:text-white">{job.title}</p>
                          <p className="text-[10px] font-mono text-gold-700 dark:text-gold-400">{job.id} • {job.postedDate}</p>
                        </td>
                        <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">{job.company}</td>
                        <td className="p-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                            <MapPin className="w-3.5 h-3.5 text-gold-500" />
                            {job.country}{job.location ? ` • ${job.location}` : ''}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-600 dark:text-slate-300">{job.category || 'General'}</td>
                        <td className="p-3.5 font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{job.salary || 'Negotiable'}</td>
                        <td className="p-3.5 font-bold">{job.vacancies || 1}</td>
                        <td className="p-3.5 text-[11px] text-slate-600 dark:text-slate-300">
                          {isDomestic ? (job.contractType || job.jobType || 'Full-time') : (job.visaSponsorship || 'Visa Provided')}
                        </td>
                        <td className="p-3.5 font-bold text-indigo-600 dark:text-indigo-400">{jobApps.length}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30">
                            {job.status || 'Active'}
                          </span>
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedJob(job)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> View &amp; Applicants ({jobApps.length})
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

        {/* Scoped Hiring Enquiries / Leads */}
        {leads.length > 0 && (
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-5 shadow-sm space-y-3">
            <h3 className="font-serif text-base font-bold text-slate-900 dark:text-white">
              {isDomestic ? 'Domestic Hiring Enquiries & Client Mandates' : 'International & Overseas Hiring Enquiries'} ({leads.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {leads.map((l) => (
                <div key={l.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-1">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{l.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold-500/20 text-gold-800 dark:text-gold-300">{l.status || 'New'}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 font-semibold">{l.jobTitle || l.serviceTitle}</p>
                  <p className="text-[11px] text-slate-500">{l.workLocation || l.countryInterest} • {l.phone || l.email}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* POST SCOPED JOB MODAL */}
      {postModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-gold-500/40 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-gold-500/20 text-gold-700 dark:text-gold-400 font-extrabold text-[10px] uppercase">
                  {scope} Hiring Job Posting
                </span>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {isDomestic ? 'Post New Domestic Job (India)' : 'Post New International Job'}
                </h3>
              </div>
              <button type="button" onClick={() => setPostModalOpen(false)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleCreateJob} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Job Title *</label>
                <input required value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} placeholder={isDomestic ? 'e.g. Senior React Developer' : 'e.g. Senior Civil Engineer'} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Company Name *</label>
                <input required value={jobForm.company} onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })} placeholder={isDomestic ? 'e.g. L&T Construction India' : 'e.g. Al Habtoor Contracting LLC'} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Country</label>
                {isDomestic ? (
                  <input readOnly value="India (Domestic)" className="w-full bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 rounded-xl p-2.5 font-bold text-slate-600" />
                ) : (
                  <select value={jobForm.country} onChange={(e) => setJobForm({ ...jobForm, country: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                    {INTERNATIONAL_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                )}
              </div>
              <div>
                <label className="block font-bold mb-1">{isDomestic ? 'City & State *' : 'City / Location *'}</label>
                <input required value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })} placeholder={isDomestic ? 'e.g. Chennai, Tamil Nadu' : 'e.g. Dubai, Business Bay'} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Industry Sector</label>
                <select value={jobForm.category} onChange={(e) => setJobForm({ ...jobForm, category: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold">
                  {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Offered Salary</label>
                <input value={jobForm.salary} onChange={(e) => setJobForm({ ...jobForm, salary: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Experience Required</label>
                <input value={jobForm.experience} onChange={(e) => setJobForm({ ...jobForm, experience: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-bold mb-1">Openings / Vacancies</label>
                <input type="number" min="1" value={jobForm.vacancies} onChange={(e) => setJobForm({ ...jobForm, vacancies: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Key Skills (Comma separated)</label>
                <input value={jobForm.skills} onChange={(e) => setJobForm({ ...jobForm, skills: e.target.value })} placeholder="e.g. AutoCAD, HVAC, Project Execution" className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Role Description</label>
                <textarea rows={3} value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl p-2.5" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPostModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-gold-500 text-navy-950 font-extrabold cursor-pointer">
                  {saving ? 'Publishing...' : `Publish ${scope} Job`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* JOB DETAILS & APPLICANTS MODAL */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-gold-500/40 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-navy-800 pb-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-gold-500/20 text-gold-700 dark:text-gold-400 font-bold text-[10px] uppercase">
                  {selectedJob.hiringScope || scope} • {selectedJob.country}
                </span>
                <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white mt-1">{selectedJob.title}</h3>
                <p className="text-slate-500">{selectedJob.company} • {selectedJob.location}</p>
              </div>
              <button type="button" onClick={() => setSelectedJob(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800"><span className="text-slate-500">Salary</span><strong className="block">{selectedJob.salary}</strong></div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800"><span className="text-slate-500">Experience</span><strong className="block">{selectedJob.experience}</strong></div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800"><span className="text-slate-500">Vacancies</span><strong className="block">{selectedJob.vacancies}</strong></div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800"><span className="text-slate-500">Visa / Contract</span><strong className="block">{selectedJob.visaSponsorship}</strong></div>
            </div>

            {selectedJob.description && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                <strong className="block mb-1">Description</strong>
                <p className="text-slate-700 dark:text-slate-300">{selectedJob.description}</p>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="font-bold text-sm">Applicants for this {scope} Role ({(appsByJobId.get(selectedJob.id) || []).length})</h4>
              {(appsByJobId.get(selectedJob.id) || []).length === 0 ? (
                <p className="text-slate-500 py-4 text-center bg-slate-50 dark:bg-navy-950 rounded-xl border border-dashed border-slate-300 dark:border-navy-800">
                  No applications received for this posting yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {(appsByJobId.get(selectedJob.id) || []).map((app) => (
                    <div key={app.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex justify-between items-center gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{app.applicantName || app.candidateName || 'Candidate'}</p>
                        <p className="text-[11px] text-slate-500">{app.applicantEmail || app.candidateEmail} • {app.applicantPhone || app.phone || ''}</p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                        {app.status || 'Applied'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ScrollReveal>
  );
};
