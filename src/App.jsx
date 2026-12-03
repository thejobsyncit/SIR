import React from 'react';
import { useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AIResumeAnalyzerModal } from './components/AIResumeAnalyzerModal';
import { PaymentGatewayModal } from './components/PaymentGatewayModal';
import { ResumeBuilderModal } from './components/ResumeBuilderModal';
import { AIChatbotDrawer } from './components/AIChatbotDrawer';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { CookieConsent } from './components/CookieConsent';
import { EducationEnquiryModal } from './components/EducationEnquiryModal';

import { Home } from './pages/Home';
import { AboutUs } from './pages/AboutUs';
import { Services } from './pages/Services';
import { Industries } from './pages/Industries';
import { JobsPage } from './pages/JobsPage';
import { EmployerPortal } from './pages/EmployerPortal';
import { CandidatePortal } from './pages/CandidatePortal';
import { VisaEligibilityPage } from './pages/VisaEligibilityPage';
import { BackgroundVerificationPage } from './pages/BackgroundVerificationPage';
import { VisaAndVerificationPage } from './pages/VisaAndVerificationPage';
import { ContactUsPage } from './pages/ContactUsPage';
import { EducationDirectory } from './pages/EducationDirectory';
import { EducationServiceDetail } from './pages/EducationServiceDetail';
import { InternationalConsultingPage } from './pages/InternationalConsultingPage';
import { InternationalAdmissionsPage } from './pages/InternationalAdmissionsPage';
import { CollegeAdmissionsPage } from './pages/CollegeAdmissionsPage';
import { SeminarsAndLanguagePage } from './pages/SeminarsAndLanguagePage';
import { SocialMediaPage } from './pages/SocialMediaPage';
import { PrivacyPolicyPage } from './pages/legal/PrivacyPolicyPage';
import { TermsOfUsePage } from './pages/legal/TermsOfUsePage';
import { CookiePolicyPage } from './pages/legal/CookiePolicyPage';
import { RefundPolicyPage } from './pages/legal/RefundPolicyPage';
import { CandidateConsentPage } from './pages/legal/CandidateConsentPage';
import { FraudAwarenessPage } from './pages/FraudAwarenessPage';
import { getEducationServiceById, getEducationServiceBySlug } from './data/educationServicesData';
import { NotFound } from './pages/NotFound';
import { UnifiedAuthModal } from './components/UnifiedAuthModal';
import { UnifiedAuth } from './components/UnifiedAuth';
import { CandidateOnboardingWizard } from './components/CandidateOnboardingWizard';
import { EducationEnquiryModal } from './components/EducationEnquiryModal';
import { CrmApp } from './crm/CrmApp';
import { ErpApp } from './erp/ErpApp';

export function App() {
  const { activeTab, user, profileLoading, profileResolved, profileError, onboardingRequired, fetchCandidateProfile, logout, activeModal, setActiveModal, selectedServiceId, openAuthModal } = useApp();

  const isCrmRoute = activeTab === 'crm' || 
    (typeof window !== 'undefined' && (window.location.pathname.replace(/^\/+|\/+$/g, '').startsWith('crm') || window.location.hash === '#crm'));

  const isErpRoute = activeTab === 'superadmin-erp' || activeTab === 'erp' || 
    (typeof window !== 'undefined' && (
      window.location.pathname.replace(/^\/+|\/+$/g, '').startsWith('superadmin-erp') || 
      window.location.pathname.replace(/^\/+|\/+$/g, '').startsWith('erp') || 
      window.location.hash === '#erp' ||
      window.location.hash === '#superadmin-erp'
    ));

  if (isErpRoute) {
    return <ErpApp />;
  }

  if (isCrmRoute) {
    return <CrmApp />;
  }

  // Wait for candidate profile resolution before deciding onboarding vs home/dashboard
  if (user && user.role === 'candidate') {
    if (!profileResolved && profileLoading) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-navy-950 flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Verifying your profile...
            </p>
          </div>
        </div>
      );
    }

    if (profileError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-navy-950 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-2xl p-6 shadow-lg text-center space-y-4">
            <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
              Unable to Verify Profile
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {profileError}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fetchCandidateProfile && fetchCandidateProfile({ force: true })}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-navy-950 text-xs font-bold cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => logout && logout()}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-navy-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (profileResolved && !user.profileCompleted && onboardingRequired) {
      return <CandidateOnboardingWizard />;
    }
  }

  const isCandidatePortalRoute = (
    activeTab === 'candidates' ||
    activeTab === 'candidate-dashboard' ||
    activeTab === 'candidate-portal' ||
    (typeof window !== 'undefined' && (
      window.location.pathname.replace(/^\/+|\/+$/g, '') === 'candidates' ||
      window.location.pathname.replace(/^\/+|\/+$/g, '') === 'candidate-dashboard' ||
      window.location.pathname.replace(/^\/+|\/+$/g, '') === 'candidate-portal' ||
      window.location.hash === '#candidates' ||
      window.location.hash === '#candidate-dashboard' ||
      window.location.hash === '#candidate-portal'
    ))
  ) && user && user.role === 'candidate';

  if (isCandidatePortalRoute) {
    return (
      <div className="h-screen h-[100dvh] max-h-screen overflow-hidden bg-[#F8F9FA] dark:bg-[#070c1e] font-sans selection:bg-gold-500 selection:text-white">
        <CandidatePortal />
        <AIResumeAnalyzerModal />
        <ResumeBuilderModal />
      </div>
    );
  }

  const isStudentAcademyPage = Boolean(
    activeTab && (
      activeTab === 'education-school-academy' ||
      activeTab === 'school-academy' ||
      activeTab === 'student-academy' ||
      activeTab === 'education-student-academy' ||
      activeTab === 'education/school-academy' ||
      activeTab === 'education/student-academy' ||
      activeTab === 'academy-for-school-students' ||
      activeTab === 'education/academy-for-school-students' ||
      activeTab.includes('school-academy') ||
      activeTab.includes('student-academy') ||
      activeTab.includes('academy-for-school-students')
    )
  );

  const isCareerGuidancePage = Boolean(
    activeTab && (
      activeTab === 'education-school-career' ||
      activeTab === 'school-career' ||
      activeTab === 'education/school-career' ||
      activeTab === 'education-career-guidance' ||
      activeTab === 'career-guidance' ||
      activeTab === 'education/career-guidance' ||
      activeTab === 'school-student-career-guidance' ||
      activeTab === 'education-school-student-career-guidance' ||
      activeTab === 'education/school-student-career-guidance' ||
      activeTab.includes('school-career') ||
      activeTab.includes('career-guidance') ||
      activeTab.includes('school-student-career-guidance')
    )
  );

  const isJobsPage = Boolean(
    activeTab && (
      activeTab === 'jobs' ||
      activeTab === 'job' ||
      activeTab === 'careers' ||
      activeTab === 'vacancies' ||
      activeTab.startsWith('jobs/') ||
      activeTab.startsWith('job/')
    )
  ) || (typeof window !== 'undefined' && (
    window.location.pathname.replace(/^\/+|\/+$/g, '') === 'jobs' ||
    window.location.pathname.replace(/^\/+|\/+$/g, '').startsWith('jobs/') ||
    window.location.hash.replace(/^#/, '').split('?')[0] === 'jobs' ||
    window.location.hash.replace(/^#/, '').split('?')[0] === 'job' ||
    window.location.hash.replace(/^#/, '').split('?')[0] === 'careers' ||
    window.location.hash.replace(/^#/, '').split('?')[0] === 'vacancies'
  ));

  const renderCurrentPage = () => {
    // Dedicated Academic & Education Advisory Routes
    if (activeTab === 'education') {
      return <EducationDirectory />;
    }
    if (
      activeTab === 'education-intl-consult' ||
      activeTab === 'international-consulting' ||
      activeTab === 'education/international-consulting' ||
      activeTab === 'education/intl-consult'
    ) {
      return <InternationalConsultingPage />;
    }
    if (
      activeTab === 'education-intl-adm' ||
      activeTab === 'intl-adm' ||
      activeTab === 'international-admissions' ||
      activeTab === 'education/international-admissions' ||
      activeTab === 'education/intl-adm'
    ) {
      return <InternationalAdmissionsPage />;
    }
    if (
      activeTab === 'education-college-adm' ||
      activeTab === 'education-college-admission' ||
      activeTab === 'college-adm' ||
      activeTab === 'college-admission' ||
      activeTab === 'college-admission-assistance' ||
      activeTab === 'education/college-admission-assistance' ||
      activeTab === 'education/college-adm'
    ) {
      return <CollegeAdmissionsPage />;
    }
    if (
      activeTab === 'education-exec-seminars-lang' ||
      activeTab === 'seminars-and-language' ||
      activeTab === 'education/seminars-and-language' ||
      activeTab === 'education/executive-seminars-and-language-test-preparation' ||
      activeTab === 'executive-seminars-and-language-test-preparation'
    ) {
      return <SeminarsAndLanguagePage />;
    }
    if (activeTab && (activeTab.startsWith('education-') || activeTab.startsWith('education/'))) {
      const baseTab = activeTab.split('?')[0];
      const raw = baseTab.replace(/^education[-/]/, '');
      if (raw === 'intl-consult' || raw === 'international-consulting') {
        return <InternationalConsultingPage />;
      }
      if (raw === 'intl-adm' || raw === 'international-admissions') {
        return <InternationalAdmissionsPage />;
      }
      if (raw === 'college-adm' || raw === 'college-admission' || raw === 'college-admission-assistance') {
        return <CollegeAdmissionsPage />;
      }
      if (raw === 'school-academy' || raw === 'academy-for-school-students' || raw === 'student-academy') {
        return <EducationServiceDetail serviceId="school-academy" />;
      }
      if (
        raw === 'exec-seminars-lang' ||
        raw === 'seminars-and-language' ||
        raw === 'executive-seminars-and-language-test-preparation'
      ) {
        return <SeminarsAndLanguagePage />;
      }
      const srv = getEducationServiceBySlug(raw) || getEducationServiceById(raw);
      if (srv) {
        return <EducationServiceDetail serviceId={srv.id} />;
      }
      return <EducationServiceDetail serviceId={raw} />;
    }

    switch (activeTab) {
      case 'school-academy':
      case 'student-academy':
        return <EducationServiceDetail serviceId="school-academy" />;
      case 'erp':
        return <ErpApp />;
      case 'crm':
        return <CrmApp />;
      case 'about':
        return <AboutUs />;
      case 'services':
        return <Services />;
      case 'industries':
        return <Industries />;
      case 'jobs':
        return <JobsPage />;
      case 'employers':
        return <EmployerPortal />;
      case 'candidates':
      case 'candidate-dashboard':
      case 'candidate-portal':
      case 'candidate':
        return <CandidatePortal />;
      case 'login':
        return (
          <div className="py-12 px-4 bg-slate-50/50 dark:bg-navy-950/50 min-h-[70vh] flex items-center justify-center">
            <UnifiedAuth defaultMode="login" defaultRole="candidate" />
          </div>
        );
      case 'register':
        return (
          <div className="py-12 px-4 bg-slate-50/50 dark:bg-navy-950/50 min-h-[70vh] flex items-center justify-center">
            <UnifiedAuth defaultMode="register" defaultRole="candidate" />
          </div>
        );
      case 'auth':
        return (
          <div className="py-12 px-4 bg-slate-50/50 dark:bg-navy-950/50 min-h-[70vh] flex items-center justify-center">
            <UnifiedAuth defaultMode="login" defaultRole="candidate" />
          </div>
        );
      case 'visa-verification':
      case 'visa-and-verification':
      case 'visa':
      case 'verification':
      case 'visa-eligibility':
      case 'background-verification':
        if (!user) {
          return (
            <div className="relative">
              <div className="pointer-events-none select-none opacity-60 blur-[2px]">
                <VisaAndVerificationPage />
              </div>
              {activeModal !== 'auth' && (
                <div className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
                  <div className="bg-white dark:bg-navy-900 border border-gold-500/40 rounded-2xl px-5 py-3.5 shadow-2xl flex flex-wrap items-center gap-3">
                    <span className="text-xs sm:text-sm font-bold text-navy-950 dark:text-white">
                      Register or sign in to create your dashboard &amp; apply for Visa &amp; Verification.
                    </span>
                    <button
                      type="button"
                      onClick={() => openAuthModal('register', 'candidate', 'visa-verification')}
                      className="px-4 py-2 bg-gold-shimmer text-navy-950 font-extrabold text-xs rounded-xl shadow-gold-glow cursor-pointer"
                    >
                      Create Candidate Account
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        }
        return <VisaAndVerificationPage />;
      case 'report-issue':
      case 'legal/report-issue':
      case 'contact':
        return <ContactUsPage />;
      case 'legal-privacy':
      case 'legal/privacy-policy':
      case 'privacy-policy':
      case 'privacy':
        return <PrivacyPolicyPage />;
      case 'legal-terms':
      case 'legal/terms-of-use':
      case 'terms-of-use':
      case 'terms':
        return <TermsOfUsePage />;
      case 'legal-cookie':
      case 'legal/cookie-policy':
      case 'cookie-policy':
      case 'cookies':
        return <CookiePolicyPage />;
      case 'legal-refund':
      case 'legal/refund-policy':
      case 'refund-policy':
      case 'refunds':
        return <RefundPolicyPage />;
      case 'legal-consent':
      case 'legal/candidate-consent':
      case 'candidate-consent':
        return <CandidateConsentPage />;
      case 'fraud-awareness':
      case 'zero-placement-fees':
      case 'zero-fees':
        return <FraudAwarenessPage />;
      case 'study-abroad':
        return <EducationDirectory />;
      case 'social':
      case 'social-media':
        return <SocialMediaPage initialChannel="linkedin" />;
      case 'social-linkedin':
      case 'linkedin':
        return <SocialMediaPage initialChannel="linkedin" />;
      case 'social-instagram':
      case 'instagram':
        return <SocialMediaPage initialChannel="instagram" />;
      case 'social-twitter':
      case 'twitter':
        return <SocialMediaPage initialChannel="twitter" />;
      case 'social-facebook':
      case 'facebook':
        return <SocialMediaPage initialChannel="facebook" />;
      case 'profile-setup':
      case 'home':
      case '':
      case undefined:
      case null:
        return <Home />;
      default:
        return <NotFound />;
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-navy-950 flex flex-col justify-between selection:bg-gold-500 selection:text-white">
      <Navbar />
      
      <main className={`flex-grow bg-white dark:bg-navy-950 ${isJobsPage ? 'pb-2' : 'pb-6 sm:pb-8'}`}>
        {renderCurrentPage()}
      </main>

      <Footer hideNewsletter={isCareerGuidancePage || isStudentAcademyPage} />

      {/* Global Interactive Modals & Floating Widgets */}
      <UnifiedAuthModal />
      <EducationEnquiryModal
        isOpen={activeModal === 'education-enquiry'}
        onClose={() => setActiveModal(null)}
        preselectedServiceId={selectedServiceId}
      />
      <AIResumeAnalyzerModal />
      <PaymentGatewayModal />
      <ResumeBuilderModal />
      {!isJobsPage && activeTab !== 'candidates' && activeTab !== 'employers' && <AIChatbotDrawer />}
      {!isJobsPage && activeTab !== 'candidates' && activeTab !== 'employers' && <FloatingWhatsApp />}
      <CookieConsent />
    </div>
  );
}
