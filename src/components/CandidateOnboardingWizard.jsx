import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { COUNTRY_PHONE_CONFIG } from './UnifiedAuth';
import {
  User, Mail, Phone, GraduationCap, Briefcase, MapPin, Globe,
  CheckCircle2, ArrowRight, ArrowLeft, Upload, X, AlertCircle, Loader2, ChevronDown, Search
} from 'lucide-react';

const SORTED_COUNTRY_CODES = [...COUNTRY_PHONE_CONFIG].sort((a, b) => b.code.length - a.code.length);

const parseStoredPhone = (rawPhone) => {
  const raw = String(rawPhone || '').trim();
  if (!raw) return { countryCode: '+91', phoneNumber: '' };

  for (const cfg of SORTED_COUNTRY_CODES) {
    if (raw.startsWith(cfg.code)) {
      const rest = raw.slice(cfg.code.length).replace(/\D/g, '');
      return { countryCode: cfg.code, phoneNumber: rest };
    }
  }

  const allDigits = raw.replace(/\D/g, '');
  for (const cfg of SORTED_COUNTRY_CODES) {
    const codeDigits = cfg.code.slice(1);
    if (allDigits.startsWith(codeDigits) && allDigits.length === codeDigits.length + cfg.digits) {
      return { countryCode: cfg.code, phoneNumber: allDigits.slice(codeDigits.length) };
    }
  }

  return { countryCode: '+91', phoneNumber: allDigits };
};

const QUALIFICATION_OPTIONS = [
  "High School / Secondary",
  "Diploma / Vocational",
  "Bachelor's Degree",
  "Master's Degree",
  "PhD / Doctorate",
  "Professional Certification"
];

const EMPLOYMENT_STATUS_OPTIONS = [
  'Fresher',
  'Employed',
  'Self-Employed',
  'Student',
  'Between Opportunities'
];

const EXPERIENCE_OPTIONS = [
  'Fresher (0 Years)',
  '1-2 Years',
  '3-5 Years',
  '5-8 Years',
  '8-12 Years',
  '12+ Years'
];

const DESTINATION_COUNTRIES = [
  'UAE',
  'Saudi Arabia',
  'Qatar',
  'Kuwait',
  'Oman',
  'Bahrain',
  'United Kingdom',
  'Germany',
  'Canada',
  'Australia',
  'Singapore',
  'India'
];

export const CandidateOnboardingWizard = () => {
  const { user, updateUserProfile, logout, pendingProfileAction, dismissProfileCompletion, completeProfileAndContinue } = useApp();

  const [step, setStep] = useState(() => {
    const saved = Number(user?.onboardingStep || 1);
    return saved >= 1 && saved <= 3 ? saved : 1;
  });

  const initialPhone = parseStoredPhone(user?.phone);

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    countryCode: initialPhone.countryCode,
    phoneNumber: initialPhone.phoneNumber,
    avatar: (user?.avatar && !String(user.avatar).includes('dicebear')) ? user.avatar : '',
    education: user?.education || user?.qualification || '',
    college: user?.college || '',
    graduationYear: user?.graduationYear || '',
    employmentStatus: user?.employmentStatus || '',
    experience: user?.experience || '',
    currentRole: user?.currentRole || user?.title || '',
    location: user?.location || '',
    preferredCountry: user?.preferredCountry || user?.nationality || '',
    expectedSalary: user?.expectedSalary || '',
    noticePeriod: user?.noticePeriod || '',
    skillsText: Array.isArray(user?.skills) ? user.skills.join(', ') : (user?.skills || '')
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const avatarInputRef = useRef(null);
  const countryDropdownRef = useRef(null);
  const countrySearchInputRef = useRef(null);

  const selectedCountryConfig = useMemo(
    () => COUNTRY_PHONE_CONFIG.find(c => c.code === form.countryCode) || COUNTRY_PHONE_CONFIG[0],
    [form.countryCode]
  );

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return COUNTRY_PHONE_CONFIG;
    return COUNTRY_PHONE_CONFIG.filter(
      c => c.country.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  useEffect(() => {
    if (!countryDropdownOpen) return;
    const timer = setTimeout(() => countrySearchInputRef.current?.focus(), 20);
    const handleOutside = (e) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(e.target)) {
        setCountryDropdownOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setCountryDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [countryDropdownOpen]);

  // Sync pre-filled values when user loads/changes without overwriting user edits
  useEffect(() => {
    if (!user) return;
    const parsedPhone = parseStoredPhone(user.phone);
    setForm(prev => ({
      name: prev.name || user.name || '',
      email: user.email || prev.email || '',
      countryCode: prev.phoneNumber ? prev.countryCode : parsedPhone.countryCode,
      phoneNumber: prev.phoneNumber || parsedPhone.phoneNumber,
      avatar: prev.avatar || ((user.avatar && !String(user.avatar).includes('dicebear')) ? user.avatar : ''),
      education: prev.education || user.education || user.qualification || '',
      college: prev.college || user.college || '',
      graduationYear: prev.graduationYear || user.graduationYear || '',
      employmentStatus: prev.employmentStatus || user.employmentStatus || '',
      experience: prev.experience || user.experience || '',
      currentRole: prev.currentRole || user.currentRole || user.title || '',
      location: prev.location || user.location || '',
      preferredCountry: prev.preferredCountry || user.preferredCountry || user.nationality || '',
      expectedSalary: prev.expectedSalary || user.expectedSalary || '',
      noticePeriod: prev.noticePeriod || user.noticePeriod || '',
      skillsText: prev.skillsText || (Array.isArray(user.skills) ? user.skills.join(', ') : (user.skills || ''))
    }));
  }, [user?.candidateId, user?.email, user?.phone]);

  const validateStep = (targetStep) => {
    const nextErrors = {};
    if (targetStep === 1) {
      if (!form.name || form.name.trim().length < 2) {
        nextErrors.name = 'Please enter your full name (minimum 2 characters).';
      }
      const digits = (form.phoneNumber || '').replace(/\D/g, '');
      const cfg = COUNTRY_PHONE_CONFIG.find(c => c.code === form.countryCode);
      if (cfg) {
        if (digits.length !== cfg.digits) {
          nextErrors.phone = `Mobile number for ${cfg.flag} ${cfg.country} (${cfg.code}) must be exactly ${cfg.digits} digits.`;
        }
      } else if (digits.length < 7 || digits.length > 15) {
        nextErrors.phone = 'Please enter a valid mobile number (7 to 15 digits).';
      }
    }

    if (targetStep === 2) {
      if (!form.education || !form.education.trim()) {
        nextErrors.education = 'Please select your highest qualification.';
      }
      if (!form.graduationYear || !/^\d{4}$/.test(form.graduationYear.trim())) {
        nextErrors.graduationYear = 'Please enter a valid 4-digit graduation year (e.g. 2021).';
      }
      if (!form.college || !form.college.trim()) {
        nextErrors.college = 'Please enter your college, university, or institution name.';
      }
      if (!form.employmentStatus || !form.employmentStatus.trim()) {
        nextErrors.employmentStatus = 'Please select your current employment status.';
      }
      if (!form.experience || !form.experience.trim()) {
        nextErrors.experience = 'Please select your work experience.';
      }
      if (!form.currentRole || !form.currentRole.trim()) {
        nextErrors.currentRole = 'Please enter your current or target job title.';
      }
    }

    if (targetStep === 3) {
      if (!form.location || !form.location.trim()) {
        nextErrors.location = 'Please enter your current city / location.';
      }
      if (!form.preferredCountry || !form.preferredCountry.trim()) {
        nextErrors.preferredCountry = 'Please select your preferred destination country.';
      }
      if (!form.expectedSalary || !form.expectedSalary.trim()) {
        nextErrors.expectedSalary = 'Please enter your expected monthly salary.';
      }
      if (!form.noticePeriod || !form.noticePeriod.trim()) {
        nextErrors.noticePeriod = 'Please select your notice period.';
      }
      if (!form.skillsText || !form.skillsText.trim()) {
        nextErrors.skillsText = 'Please enter at least one key skill.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const buildPayload = (nextStep, isFinal = false) => {
    const skillsArray = form.skillsText
      ? form.skillsText.split(',').map(s => s.trim()).filter(Boolean)
      : [];
    const effectiveExperience =
      form.experience ||
      (form.employmentStatus === 'Fresher' || form.employmentStatus === 'Student' ? 'Fresher (0 Years)' : '');

    const cleanDigits = (form.phoneNumber || '').replace(/\D/g, '');
    const formattedPhone = cleanDigits ? `${form.countryCode} ${cleanDigits}` : '';

    return {
      name: form.name.trim(),
      phone: formattedPhone,
      avatar: form.avatar,
      education: form.education.trim(),
      qualification: form.education.trim(),
      college: form.college.trim(),
      graduationYear: form.graduationYear.trim(),
      employmentStatus: form.employmentStatus.trim(),
      experience: effectiveExperience,
      currentRole: form.currentRole.trim(),
      title: form.currentRole.trim(),
      location: form.location.trim(),
      preferredCountry: form.preferredCountry.trim(),
      nationality: form.preferredCountry.trim(),
      expectedSalary: form.expectedSalary.trim(),
      noticePeriod: form.noticePeriod.trim(),
      skills: skillsArray,
      onboardingStep: nextStep,
      completeOnboarding: isFinal
    };
  };

  const handleNext = async () => {
    if (saving) return;
    setSubmitError('');
    if (!validateStep(step)) return;

    const nextStep = Math.min(3, step + 1);
    setSaving(true);
    try {
      // Persist partial onboarding progress to DB so user can resume after logout
      const res = await updateUserProfile(buildPayload(nextStep, false));
      if (!res?.success) {
        setSubmitError(res?.message || 'Could not save your progress. Please try again.');
        setSaving(false);
        return;
      }
      setStep(nextStep);
    } catch {
      setSubmitError('Network error while saving your progress. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (saving) return;
    setErrors({});
    setSubmitError('');
    setStep(prev => Math.max(1, prev - 1));
  };

  const handleCompleteProfile = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSubmitError('');

    const step1Valid = validateStep(1);
    const step2Valid = validateStep(2);
    const step3Valid = validateStep(3);
    if (!step1Valid) {
      setStep(1);
      return;
    }
    if (!step2Valid) {
      setStep(2);
      return;
    }
    if (!step3Valid) {
      setStep(3);
      return;
    }

    setSaving(true);
    try {
      const res = await updateUserProfile(buildPayload(3, true));
      if (!res?.success) {
        if (res?.errors) {
          setErrors(res.errors);
        }
        setSubmitError(res?.message || 'Failed to complete your profile. Please check your details and try again.');
        setSaving(false);
        return;
      }

      setSaving(false);
      if (completeProfileAndContinue) {
        completeProfileAndContinue();
      }
    } catch {
      setSubmitError('Network error while saving your profile. Please try again.');
      setSaving(false);
    }
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrors(prev => ({ ...prev, avatar: 'Please upload a JPG, PNG, or WebP image.' }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrors(prev => ({ ...prev, avatar: 'Profile picture must be smaller than 2 MB.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setErrors(prev => ({ ...prev, avatar: '' }));
      setForm(prev => ({ ...prev, avatar: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const stepLabels = [
    { num: 1, title: 'Personal Info' },
    { num: 2, title: 'Education & Career' },
    { num: 3, title: 'Preferences' }
  ];

  const actionSubtitle = pendingProfileAction?.type === 'job-apply'
    ? 'Complete your 3-step profile to continue with your job application.'
    : pendingProfileAction?.type === 'enquiry'
    ? 'Complete your 3-step profile to submit your enquiry.'
    : 'Complete these 3 quick steps to unlock applications and enquiries.';

  return (
    <div className="fixed inset-0 z-[100] bg-navy-950/75 backdrop-blur-sm overflow-y-auto py-8 px-4 sm:px-6 flex items-start sm:items-center justify-center">
      <div className="w-full max-w-2xl my-auto bg-white dark:bg-navy-900 border border-slate-200 dark:border-gold-500/30 rounded-3xl shadow-2xl overflow-visible">
        {/* Top Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-navy-950 to-navy-900 text-white border-b border-gold-500/30 rounded-t-3xl flex items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold">
              Complete Your Candidate Profile
            </h1>
            <p className="text-xs text-slate-300 mt-1">{actionSubtitle}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-gold-300 text-xs font-bold">
              Step {step} of 3
            </span>
            {dismissProfileCompletion && (
              <button
                type="button"
                onClick={dismissProfileCompletion}
                disabled={saving}
                aria-label="Close profile completion"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Stepper Bar */}
        <div className="px-6 pt-5 pb-3 border-b border-slate-100 dark:border-navy-800">
          <div className="grid grid-cols-3 gap-2 mb-3">
            {stepLabels.map(s => {
              const active = step === s.num;
              const done = step > s.num;
              return (
                <div
                  key={s.num}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition ${
                    active
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-gold-300 border border-amber-300 dark:border-gold-500/40'
                      : done
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
                      : 'bg-slate-50 dark:bg-navy-950 text-slate-400 border border-slate-200 dark:border-navy-800'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold bg-white dark:bg-navy-900 border border-current shrink-0">
                    {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.num}
                  </span>
                  <span className="truncate">{s.title}</span>
                </div>
              );
            })}
          </div>
          <div className="h-1.5 w-full bg-slate-100 dark:bg-navy-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-gold-500 transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleCompleteProfile} className="p-6 space-y-5">
          {submitError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* STEP 1: PERSONAL INFORMATION */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-2xl bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-navy-700 overflow-hidden flex items-center justify-center shrink-0">
                  {form.avatar ? (
                    <img src={form.avatar} alt={form.name || 'Profile'} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-7 h-7 text-slate-400" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 dark:hover:bg-navy-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{form.avatar ? 'Change Photo' : 'Upload Photo'}</span>
                    </button>
                    {form.avatar && (
                      <button
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, avatar: '' }))}
                        className="border-0 bg-transparent p-0 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">Optional. JPG, PNG or WebP up to 2 MB.</p>
                  {errors.avatar && <p className="text-[11px] text-rose-600 font-semibold">{errors.avatar}</p>}
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="Enter your full legal name"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                {errors.name && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Verified Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={form.email}
                    readOnly
                    className="w-full pl-9 pr-24 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-100 dark:bg-navy-950/60 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                    Verified
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <div className="relative flex items-stretch gap-2" ref={countryDropdownRef}>
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setCountryDropdownOpen(prev => !prev);
                        setCountrySearch('');
                      }}
                      aria-haspopup="listbox"
                      aria-expanded={countryDropdownOpen}
                      className="h-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 hover:border-amber-500 focus:outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <span>{selectedCountryConfig.flag}</span>
                      <span>{selectedCountryConfig.code}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>

                    {countryDropdownOpen && (
                      <div
                        role="listbox"
                        className="absolute left-0 top-full mt-1.5 sm:left-full sm:top-0 sm:mt-0 sm:ml-2 w-72 max-w-[calc(100vw-3rem)] bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-2xl shadow-xl z-50 overflow-hidden"
                      >
                        <div className="p-2 border-b border-slate-100 dark:border-navy-800">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              ref={countrySearchInputRef}
                              type="text"
                              value={countrySearch}
                              onChange={e => setCountrySearch(e.target.value)}
                              placeholder="Search country or code..."
                              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                            />
                          </div>
                        </div>
                        <div className="max-h-[136px] overflow-y-auto py-1">
                          {filteredCountries.length === 0 ? (
                            <p className="px-3 py-2 text-xs text-slate-400">No matching country</p>
                          ) : (
                            filteredCountries.map(cfg => {
                              const isSelected = cfg.code === form.countryCode;
                              return (
                                <button
                                  key={`${cfg.code}-${cfg.country}`}
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => {
                                    setForm(prev => ({ ...prev, countryCode: cfg.code }));
                                    setCountryDropdownOpen(false);
                                    setCountrySearch('');
                                  }}
                                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-amber-50 dark:hover:bg-navy-800 cursor-pointer ${
                                    isSelected ? 'bg-amber-50 dark:bg-amber-500/15 font-bold text-amber-800 dark:text-gold-300' : 'text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 truncate">
                                    <span>{cfg.flag}</span>
                                    <span className="truncate">{cfg.country}</span>
                                  </span>
                                  <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">{cfg.code}</span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={form.phoneNumber}
                      onChange={e => {
                        let digits = e.target.value.replace(/\D/g, '');
                        const codeDigits = form.countryCode.replace(/\D/g, '');
                        if (codeDigits && digits.startsWith(codeDigits) && digits.length > selectedCountryConfig.digits) {
                          digits = digits.slice(codeDigits.length);
                        }
                        setForm(prev => ({ ...prev, phoneNumber: digits }));
                      }}
                      placeholder="Enter mobile number"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                {errors.phone && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.phone}</p>}
              </div>
            </div>
          )}

          {/* STEP 2: EDUCATION & PROFESSIONAL INFORMATION */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Highest Qualification <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={form.education}
                      onChange={e => setForm({ ...form, education: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                    >
                      <option value="">Select qualification</option>
                      {QUALIFICATION_OPTIONS.map(q => (
                        <option key={q} value={q}>{q}</option>
                      ))}
                    </select>
                  </div>
                  {errors.education && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.education}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Graduation Year <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={form.graduationYear}
                    onChange={e => setForm({ ...form, graduationYear: e.target.value.replace(/\D/g, '') })}
                    placeholder="e.g. 2021"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                  {errors.graduationYear && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.graduationYear}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  College / University / Institution <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.college}
                  onChange={e => setForm({ ...form, college: e.target.value })}
                  placeholder="Enter your college or institution name"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                />
                {errors.college && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.college}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Employment Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={form.employmentStatus}
                    onChange={e => setForm({ ...form, employmentStatus: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Select status</option>
                    {EMPLOYMENT_STATUS_OPTIONS.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  {errors.employmentStatus && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.employmentStatus}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Work Experience <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={form.experience}
                    onChange={e => setForm({ ...form, experience: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Select experience</option>
                    {EXPERIENCE_OPTIONS.map(exp => (
                      <option key={exp} value={exp}>{exp}</option>
                    ))}
                  </select>
                  {errors.experience && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.experience}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Current / Target Job Title <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.currentRole}
                    onChange={e => setForm({ ...form, currentRole: e.target.value })}
                    placeholder="e.g. Civil Engineer, Software Developer, HR Executive"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                {errors.currentRole && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.currentRole}</p>}
              </div>
            </div>
          )}

          {/* STEP 3: ADDITIONAL PROFILE INFORMATION */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Current City / Location <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={form.location}
                      onChange={e => setForm({ ...form, location: e.target.value })}
                      placeholder="e.g. Chennai, India or Dubai, UAE"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  {errors.location && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.location}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Preferred Destination Country <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={form.preferredCountry}
                      onChange={e => setForm({ ...form, preferredCountry: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                    >
                      <option value="">Select destination country</option>
                      {DESTINATION_COUNTRIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  {errors.preferredCountry && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.preferredCountry}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Expected Monthly Salary <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.expectedSalary}
                    onChange={e => setForm({ ...form, expectedSalary: e.target.value })}
                    placeholder="e.g. AED 12,000 / Month"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                  {errors.expectedSalary && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.expectedSalary}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Notice Period <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={form.noticePeriod}
                    onChange={e => setForm({ ...form, noticePeriod: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Select notice period</option>
                    <option value="Immediate">Immediate</option>
                    <option value="15 Days">15 Days</option>
                    <option value="30 Days">30 Days</option>
                    <option value="60 Days">60 Days</option>
                    <option value="90 Days">90 Days</option>
                  </select>
                  {errors.noticePeriod && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.noticePeriod}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Key Skills (comma separated) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.skillsText}
                  onChange={e => setForm({ ...form, skillsText: e.target.value })}
                  placeholder="e.g. AutoCAD, Project Management, QA/QC"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                />
                {errors.skillsText && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.skillsText}</p>}
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-slate-100 dark:border-navy-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={logout}
                  disabled={saving}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  Sign out
                </button>
              )}
            </div>

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-gold-500 hover:from-amber-400 hover:to-gold-400 text-navy-950 font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <span>Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Complete Profile</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
