import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Building2, Globe, Users, Briefcase, Search, ArrowRight, ShieldCheck, Award,
  CheckCircle2, Star, Play, ChevronRight, FileText, Sparkles, MapPin, Clock, Phone, Send, Bookmark, Calendar, MessageSquare,
  GraduationCap, School, Compass, Languages, Plane
} from 'lucide-react';
import { SERVICES_LIST, TESTIMONIALS, COUNTRIES_LIST } from '../data/mockData';
import AnimatedCounter from '../components/AnimatedCounter';
import ScrollReveal from '../components/ScrollReveal';
import { SEO } from '../components/SEO';
import SITE_CONFIG from '../config/siteConfig';

export const Home = () => {
  const { navigateTo, setSelectedJob, setActiveModal, applyForJob, applications, postedJobs, t, setSelectedJobCategory, setSelectedServiceId } = useApp();

  const stats = [
    { value: `${SITE_CONFIG.stats.candidatesPlaced.value}${SITE_CONFIG.stats.candidatesPlaced.suffix}`, label: SITE_CONFIG.stats.candidatesPlaced.label, icon: Users },
    { value: `${SITE_CONFIG.stats.activeVacancies.value}${SITE_CONFIG.stats.activeVacancies.suffix}`, label: SITE_CONFIG.stats.activeVacancies.label, icon: Briefcase },
    { value: `${SITE_CONFIG.stats.corporateClients.value}${SITE_CONFIG.stats.corporateClients.suffix}`, label: SITE_CONFIG.stats.corporateClients.label, icon: Building2 },
    { value: `${SITE_CONFIG.stats.visaSuccessRate.value}${SITE_CONFIG.stats.visaSuccessRate.suffix}`, label: SITE_CONFIG.stats.visaSuccessRate.label, icon: Award }
  ];

  const processSteps = [
    { num: '01', title: 'Register', desc: 'Create your candidate profile or employer mandate in 60 seconds.' },
    { num: '02', title: 'Upload Resume', desc: 'Run our AI Resume Analyzer for ATS compliance & skill mapping.' },
    { num: '03', title: 'Interview', desc: 'Participate in structured video or face-to-face panel interviews.' },
    { num: '04', title: 'Documentation', desc: 'Attestation of degrees, transcripts, & police clearances.' },
    { num: '05', title: 'Visa Processing', desc: 'Fast-track MOHRE work permit & medical fitness scheduling.' },
    { num: '06', title: 'Job Placement', desc: 'Seamless airport reception, onboarding, & settlement support.' }
  ];

  // Verified & Anonymized Employer Network (Issue #9 & Rule 1: No invented client logos/names)
  const trustedLogos = [
    {
      name: 'Confidential • Tier-1 UAE Contractor',
      approved: false,
      tag: 'Civil Infrastructure & High-Rise',
      icon: Building2,
      color: 'from-amber-500/10 via-white dark:via-navy-900 to-gold-500/5 border-slate-200 dark:border-gold-500/30'
    },
    {
      name: 'Confidential • Leading Dubai Energy Operator',
      approved: false,
      tag: 'Oil & Gas Exploration & Drilling',
      icon: ShieldCheck,
      color: 'from-emerald-500/10 via-white dark:via-navy-900 to-teal-500/5 border-emerald-500/30'
    },
    {
      name: 'Confidential • JCI Accredited Hospital Group',
      approved: false,
      tag: 'Tertiary & Critical Healthcare',
      icon: Award,
      color: 'from-red-500/10 via-white dark:via-navy-900 to-rose-500/5 border-red-500/30'
    },
    {
      name: 'Confidential • GCC Maritime Logistics Group',
      approved: false,
      tag: 'Global Port & Free Zone Logistics',
      icon: Globe,
      color: 'from-blue-500/10 via-white dark:via-navy-900 to-cyan-500/5 border-blue-500/30'
    }
  ];

  return (
    <div className="space-y-24 pb-16 bg-white dark:bg-navy-950">
      <SEO
        title="Revival International | Premier International Recruitment & Academic Advisory Dubai"
        description="Revival International connects global talent and students with premier employers and universities across UAE, GCC, Europe, and Asia. Specializing in executive search, visa processing, background checks, and academic advisory."
        canonicalPath=""
        keywords="Dubai recruitment agency, international consulting, executive search, GCC visa, background verification, study abroad Dubai, IELTS prep, college admissions"
        breadcrumbs={[{ name: 'Home', item: '/' }]}
      />

      {/* HERO SECTION WITH EXTENDED SKYLINE BACKGROUND */}
      <div className="hero relative overflow-hidden">
        {/* HERO MAIN CONTENT */}
        <section className="relative z-10 flex items-center justify-center pt-8 pb-3 sm:pt-10 sm:pb-4 md:pt-12 md:pb-5">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 text-center space-y-4 sm:space-y-5">

            {/* Headline */}
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-navy-900 dark:text-white tracking-tight leading-[1.15] max-w-5xl mx-auto animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
              {t('hero.title')}
            </h1>

            {/* Action CTAs */}
            <div className="flex justify-center items-center pt-1 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
              <button
                onClick={() => navigateTo('jobs')}
                className="px-8 py-3.5 bg-gold-shimmer text-navy-950 font-extrabold text-sm rounded-xl shadow-gold-glow hover-lift active-scale flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Briefcase className="w-4 h-4" />
                <span>{t('hero.findJobsBtn')}</span>
              </button>
            </div>

          </div>
        </section>

        {/* TRUSTED COMPANIES LOGO BANNER - PROMINENT LARGE LOGO DISPLAY */}
        <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 pt-1 pb-8 sm:pt-2 sm:pb-12">
          <div className="text-center space-y-2 mb-5 sm:mb-7">
            <span className="bg-white/85 dark:bg-navy-900/85 backdrop-blur-sm text-gold-700 dark:text-gold-400 font-extrabold text-[11px] px-3.5 py-1 rounded-full uppercase tracking-widest border border-gold-500/30 shadow-sm">
              Enterprise Client Network
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-extrabold text-navy-900 dark:text-white tracking-tight drop-shadow-sm">
              Trusted by Premier Enterprises & Government Entities Across GCC & Europe
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium max-w-2xl mx-auto">
              Over {SITE_CONFIG.stats.corporateClients.value}+ vetted corporate clients across GCC infrastructure, healthcare, energy, and engineering.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {trustedLogos.map((item, idx) => {
              const ItemIcon = item.icon || Building2;
              return (
                <div
                  key={idx}
                  className={`glass-card bg-gradient-to-br ${item.color} border p-6 rounded-2xl text-center shadow-md hover-lift transition-all duration-300 flex flex-col items-center justify-center space-y-3 group animate-fade-in-up`}
                  style={{ animationDelay: `${idx * 0.1}s` }}
                >
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-navy-950 border border-slate-200 dark:border-navy-800 shadow-sm flex items-center justify-center text-gold-500 group-hover:scale-105 transition-transform">
                    <ItemIcon className="w-7 h-7 text-gold-500" />
                  </div>
                  <div>
                    <h3 className="font-serif text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                      {item.name}
                    </h3>
                    <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold block mt-1">
                      {item.tag}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* KEY STATISTICS COUNTERS */}
      <ScrollReveal>
        <section className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="bg-white dark:bg-navy-950 text-slate-900 dark:text-white border border-slate-200 dark:border-gold-500/30 rounded-3xl p-8 sm:p-12 shadow-luxury relative overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center divide-y lg:divide-y-0 lg:divide-x divide-navy-800 animate-fade-in-up">
              {stats.map((s, idx) => {
                const Icon = s.icon;
                return (
                  <div key={idx} className="pt-4 lg:pt-0 lg:px-4 space-y-2 hover-lift cursor-default transition-all duration-300">
                    <Icon className="w-8 h-8 text-gold-500 mx-auto" />
                    <div className="font-serif text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight text-gradient-emerald">
                      <AnimatedCounter value={s.value} />
                    </div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {s.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* SERVICES OVERVIEW (6 Core Academic & Advisory Services) */}
      <ScrollReveal>
        <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="text-xs font-bold text-gold-500 uppercase tracking-widest block">Our Core Expertise</span>
            <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-navy-900 dark:text-white">
              6 Core Academic & International Advisory Services
            </h2>
            <p className="text-xs text-slate-800 dark:text-slate-200 font-medium">
              Specialized educational consulting, college admission execution, student career guidance, and language test preparation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES_LIST.map((srv) => {
              const homeIconMap = {
                'Building2': Building2,
                'Globe': Globe,
                'UserCheck': Users,
                'Briefcase': Briefcase,
                'Clock': Clock,
                'Users': Users,
                'Plane': Plane,
                'FileText': FileText,
                'Award': Award,
                'ShieldCheck': ShieldCheck,
                'Compass': Compass,
                'Sparkles': Sparkles,
                'GraduationCap': GraduationCap,
                'School': School,
                'Languages': Languages
              };
              const ServiceIcon = homeIconMap[srv.icon] || GraduationCap;

              return (
                <div
                  key={srv.id}
                  onClick={() => {
                    if (srv.id === 'intl-consult') {
                      navigateTo('international-consulting');
                    } else {
                      navigateTo(`education-${srv.id}`);
                    }
                  }}
                  className="glass-card bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 p-6 rounded-2xl hover:border-gold-500 hover:-translate-y-1 transition duration-300 cursor-pointer flex flex-col justify-between group shadow-glass"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <div className="w-12 h-12 rounded-xl bg-white dark:bg-navy-950 text-gold-500 border border-slate-200 dark:border-gold-500/30 flex items-center justify-center font-bold group-hover:bg-gold-500 group-hover:text-slate-900 dark:text-white transition">
                        <ServiceIcon className="w-6 h-6" />
                      </div>
                      <span className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-extrabold text-[9px] px-2 py-0.5 rounded-full uppercase border border-emerald-500/30">
                        ✨ Core Pathway
                      </span>
                    </div>
                    <h4 className="font-serif text-lg font-bold text-navy-900 dark:text-white group-hover:text-gold-500 transition">
                      {srv.title}
                    </h4>
                    {srv.tagline && (
                      <p className="text-[11px] font-semibold text-gold-600 dark:text-gold-400">
                        {srv.tagline}
                      </p>
                    )}
                    <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium line-clamp-2">
                      {srv.description}
                    </p>
                    {srv.targetAudience && (
                      <div className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                        <Users className="w-3.5 h-3.5 text-gold-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-1"><strong className="text-slate-800 dark:text-slate-200">For:</strong> {srv.targetAudience}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-3 border-t border-slate-100 dark:border-navy-800">
                    <div className="text-xs font-bold text-gold-600 dark:text-gold-400 flex items-center gap-1 group-hover:translate-x-0.5 transition">
                      <span>Service Details</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (setSelectedServiceId) setSelectedServiceId(srv.id);
                        if (srv.id === 'intl-consult') {
                          navigateTo('international-consulting');
                        } else {
                          setActiveModal('education-enquiry');
                        }
                      }}
                      className="px-3 py-1.5 bg-gold-shimmer text-navy-950 font-bold text-[11px] rounded-lg shadow-sm hover:opacity-95 transition cursor-pointer"
                    >
                      Inquire Now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center pt-4">
            <button
              onClick={() => navigateTo('services')}
              className="px-8 py-3.5 bg-slate-50 dark:bg-navy-900 hover:bg-gold-500 hover:text-slate-900 dark:text-white text-slate-900 dark:text-white font-bold text-xs rounded-xl shadow-luxury transition cursor-pointer"
            >
              View All 6 Academic & Advisory Services →
            </button>
          </div>
        </section>
      </ScrollReveal>

      {/* OUR 6-STEP PROCESS */}
      <ScrollReveal>
        <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-bold text-gold-500 uppercase tracking-widest block">Simple & Transparent</span>
            <h2 className="font-serif text-3xl font-extrabold text-navy-900 dark:text-white">Our 6-Step Recruitment Lifecycle</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {processSteps.map((step) => (
              <div key={step.num} className="glass-card bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 p-4 sm:p-5 rounded-2xl relative space-y-2 shadow-sm hover:border-gold-500 transition">
                <div className="font-serif text-2xl sm:text-3xl font-black text-gold-600 dark:text-gold-400 tracking-tight">
                  {step.num}
                </div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-tight">{step.title}</h4>
                <p className="hidden sm:block text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </ScrollReveal>

    </div>
  );
};
