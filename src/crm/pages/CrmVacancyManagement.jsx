import React, { useState, useEffect, useCallback } from 'react';
import { useCrm } from '../context/CrmContext';
import {
  Briefcase, Plus, Search, MapPin, CheckCircle2, PauseCircle, XCircle,
  Clock, Edit3, RefreshCw, AlertCircle, Trash2
} from 'lucide-react';
import ScrollReveal from '../../components/ScrollReveal';

const EMPTY_VACANCY_FORM = {
  title: '',
  company: '',
  location: 'Dubai, UAE',
  department: 'Engineering & Construction',
  type: 'International',
  openings: 1,
  experience: '3-5 Years',
  salary: '',
  closingDate: '',
  skills: '',
  description: ''
};

const mapJobToVacancy = (j) => {
  const country = j.country || (j.hiringScope === 'Domestic' || /india/i.test(j.location || '') ? 'India' : 'UAE');
  const isDomestic = j.hiringScope === 'Domestic' || /india/i.test(country) || /india/i.test(j.location || '');
  const skillsArr = Array.isArray(j.skills)
    ? j.skills
    : (typeof j.skills === 'string' && j.skills.trim()
      ? (() => { try { const p = JSON.parse(j.skills); return Array.isArray(p) ? p : []; } catch (_) { return j.skills.split(',').map(s => s.trim()).filter(Boolean); } })()
      : []);

  return {
    id: j.id,
    title: j.title || 'Untitled Role',
    company: j.company || 'Revival Partner',
    location: j.location || country || 'Dubai, UAE',
    country,
    department: j.category || 'General',
    type: isDomestic ? 'Domestic' : 'International',
    openings: Number(j.vacancies) || 1,
    experience: j.experience || '2-5 Years',
    salary: j.salary || 'Negotiable',
    closingDate: j.closingDate || j.closingdate || 'Open Until Filled',
    skills: skillsArr,
    status: j.status || 'Active',
    applicantsCount: Number(j.applicantsCount) || 0,
    description: j.description || ''
  };
};

export const CrmVacancyManagement = () => {
  const { setActiveModule, crmToken, currentRole, user } = useCrm();

  const [vacancies, setVacancies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notification, setNotification] = useState('');
  const [formError, setFormError] = useState('');

  const [formState, setFormState] = useState(EMPTY_VACANCY_FORM);

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 4000);
  };

  const authHeaders = useCallback(() => ({
    'Content-Type': 'application/json',
    ...(crmToken ? { Authorization: `Bearer ${crmToken}` } : {}),
    'x-crm-role': currentRole || 'Recruiter',
    'x-crm-user': user?.name || 'CRM User'
  }), [crmToken, currentRole, user?.name]);

  const loadVacancies = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/jobs', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to load vacancies.');
      }
      const list = Array.isArray(json.data) ? json.data.map(mapJobToVacancy) : [];
      setVacancies(list);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to fetch vacancies.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVacancies();
    const onJobsUpdate = () => loadVacancies(true);
    window.addEventListener('sir-jobs-updated', onJobsUpdate);
    return () => window.removeEventListener('sir-jobs-updated', onJobsUpdate);
  }, [loadVacancies]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormState(EMPTY_VACANCY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (vac) => {
    setEditingId(vac.id);
    setFormState({
      title: vac.title || '',
      company: vac.company || '',
      location: vac.location || 'Dubai, UAE',
      department: vac.department || 'Engineering & Construction',
      type: vac.type || 'International',
      openings: vac.openings || 1,
      experience: vac.experience || '3-5 Years',
      salary: vac.salary || '',
      closingDate: /^\d{4}-\d{2}-\d{2}$/.test(String(vac.closingDate || '')) ? vac.closingDate : '',
      skills: Array.isArray(vac.skills) ? vac.skills.join(', ') : '',
      description: vac.description || ''
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveVacancy = async (e) => {
    e.preventDefault();
    if (!formState.title || !formState.company || saving) return;
    setSaving(true);
    setFormError('');

    const country = formState.type === 'Domestic'
      ? 'India'
      : (formState.location.includes(',') ? formState.location.split(',').pop().trim() : 'UAE');

    const payload = {
      title: formState.title.trim(),
      company: formState.company.trim(),
      location: formState.location.trim(),
      country,
      hiringScope: formState.type,
      type: formState.type,
      category: formState.department.trim() || 'General',
      vacancies: String(Number(formState.openings) || 1),
      experience: formState.experience.trim() || '3-5 Years',
      salary: formState.salary.trim() || 'Negotiable based on experience',
      closingDate: formState.closingDate || null,
      skills: formState.skills.split(',').map(s => s.trim()).filter(Boolean),
      description: formState.description.trim() || 'Published corporate vacancy.'
    };

    try {
      const url = editingId ? `/api/jobs/${encodeURIComponent(editingId)}` : '/api/jobs';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to save vacancy.');
      }
      window.dispatchEvent(new Event('sir-jobs-updated'));
      setModalOpen(false);
      await loadVacancies(true);
      showToast(editingId ? `✓ Vacancy "${payload.title}" updated!` : `✓ Vacancy "${payload.title}" published!`);
    } catch (err) {
      setFormError(err.message || 'Unable to save vacancy.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (vacId, newStatus) => {
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(vacId)}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ status: newStatus })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to update vacancy status.');
      }
      await loadVacancies(true);
      showToast(`✓ Vacancy ${vacId} marked as "${newStatus}"`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update vacancy status.');
    }
  };

  const handleDeleteVacancy = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to delete vacancy.');
      }
      const deletedTitle = deleteTarget.title;
      setDeleteTarget(null);
      await loadVacancies(true);
      showToast(`✓ Vacancy "${deletedTitle}" deleted!`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not delete vacancy.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredVacancies = vacancies.filter(v => {
    const matchesSearch = !searchQuery ||
      v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.skills.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || v.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesType = typeFilter === 'all' || v.type.toLowerCase() === typeFilter.toLowerCase();
    return matchesSearch && matchesStatus && matchesType;
  });

  const activeCount = vacancies.filter(v => v.status === 'Active').length;
  const pausedCount = vacancies.filter(v => v.status === 'Paused').length;
  const closedCount = vacancies.filter(v => v.status === 'Closed').length;
  const totalOpenings = vacancies.filter(v => v.status === 'Active').reduce((sum, v) => sum + v.openings, 0);

  return (
    <ScrollReveal>
      <div className="space-y-6 text-xs font-sans">

        {/* Banner Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-navy-950 via-slate-900 to-navy-900 p-6 rounded-3xl border border-gold-500/30 shadow-lg text-white">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gold-500 text-navy-950 uppercase tracking-wider">
                {currentRole || 'Recruitment'}
              </span>
              <span className="text-xs text-slate-400 font-mono">VACANCY-MANDATES</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-extrabold text-white">
              Job &amp; Vacancy Management
            </h1>
            <p className="text-slate-300 text-xs mt-1">
              Create, edit, publish, pause and close vacancies; define role, skills, experience, location and closing date.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadVacancies()}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold rounded-2xl shadow-gold-glow transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Post New Vacancy</span>
            </button>
          </div>
        </div>

        {notification && (
          <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-2xl text-xs font-bold animate-in fade-in">
            {notification}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-2xl text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 4 Summary Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-2xl shadow-sm">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">Active Published Vacancies</span>
            <div className="flex items-center justify-between mt-2">
              <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{activeCount}</span>
              <span className="p-2 bg-emerald-500/10 text-emerald-600 rounded-xl"><CheckCircle2 className="w-4 h-4" /></span>
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-2xl shadow-sm">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">Total Active Openings</span>
            <div className="flex items-center justify-between mt-2">
              <span className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 font-mono">{totalOpenings}</span>
              <span className="p-2 bg-blue-500/10 text-blue-600 rounded-xl"><Briefcase className="w-4 h-4" /></span>
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-2xl shadow-sm">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">Paused Vacancies</span>
            <div className="flex items-center justify-between mt-2">
              <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 font-mono">{pausedCount}</span>
              <span className="p-2 bg-amber-500/10 text-amber-600 rounded-xl"><PauseCircle className="w-4 h-4" /></span>
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-2xl shadow-sm">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">Closed Mandates</span>
            <div className="flex items-center justify-between mt-2">
              <span className="text-2xl font-extrabold text-slate-600 dark:text-slate-400 font-mono">{closedCount}</span>
              <span className="p-2 bg-slate-500/10 text-slate-600 rounded-xl"><XCircle className="w-4 h-4" /></span>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white dark:bg-navy-900 p-4 rounded-2xl border border-slate-200 dark:border-navy-800 shadow-sm">
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search job title, client, or skill..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-gold-500"
            />
          </div>

          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active Only</option>
              <option value="Paused">Paused</option>
              <option value="Closed">Closed</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300"
            >
              <option value="all">All Regions</option>
              <option value="International">International GCC</option>
              <option value="Domestic">Domestic India</option>
            </select>
          </div>
        </div>

        {/* Vacancies List */}
        <div className="space-y-4">
          {loading ? (
            <div className="p-10 text-center text-slate-400 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl">
              Loading vacancies from database...
            </div>
          ) : filteredVacancies.length === 0 ? (
            <div className="p-10 text-center text-slate-400 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl">
              No vacancies match your current filters.
            </div>
          ) : (
            filteredVacancies.map(vac => (
              <div
                key={vac.id}
                className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 p-5 rounded-3xl space-y-3 hover:border-gold-500/50 transition shadow-sm"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-gold-500/10 text-gold-600 dark:text-gold-400 border border-gold-500/20 shrink-0">
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif text-base font-bold text-slate-900 dark:text-white">{vac.title}</h3>
                        <span className="text-[10px] font-mono text-slate-400">({vac.id})</span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 text-xs font-medium flex items-center gap-2 mt-0.5">
                        <span className="font-bold text-slate-700 dark:text-slate-300">{vac.company}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-gold-500" />{vac.location}</span>
                        <span>•</span>
                        <span className="text-indigo-500 font-bold">{vac.department}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      vac.status === 'Active'
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30'
                        : vac.status === 'Paused'
                        ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}>
                      ● {vac.status}
                    </span>

                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-mono">
                      {vac.openings} Openings
                    </span>
                  </div>
                </div>

                <p className="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">{vac.description}</p>

                {/* Skills Tags */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {vac.skills.map(s => (
                    <span key={s} className="px-2.5 py-1 bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-slate-300 rounded-lg text-[10px] font-semibold border border-slate-200 dark:border-navy-800">
                      {s}
                    </span>
                  ))}
                </div>

                {/* Footer Details & Action Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-3 border-t border-slate-100 dark:border-navy-800/80 text-[11px] font-mono text-slate-500">
                  <div className="flex flex-wrap items-center gap-4">
                    <span>Experience: <strong className="text-slate-800 dark:text-slate-200">{vac.experience}</strong></span>
                    <span>Salary: <strong className="text-emerald-600 dark:text-emerald-400">{vac.salary}</strong></span>
                    <span>Closing Date: <strong className="text-rose-600 dark:text-rose-400">{vac.closingDate}</strong></span>
                    <span>Applicants: <strong className="text-blue-600 dark:text-blue-400">{vac.applicantsCount} Candidates</strong></span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(vac)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-navy-700 font-bold text-[10px] transition cursor-pointer inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    {vac.status === 'Active' ? (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(vac.id, 'Paused')}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 font-bold text-[10px] transition cursor-pointer"
                      >
                        Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(vac.id, 'Active')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 font-bold text-[10px] transition cursor-pointer"
                      >
                        Publish Active
                      </button>
                    )}

                    {vac.status !== 'Closed' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(vac.id, 'Closed')}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-500/20 font-bold text-[10px] transition cursor-pointer"
                      >
                        Close Vacancy
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(vac)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-500/20 font-bold text-[10px] transition cursor-pointer inline-flex items-center gap-1"
                      title="Delete Vacancy"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModule('candidates')}
                      className="px-3 py-1 rounded-lg bg-gold-500 text-navy-950 font-bold text-[10px] hover:bg-gold-400 transition cursor-pointer"
                    >
                      View Applicants →
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* CREATE / EDIT VACANCY MODAL */}
        {modalOpen && (
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 w-full max-w-xl shadow-2xl space-y-4 animate-in fade-in max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-navy-800 pb-3">
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-gold-500" />
                  <span>{editingId ? 'Edit Vacancy' : 'Create & Publish New Vacancy'}</span>
                </h3>
                <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSaveVacancy} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Job Title / Role *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Senior Project Manager, Consultant Cardiologist"
                    value={formState.title}
                    onChange={e => setFormState({ ...formState, title: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-gold-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Hiring Client / Company *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Al Habtoor, Saudi German Hospital"
                      value={formState.company}
                      onChange={e => setFormState({ ...formState, company: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-gold-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Location *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dubai, UAE / Riyadh, KSA / Chennai, India"
                      value={formState.location}
                      onChange={e => setFormState({ ...formState, location: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-gold-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Experience *</label>
                    <input
                      type="text"
                      placeholder="e.g. 5-8 Years"
                      value={formState.experience}
                      onChange={e => setFormState({ ...formState, experience: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">No. of Openings</label>
                    <input
                      type="number"
                      min="1"
                      value={formState.openings}
                      onChange={e => setFormState({ ...formState, openings: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Closing Date</label>
                    <input
                      type="date"
                      value={formState.closingDate}
                      onChange={e => setFormState({ ...formState, closingDate: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Salary Range</label>
                    <input
                      type="text"
                      placeholder="e.g. 25,000 - 30,000 AED / month"
                      value={formState.salary}
                      onChange={e => setFormState({ ...formState, salary: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Hiring Region</label>
                    <select
                      value={formState.type}
                      onChange={e => setFormState({ ...formState, type: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold"
                    >
                      <option value="International">International GCC / Cross-Border</option>
                      <option value="Domestic">Domestic India</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Required Skills (Comma separated)</label>
                  <input
                    type="text"
                    placeholder="e.g. Primavera P6, FIDIC, AutoCAD, Site Execution"
                    value={formState.skills}
                    onChange={e => setFormState({ ...formState, skills: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Job Description &amp; Responsibilities</label>
                  <textarea
                    rows={3}
                    placeholder="Describe main responsibilities, client requirements, and candidate expectations..."
                    value={formState.description}
                    onChange={e => setFormState({ ...formState, description: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-white font-semibold"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="flex-1 py-2.5 bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-2.5 bg-gold-500 hover:bg-gold-400 disabled:opacity-50 text-navy-950 font-bold rounded-xl shadow-sm cursor-pointer"
                  >
                    {saving ? 'Saving...' : (editingId ? 'Save Changes' : 'Publish Vacancy Now')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE CONFIRMATION MODAL */}
        {deleteTarget && (
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 animate-in fade-in">
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-navy-800 pb-3">
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-rose-500" />
                  <span>Delete Job Posting</span>
                </h3>
                <button
                  type="button"
                  onClick={() => !deleting && setDeleteTarget(null)}
                  className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <strong className="text-slate-900 dark:text-white">{deleteTarget.title}</strong>
                {deleteTarget.company ? ` (${deleteTarget.company})` : ''}? This action cannot be undone.
              </p>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-2.5 bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteVacancy}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-sm cursor-pointer"
                >
                  {deleting ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </ScrollReveal>
  );
};
