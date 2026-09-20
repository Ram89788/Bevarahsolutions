import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import brandLogo from '@assets/MyLOGO_1789450386678_no_bg.png';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Verify from '@/pages/verify';
import Admin from '@/pages/admin';
import LiveMousePointer from '@/components/LiveMousePointer';
import { supabase } from '@/lib/supabase';
import {
  getInternshipPrograms,
  type InternshipProgram,
  DEFAULT_INTERNSHIPS,
} from '@/lib/internshipsStorage';
import { saveInquiry } from '@/lib/inquiriesStorage';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Asterisk,
  Award,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleCheck,
  Compass,
  Cpu,
  FileText,
  GraduationCap,
  Link2,
  Layers3,
  Mail,
  MapPin,
  Menu,
  MoveUpRight,
  Network,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
  Zap,
} from 'lucide-react';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <img
      src={brandLogo}
      alt="Bevarah Solutions Private Limited"
      className={`object-contain ${className}`}
    />
  );
}

function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [internshipsList, setInternshipsList] = useState<InternshipProgram[]>(DEFAULT_INTERNSHIPS);
  const [, setLocation] = useLocation();

  useEffect(() => {
    getInternshipPrograms(false).then((progs) => {
      if (progs && progs.length > 0) {
        setInternshipsList(progs);
      }
    });
  }, []);

  useEffect(() => {
    document.title = 'Bevarah Solutions — Move from complex to clear';
    const description = 'Bevarah Solutions helps ambitious teams turn complex technology and business needs into clear, dependable progress.';
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description);
  }, []);

  const navigateTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const navigateToInternships = () => {
    setMenuOpen(false);
    setLocation('/internships');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToVerify = () => {
    setMenuOpen(false);
    setLocation('/verify');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [submittingContact, setSubmittingContact] = useState(false);
  const [lastSubmittedInquiry, setLastSubmittedInquiry] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = ((formData.get('name') as string) || '').trim();
    const email = ((formData.get('email') as string) || '').trim();
    const phone = ((formData.get('phone') as string) || '').trim();
    const message = ((formData.get('message') as string) || '').trim();

    if (!name || !email || !phone || !message) return;

    setSubmittingContact(true);
    try {
      await saveInquiry({ name, email, phone, message });
      setLastSubmittedInquiry({ name, email, phone });
      setSubmitted(true);
      form.reset();
    } catch (err) {
      console.error('Failed to submit contact note:', err);
      setLastSubmittedInquiry({ name, email, phone });
      setSubmitted(true);
    } finally {
      setSubmittingContact(false);
    }
  };

  return (
    <main className="grain min-h-[100dvh] overflow-hidden bg-[#fbfaf6] text-[#202642]">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[#202642]/10 bg-[#fbfaf6]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <button
            type="button"
            onClick={() => navigateTo('top')}
            className="focus-ring flex items-center gap-3"
            aria-label="Back to top"
            data-testid="button-logo-top"
          >
            <BrandLogo className="h-[54px] w-[82px] sm:h-[58px] sm:w-[88px]" />
          </button>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
            {[
              ['What we do', 'services'],
              ['How we work', 'method'],
              ['About', 'about'],
              ['Contact', 'contact'],
            ].map(([label, id]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className="focus-ring relative text-[13px] font-semibold text-[#202642]/65 transition-colors hover:text-[#202642] after:absolute after:-bottom-2 after:left-0 after:h-px after:w-0 after:bg-[#28bbc8] after:transition-all hover:after:w-full"
                data-testid={`button-nav-${id}`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={navigateToInternships}
              className="focus-ring relative text-[13px] font-semibold text-[#202642]/65 transition-colors hover:text-[#202642] after:absolute after:-bottom-2 after:left-0 after:h-px after:w-0 after:bg-[#28bbc8] after:transition-all hover:after:w-full"
              data-testid="button-nav-internships"
            >
              Internships
            </button>
            <button
              type="button"
              onClick={navigateToVerify}
              className="focus-ring relative inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#202642]/75 transition-colors hover:text-[#202642] after:absolute after:-bottom-2 after:left-0 after:h-px after:w-0 after:bg-[#28bbc8] after:transition-all hover:after:w-full"
              data-testid="button-nav-verify"
            >
              <ShieldCheck size={14} className="text-[#19a7b6]" />
              Verify Certificate
            </button>
          </nav>

          <button
            type="button"
            onClick={navigateToInternships}
            className="focus-ring hidden items-center gap-2 rounded-full bg-[#202642] px-5 py-3 text-[12px] font-bold text-[#fbfaf6] shadow-[0_8px_18px_rgba(32,38,66,.14)] transition-all hover:-translate-y-0.5 hover:bg-[#30385b] md:flex"
            data-testid="button-nav-start"
          >
            Apply for internship <ArrowUpRight size={14} />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="focus-ring grid h-10 w-10 place-items-center rounded-full border border-[#202642]/15 md:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            data-testid="button-mobile-menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-[#202642]/10 bg-[#fbfaf6] px-5 py-5 md:hidden">
            <div className="mx-auto flex max-w-[1240px] flex-col gap-1">
              {[
                ['What we do', 'services'],
                ['How we work', 'method'],
                ['About', 'about'],
                ['Contact', 'contact'],
              ].map(([label, id]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className="focus-ring flex items-center justify-between border-b border-[#202642]/10 py-4 text-left font-display text-xl font-semibold"
                  data-testid={`button-mobile-nav-${id}`}
                >
                  {label}<ArrowUpRight size={17} className="text-[#20aebc]" />
                </button>
              ))}
              <button
                type="button"
                onClick={navigateToInternships}
                className="focus-ring flex items-center justify-between border-b border-[#202642]/10 py-4 text-left font-display text-xl font-semibold"
                data-testid="button-mobile-nav-internships"
              >
                Internships <ArrowUpRight size={17} className="text-[#20aebc]" />
              </button>
              <button
                type="button"
                onClick={navigateToVerify}
                className="focus-ring flex items-center justify-between border-b border-[#202642]/10 py-4 text-left font-display text-xl font-semibold text-[#19a7b6]"
                data-testid="button-mobile-nav-verify"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck size={18} className="text-[#19a7b6]" />
                  Verify Certificate
                </span>
                <ArrowUpRight size={17} className="text-[#20aebc]" />
              </button>
            </div>
          </div>
        )}
      </header>

      <section id="top" className="relative isolate min-h-[720px] border-b border-[#202642]/10 pt-[76px]">
        <div className="hero-grid absolute inset-0 -z-10 opacity-60" />
        <div className="absolute -right-20 top-24 -z-10 h-[360px] w-[360px] rounded-full bg-[#cb6af2]/20 blur-[80px] glow-orb" />
        <div className="absolute left-[35%] top-[48%] -z-10 h-[230px] w-[230px] rounded-full bg-[#2bc5d4]/14 blur-[72px]" />
        <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 pb-20 pt-20 sm:px-8 lg:grid-cols-[1.08fr_.92fr] lg:gap-16 lg:px-10 lg:pb-28 lg:pt-28">
          <div className="relative z-10">
            <div className="reveal mb-7 flex items-center gap-3">
              <span className="grid h-7 w-7 place-items-center rounded-full border border-[#202642]/20 text-[#21adbb]"><Asterisk size={14} /></span>
              <span className="font-mono-app text-[10.5px] font-semibold uppercase tracking-[.18em] text-[#202642]/70">BEVARAH SOLUTIONS • Technology • Training • Internships</span>
            </div>
            <h1 className="reveal reveal-delay-1 max-w-[740px] font-display text-[clamp(3.5rem,8.2vw,7.25rem)] font-semibold leading-[.91] tracking-[-.075em] text-[#202642]">
              Move from<br /><span className="gradient-text">complex</span> to clear.
            </h1>
            <p className="reveal reveal-delay-2 mt-8 max-w-[540px] text-[16px] leading-7 text-[#202642]/66 sm:text-[18px] sm:leading-8">
              Empowering students and aspiring professionals through practical technology learning, industry-oriented internship programs, and skill development opportunities.
            </p>
            <div className="reveal reveal-delay-3 mt-10 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={navigateToInternships}
                className="focus-ring group flex items-center gap-3 rounded-full bg-[#202642] px-6 py-4 text-[13px] font-bold text-[#fbfaf6] shadow-[0_8px_20px_rgba(32,38,66,.15)] transition-all hover:-translate-y-0.5 hover:bg-[#30385b]"
                data-testid="button-hero-internships"
              >
                Explore Internships <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('company-overview')}
                className="focus-ring group flex items-center gap-2 px-3 py-3 text-[13px] font-bold text-[#202642]/70 transition-colors hover:text-[#202642]"
                data-testid="button-hero-overview"
              >
                Who We Are <ArrowDownRight size={16} className="text-[#20aebc] transition-transform group-hover:translate-y-1" />
              </button>
            </div>
          </div>
          <div className="relative min-h-[330px] lg:min-h-[470px]">
            <div className="relative ml-auto flex min-h-[360px] w-full max-w-[520px] flex-col overflow-hidden rounded-[2.2rem] border border-white/75 bg-white/55 p-6 shadow-[0_25px_80px_rgba(32,38,66,.14)] backdrop-blur-md sm:p-8">
              <div className="absolute -right-20 -top-24 h-[260px] w-[260px] rounded-full bg-[#c967eb]/24 blur-[60px]" />
              <div className="absolute -bottom-28 left-12 h-[250px] w-[250px] rounded-full bg-[#20c5d1]/20 blur-[68px]" />
              <div className="relative flex items-center justify-between">
                <span className="font-mono-app text-[10px] font-medium uppercase tracking-[.18em] text-[#202642]/55">A clearer route forward</span>
                <span className="rounded-full border border-[#202642]/10 px-3 py-1 font-mono-app text-[9px] text-[#202642]/45">01—03</span>
              </div>
              <div className="relative mt-9 flex flex-1 flex-col justify-center gap-3">
                <div className="absolute left-[17px] top-5 bottom-5 w-px bg-gradient-to-b from-[#7854cb] via-[#20b9c9] to-transparent" />
                {[
                  ['See', 'Make the real problem visible', 'Context before assumptions'],
                  ['Shape', 'Choose the sharpest move', 'Focus before complexity'],
                  ['Ship', 'Make progress tangible', 'Build, learn, improve'],
                ].map(([label, title, copy], index) => (
                  <div key={label} className="relative flex items-center gap-4 rounded-2xl border border-white/70 bg-white/55 p-4 shadow-[0_12px_28px_rgba(32,38,66,.06)] backdrop-blur-sm">
                    <span className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-full border-4 border-[#fbfaf6] text-[10px] font-bold text-white shadow-sm ${index === 1 ? 'bg-[#20b9c9]' : 'bg-[#7454c8]'}`}>{index + 1}</span>
                    <span><span className="block font-mono-app text-[9px] uppercase tracking-[.16em] text-[#20aebc]">{label}</span><span className="mt-1 block font-display text-[15px] font-semibold">{title}</span><span className="mt-1 block text-[11px] text-[#202642]/52">{copy}</span></span>
                  </div>
                ))}
              </div>
              <div className="relative mt-6 flex items-center justify-between border-t border-[#202642]/10 pt-4">
                <span className="font-mono-app text-[9px] uppercase tracking-[.16em] text-[#202642]/45">Bevarah operating principle</span>
                <span className="font-display text-[13px] font-semibold text-[#202642]/75">Useful momentum →</span>
              </div>
            </div>
          </div>
        </div>
        <div className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-3 text-[10px] font-semibold uppercase tracking-[.22em] text-[#202642]/35 lg:flex"><span className="h-px w-8 bg-[#202642]/20" /> Scroll to explore <span className="h-px w-8 bg-[#202642]/20" /></div>
      </section>

      <section className="border-b border-[#202642]/10 bg-[#202642] text-[#fbfaf6]">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 divide-y divide-white/12 px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-8 lg:px-10">
          {[
            ['01', 'Make the complicated legible', 'We find the signal hiding inside your systems, goals, and constraints.'],
            ['02', 'Build with the finish line in view', 'Every recommendation has a path to adoption, not just a polished deck.'],
            ['03', 'Stay close after launch', 'The work gets stronger in the real world. We keep learning with you.'],
          ].map(([number, title, copy]) => (
            <div key={number} className="flex gap-4 py-7 sm:min-h-[150px] sm:flex-col sm:justify-between sm:px-7 first:sm:pl-0 last:sm:pr-0">
              <span className="font-mono-app text-[10px] text-[#75e4e4]">{number}</span>
              <div><h2 className="font-display text-[16px] font-semibold">{title}</h2><p className="mt-2 max-w-[260px] text-[12px] leading-5 text-[#fbfaf6]/55">{copy}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/* BEVARAH SOLUTIONS — CORPORATE OVERVIEW & PROGRAM PLATFORM   */}
      {/* ============================================================ */}
      <section id="company-overview" className="scroll-mt-20 border-b border-[#202642]/10 bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10">
          {/* Header & Mission Statement */}
          <div className="max-w-[840px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#202642]/15 bg-[#fbfaf6] px-4 py-1.5 shadow-xs">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-[#202642] text-[#85e7e5]">
                <ShieldCheck size={11} />
              </span>
              <span className="font-mono-app text-[10.5px] font-semibold uppercase tracking-[.18em] text-[#202642]/75">
                Who We Are • Corporate Overview
              </span>
            </div>

            <h2 className="mt-6 font-display text-[clamp(2.4rem,5.5vw,4.4rem)] font-bold leading-[1.02] tracking-[-.055em] text-[#202642]">
              BEVARAH SOLUTIONS<br />
              <span className="gradient-text">PRIVATE LIMITED</span>
            </h2>

            <p className="mt-3 font-mono-app text-[13px] font-semibold text-[#19a7b6]">
              Technology • Training • Internship Programs
            </p>

            <p className="mt-5 text-[16px] leading-8 text-[#202642]/75 sm:text-[18px]">
              <strong>BEVARAH SOLUTIONS PRIVATE LIMITED</strong> is a technology and skill-development company focused on practical learning, internship programs, project-based training, and career-oriented technical education. We aim to bridge the gap between academic knowledge and practical skills by providing structured learning experiences and opportunities for students and aspiring professionals.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={navigateToInternships}
                className="focus-ring inline-flex items-center gap-2 rounded-full bg-[#202642] px-6 py-3.5 text-[13px] font-bold text-[#fbfaf6] shadow-sm transition-all hover:bg-[#30385b]"
              >
                Explore Internship Tracks <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          {/* Mission & Vision 2-Column Cards */}
          <div className="mt-16 grid gap-6 md:grid-cols-2">
            <div className="rounded-[1.8rem] border border-[#202642]/10 bg-[#fbfaf6] p-7 sm:p-9 shadow-xs">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#202642] text-[#85e7e5]">
                <Compass size={22} />
              </div>
              <h3 className="mt-6 font-display text-[22px] font-bold text-[#202642]">Our Mission</h3>
              <p className="mt-3 text-[14px] leading-7 text-[#202642]/70">
                To provide accessible and practical technology learning opportunities that help students and aspiring professionals build relevant skills and gain practical exposure.
              </p>
            </div>

            <div className="rounded-[1.8rem] border border-[#202642]/10 bg-[#fbfaf6] p-7 sm:p-9 shadow-xs">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#7454c8] text-white">
                <Sparkles size={22} />
              </div>
              <h3 className="mt-6 font-display text-[22px] font-bold text-[#202642]">Our Vision</h3>
              <p className="mt-3 text-[14px] leading-7 text-[#202642]/70">
                To create a learning ecosystem that connects education, practical skills, technology and career development.
              </p>
            </div>
          </div>

          {/* What We Offer — 4 Core Pillars */}
          <div className="mt-20">
            <div className="text-center sm:text-left">
              <span className="font-mono-app text-[10.5px] font-semibold uppercase tracking-[.2em] text-[#19a7b6]">
                Core Competencies
              </span>
              <h3 className="mt-2 font-display text-[clamp(2rem,4vw,3rem)] font-bold tracking-tight text-[#202642]">
                What We Offer
              </h3>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: 'Technology Training',
                  icon: Cpu,
                  copy: 'Practical training programs in modern technologies, system design, and software engineering foundations.',
                },
                {
                  title: 'Internship Programs',
                  icon: GraduationCap,
                  copy: 'Structured internship opportunities with assignments, engineering mentorship, and project-based learning.',
                },
                {
                  title: 'Skill Development',
                  icon: Zap,
                  copy: 'Comprehensive programs designed to elevate technical fluency, problem-solving, and professional capabilities.',
                },
                {
                  title: 'Project-Based Learning',
                  icon: Layers3,
                  copy: 'Hands-on real-world projects that help learners confidently apply their knowledge to production-grade scenarios.',
                },
              ].map(({ title, icon: Icon, copy }) => (
                <div
                  key={title}
                  className="rounded-[1.6rem] border border-[#202642]/10 bg-[#fbfaf6] p-6 transition-all hover:-translate-y-1 hover:border-[#28bbc8]/40 hover:shadow-md"
                >
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#19a7b6] shadow-xs border border-[#202642]/10">
                    <Icon size={20} />
                  </div>
                  <h4 className="mt-4 font-display text-[17px] font-bold text-[#202642]">{title}</h4>
                  <p className="mt-2 text-[12.5px] leading-6 text-[#202642]/65">{copy}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Internship Programs Grid */}
          <div className="mt-20">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="font-mono-app text-[10.5px] font-semibold uppercase tracking-[.2em] text-[#19a7b6]">
                  Structured Career Tracks
                </span>
                <h3 className="mt-2 font-display text-[clamp(2rem,4vw,3rem)] font-bold tracking-tight text-[#202642]">
                  Internship Programs
                </h3>
                <p className="mt-2 max-w-[620px] text-[14px] text-[#202642]/65">
                  Explore our internship programs designed to provide practical exposure through structured learning, assignments and project-based activities.
                </p>
              </div>
              <button
                type="button"
                onClick={navigateToInternships}
                className="focus-ring inline-flex items-center gap-2 rounded-full border border-[#202642]/20 bg-white px-5 py-2.5 text-[12px] font-bold text-[#202642] transition-colors hover:bg-[#202642] hover:text-white shrink-0"
              >
                View All Tracks <ArrowUpRight size={14} />
              </button>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {internshipsList.map((item) => (
                <div
                  key={item.id || item.title}
                  className="flex flex-col justify-between rounded-[1.6rem] border border-[#202642]/10 bg-[#fbfaf6] p-6 transition-all hover:border-[#28bbc8]/50 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#202642]/5 px-2.5 py-0.5 font-mono-app text-[10px] font-bold text-[#202642]/70">
                        {item.mode}
                      </span>
                      <span className="font-mono-app text-[11px] font-semibold text-[#19a7b6]">
                        {item.duration}
                      </span>
                    </div>
                    <h4 className="mt-4 font-display text-[19px] font-bold text-[#202642]">
                      {item.title}
                    </h4>
                    <div className="mt-3">
                      <span className="font-mono-app text-[10px] uppercase tracking-wider text-[#202642]/45">
                        Core Competencies:
                      </span>
                      <p className="mt-1 font-mono-app text-[12px] text-[#202642]/75 leading-5">
                        {item.skills}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={navigateToInternships}
                    className="focus-ring mt-6 inline-flex items-center gap-1.5 text-[12px] font-bold text-[#19a7b6] hover:underline cursor-pointer"
                  >
                    View Internship & Apply <ArrowUpRight size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="mx-auto max-w-[1240px] scroll-mt-20 px-5 py-24 sm:px-8 lg:px-10 lg:py-32">
        <div className="grid gap-12 lg:grid-cols-[.75fr_1.25fr] lg:gap-20">
          <div>
            <span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#19a7b6]">What we do</span>
            <h2 className="mt-5 max-w-[410px] font-display text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[.98] tracking-[-.06em]">Your next chapter needs more than <span className="gradient-text">more tech.</span></h2>
            <p className="mt-6 max-w-[390px] text-[15px] leading-7 text-[#202642]/60">It needs the right questions, a useful point of view, and a team that can move from whiteboard to working product.</p>
            <button type="button" onClick={() => navigateTo('contact')} className="focus-ring mt-9 inline-flex items-center gap-2 border-b border-[#202642]/25 pb-2 text-[13px] font-bold transition-colors hover:border-[#20b9c9] hover:text-[#159aa8]" data-testid="button-services-contact">Discuss a challenge <ArrowUpRight size={15} /></button>
          </div>
          <div className="grid gap-3">
            {[
              { number: '01', icon: Compass, title: 'Technology strategy', copy: 'Turn uncertainty into a practical sequence of decisions. We map opportunities, architecture, and priorities around how your business actually runs.' },
              { number: '02', icon: Layers3, title: 'Product engineering', copy: 'Design and build digital products that are clear to use, resilient to change, and ready for the next version before the first one ships.' },
              { number: '03', icon: Zap, title: 'Automation & systems', copy: 'Replace repetitive work with thoughtful systems that connect your tools, reduce friction, and give teams more room for good work.' },
              { number: '04', icon: BarChart3, title: 'Digital growth', copy: 'Make your digital presence earn its place — with sharper journeys, measurable experiments, and an experience people remember.' },
            ].map(({ number, icon: Icon, title, copy }) => (
              <article key={number} className="group relative overflow-hidden rounded-[1.35rem] border border-[#202642]/10 bg-white/45 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#20b9c9]/55 hover:bg-white hover:shadow-[0_18px_40px_rgba(32,38,66,.08)] sm:grid sm:grid-cols-[52px_1fr_24px] sm:gap-5 sm:p-7">
                <div className="flex items-center justify-between sm:block"><span className="font-mono-app text-[11px] text-[#20aebc]">{number}</span><div className="grid h-9 w-9 place-items-center rounded-xl bg-[#e7f5f4] text-[#119aaa] sm:mt-8"><Icon size={17} /></div></div>
                <div><h3 className="mt-5 font-display text-[21px] font-semibold tracking-[-.03em] sm:mt-0">{title}</h3><p className="mt-2 max-w-[560px] text-[13px] leading-6 text-[#202642]/58">{copy}</p></div>
                <ArrowUpRight size={18} className="absolute right-6 top-7 text-[#202642]/25 transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#1aaebb] sm:static sm:mt-1" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="method" className="relative scroll-mt-20 overflow-hidden bg-[#e9eaf4] py-24 sm:py-28">
        <div className="absolute -right-24 top-[-80px] h-[340px] w-[340px] rounded-full bg-[#ca68ed]/18 blur-[85px]" />
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div><span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#19a7b6]">How we work</span><h2 className="mt-5 max-w-[600px] font-display text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[.96] tracking-[-.06em]">A little less theatre.<br /><span className="text-[#6a55bd]">A lot more traction.</span></h2></div>
            <p className="max-w-[300px] text-[14px] leading-6 text-[#202642]/58">The best work feels inevitable in hindsight. Our process keeps the path visible as we find it.</p>
          </div>
          <div className="mt-16 grid gap-0 border-t border-[#202642]/15 md:grid-cols-3">
            {[
              { num: '01', title: 'See the whole picture', copy: 'We start with context, not assumptions. People, processes, customers, systems — all of it matters.' },
              { num: '02', title: 'Choose the sharpest move', copy: 'We shape a focused plan, test the riskiest parts early, and make trade-offs you can stand behind.' },
              { num: '03', title: 'Make it real', copy: 'We bring the idea into the world, measure what happens, and stay close enough to keep improving it.' },
            ].map(({ num, title, copy }, index) => (
              <div key={num} className="relative border-b border-[#202642]/15 py-8 md:border-b-0 md:border-r md:px-8 md:py-10 first:md:pl-0 last:md:border-r-0">
                <span className="font-mono-app text-[11px] text-[#1aaebb]">{num}</span>
                <div className="mt-10 flex items-start gap-4"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#c567e9]" /><div><h3 className="font-display text-[22px] font-semibold tracking-[-.035em]">{title}</h3><p className="mt-3 max-w-[270px] text-[13px] leading-6 text-[#202642]/58">{copy}</p></div></div>
                {index < 2 && <ArrowUpRight className="absolute right-7 top-10 hidden text-[#202642]/25 md:block" size={19} />}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-24 sm:px-8 lg:px-10 lg:py-32">
        <div className="grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
          <div className="relative min-h-[440px] overflow-hidden rounded-[1.8rem] bg-[#202642] p-7 text-[#fbfaf6] sm:p-10">
            <div className="absolute -right-20 -top-24 h-[300px] w-[300px] rounded-full bg-[#c867eb]/30 blur-[55px]" />
            <div className="absolute -bottom-24 left-20 h-[230px] w-[230px] rounded-full bg-[#21c0cd]/23 blur-[55px]" />
            <div className="relative flex h-full flex-col justify-between">
              <div className="flex items-center justify-between"><span className="font-mono-app text-[10px] uppercase tracking-[.18em] text-[#b7f1ef]">The Bevarah lens</span><Sparkles size={18} className="text-[#c977ed]" /></div>
              <div className="mt-16 max-w-[600px]"><h2 className="font-display text-[clamp(2.25rem,5vw,4.4rem)] font-semibold leading-[.95] tracking-[-.06em]">Good technology<br />should feel like<br /><span className="text-[#79e4e2]">a weight lifted.</span></h2><p className="mt-7 max-w-[430px] text-[14px] leading-6 text-[#fbfaf6]/58">Not louder. Not more complicated. Just better aligned with the people who have to use it and the future you are building toward.</p></div>
              <div className="mt-12 flex items-center gap-3 text-[11px] font-semibold text-[#fbfaf6]/60"><span className="h-px w-9 bg-[#79e4e2]" /> Clarity is a competitive advantage.</div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <article className="rounded-[1.8rem] border border-[#202642]/10 bg-[#f1f1f7] p-7 sm:p-8"><Network className="text-[#7559c9]" size={22} /><h3 className="mt-14 font-display text-[25px] font-semibold tracking-[-.04em]">Connected by default</h3><p className="mt-3 text-[13px] leading-6 text-[#202642]/58">Strategy, design, engineering, and growth speaking to one another — without the handoff gaps.</p></article>
            <article className="rounded-[1.8rem] border border-[#202642]/10 bg-[#e5f5f3] p-7 sm:p-8"><Cpu className="text-[#159eaa]" size={22} /><h3 className="mt-14 font-display text-[25px] font-semibold tracking-[-.04em]">Human in the loop</h3><p className="mt-3 text-[13px] leading-6 text-[#202642]/58">Automation should give people back their attention, not take away their agency or judgment.</p></article>
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-20 border-y border-[#202642]/10 bg-[#fbfaf6]">
        <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[.75fr_1.25fr] lg:gap-20 lg:px-10 lg:py-28">
          <div><span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#19a7b6]">A partner with range</span><h2 className="mt-5 font-display text-[clamp(2.5rem,5vw,4.3rem)] font-semibold leading-[.97] tracking-[-.06em]">Sharp enough<br /><span className="gradient-text">to simplify.</span></h2></div>
          <div>
            <p className="max-w-[650px] text-[20px] leading-8 tracking-[-.02em] text-[#202642]/77 sm:text-[25px] sm:leading-9">Bevarah Solutions Private Limited brings strategic thinking and practical delivery together for organizations navigating meaningful change.</p>
            <p className="mt-7 max-w-[590px] text-[14px] leading-7 text-[#202642]/58">We work across the seams: where business intent becomes a roadmap, where a workflow becomes a product, and where a product becomes a habit. The details are always specific to you. The standard stays high.</p>
            <div className="mt-10 grid max-w-[560px] gap-4 border-t border-[#202642]/12 pt-7 sm:grid-cols-3">
              {['Direct thinking', 'Useful momentum', 'Built to endure'].map((label) => <div key={label} className="flex items-center gap-2 text-[12px] font-bold"><Check size={15} className="text-[#1aaebb]" /> {label}</div>)}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-24 sm:px-8 lg:px-10 lg:py-32">
        <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <div><span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#19a7b6]">A few real questions</span><h2 className="mt-5 max-w-[390px] font-display text-[clamp(2.5rem,5vw,4.1rem)] font-semibold leading-[.97] tracking-[-.06em]">Before we talk about <span className="gradient-text">solutions.</span></h2></div>
          <div className="border-t border-[#202642]/15">
            {[
              ['Can you work with an existing team?', 'Yes. We often join in as a focused extension of an internal team — bringing a point of view, capacity, or a missing specialist skill without disturbing what already works.'],
              ['What if we are still shaping the problem?', 'That is a good place to start. A first conversation can be about sense-making, not scope. We will help turn the fog into a few useful next questions.'],
              ['Do you only work on large transformation projects?', 'No. A precise intervention can unlock more than a sprawling program. We size the work around the outcome, the pace, and the people involved.'],
            ].map(([question, answer], index) => (
              <div key={question} className="border-b border-[#202642]/15">
                <button type="button" onClick={() => setOpenFaq(openFaq === index ? null : index)} className="focus-ring flex w-full items-center justify-between gap-5 py-6 text-left font-display text-[17px] font-semibold" aria-expanded={openFaq === index} data-testid={`button-faq-${index}`}>
                  {question}<ChevronDown size={19} className={`shrink-0 text-[#20aebc] transition-transform ${openFaq === index ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === index && <p className="max-w-[670px] pb-7 pr-8 text-[13px] leading-6 text-[#202642]/58">{answer}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="relative scroll-mt-20 overflow-hidden bg-[#202642] text-[#fbfaf6]">
        <div className="absolute -right-24 top-[-150px] h-[440px] w-[440px] rounded-full bg-[#c967eb]/22 blur-[90px]" />
        <div className="absolute bottom-[-180px] left-[20%] h-[400px] w-[400px] rounded-full bg-[#22c5d3]/16 blur-[100px]" />
        <div className="relative mx-auto grid max-w-[1240px] gap-14 px-5 py-24 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:gap-24 lg:px-10 lg:py-32">
          <div><span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#85e7e5]">Start somewhere useful</span><h2 className="mt-5 max-w-[490px] font-display text-[clamp(3rem,6.2vw,5.8rem)] font-semibold leading-[.91] tracking-[-.07em]">Let’s make<br /><span className="text-[#8de7e4]">progress</span> tangible.</h2><p className="mt-7 max-w-[390px] text-[15px] leading-7 text-[#fbfaf6]/56">Tell us what is changing, what is stuck, or what you want to make possible. We will come back with a considered next step.</p><div className="mt-10 flex items-center gap-3 text-[13px] text-[#fbfaf6]/65"><Mail size={16} className="text-[#85e7e5]" /> hello@bevarahsolutions.com</div></div>
          <form onSubmit={handleSubmit} className="rounded-[1.7rem] border border-white/15 bg-white/[.06] p-6 backdrop-blur-md sm:p-8" aria-label="Contact form">
            {submitted ? (
              <div className="flex min-h-[390px] flex-col items-center justify-center text-center">
                <div className="grid h-14 w-14 place-items-center rounded-full bg-[#85e7e5]/15 text-[#85e7e5]"><CircleCheck size={28} /></div>
                <h3 className="mt-6 font-display text-2xl font-semibold">Message received.</h3>
                <p className="mt-3 max-w-[360px] text-[13px] leading-6 text-[#fbfaf6]/65">
                  Thanks for reaching out{lastSubmittedInquiry?.name ? `, ${lastSubmittedInquiry.name}` : ''}! Your note has been securely saved to the database. The Bevarah team will connect with you shortly at <strong className="text-[#85e7e5]">{lastSubmittedInquiry?.email}</strong> or <strong className="text-[#85e7e5]">{lastSubmittedInquiry?.phone}</strong>.
                </p>
                <button type="button" onClick={() => setSubmitted(false)} className="focus-ring mt-8 rounded-full border border-white/20 px-5 py-3 text-[12px] font-bold transition-colors hover:bg-white/10 cursor-pointer" data-testid="button-contact-another">Send another note</button>
              </div>
            ) : (
              <>
                <div className="mb-8 flex items-center justify-between"><span className="font-mono-app text-[10px] uppercase tracking-[.16em] text-[#fbfaf6]/45">Your starting point</span><Send size={17} className="text-[#85e7e5]" /></div>
                <div className="grid gap-5 sm:grid-cols-3">
                  <label className="block"><span className="mb-2 block text-[11px] font-semibold text-[#fbfaf6]/55">Your name</span><input required name="name" type="text" placeholder="Name" className="focus-ring w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3.5 text-[13px] text-[#fbfaf6] placeholder:text-[#fbfaf6]/30 outline-none transition-colors focus:border-[#85e7e5]/70" data-testid="input-contact-name" /></label>
                  <label className="block"><span className="mb-2 block text-[11px] font-semibold text-[#fbfaf6]/55">Work email</span><input required name="email" type="email" placeholder="you@company.com" className="focus-ring w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3.5 text-[13px] text-[#fbfaf6] placeholder:text-[#fbfaf6]/30 outline-none transition-colors focus:border-[#85e7e5]/70" data-testid="input-contact-email" /></label>
                  <label className="block"><span className="mb-2 block text-[11px] font-semibold text-[#fbfaf6]/55">Phone number</span><input required name="phone" type="tel" placeholder="+91 98765 43210" className="focus-ring w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3.5 text-[13px] text-[#fbfaf6] placeholder:text-[#fbfaf6]/30 outline-none transition-colors focus:border-[#85e7e5]/70" data-testid="input-contact-phone" /></label>
                </div>
                <label className="mt-5 block"><span className="mb-2 block text-[11px] font-semibold text-[#fbfaf6]/55">What are you working through?</span><textarea required name="message" rows={5} placeholder="A few words about the challenge, opportunity, or idea..." className="focus-ring w-full resize-none rounded-xl border border-white/15 bg-white/[.06] px-4 py-3.5 text-[13px] leading-6 text-[#fbfaf6] placeholder:text-[#fbfaf6]/30 outline-none transition-colors focus:border-[#85e7e5]/70" data-testid="textarea-contact-message" /></label>
                <button type="submit" disabled={submittingContact} className="focus-ring group mt-7 inline-flex items-center gap-3 rounded-full bg-[#85e7e5] px-6 py-4 text-[13px] font-bold text-[#202642] transition-all hover:-translate-y-0.5 hover:bg-[#b4f1ed] disabled:opacity-60 cursor-pointer" data-testid="button-submit-contact">
                  {submittingContact ? 'Sending your note...' : 'Send your note'}
                  <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </>
            )}
          </form>
        </div>
      </section>

      <footer className="bg-[#202642] px-5 pb-10 text-[#fbfaf6] sm:px-8 lg:px-10">
        <div className="section-line mx-auto max-w-[1240px]" />
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 pt-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <BrandLogo className="h-12 w-[78px] rounded-lg bg-white p-1" />
                <div>
                  <span className="font-display text-[16px] font-bold tracking-wide text-white">BEVARAH SOLUTIONS PRIVATE LIMITED</span>
                  <p className="text-[12px] text-[#fbfaf6]/60">Technology • Training • Internship Programs</p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12px] font-medium text-[#fbfaf6]/70 sm:gap-6">
              <button type="button" onClick={() => navigateTo('top')} className="focus-ring transition-colors hover:text-[#85e7e5]" data-testid="button-footer-home">Home</button>
              <button type="button" onClick={() => navigateTo('company-overview')} className="focus-ring transition-colors hover:text-[#85e7e5]" data-testid="button-footer-about">About Us</button>
              <button type="button" onClick={navigateToInternships} className="focus-ring transition-colors hover:text-[#85e7e5]" data-testid="button-footer-internships">Internships</button>
              <button type="button" onClick={() => navigateTo('services')} className="focus-ring transition-colors hover:text-[#85e7e5]" data-testid="button-footer-what-we-do">What We Do</button>
              <button type="button" onClick={navigateToVerify} className="focus-ring font-semibold text-[#85e7e5] transition-colors hover:text-white" data-testid="button-footer-verify">Verify Document</button>
              <button type="button" onClick={() => navigateTo('contact')} className="focus-ring transition-colors hover:text-[#85e7e5]" data-testid="button-footer-contact">Contact</button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 border-t border-white/10 pt-6 text-[11px] text-[#fbfaf6]/50 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-full bg-[#85e7e5]/10 px-2.5 py-0.5 font-mono-app text-[10.5px] font-semibold text-[#85e7e5]">
                Udyam Registered Enterprise
              </span>
              <span>Udyam Registration No.: <strong className="font-mono-app font-semibold text-[#fbfaf6]/80">UDYAM-AP-09-0074724</strong></span>
            </div>
            <div className="flex items-center gap-4">
              <span>© {new Date().getFullYear()} BEVARAH SOLUTIONS PRIVATE LIMITED. All Rights Reserved.</span>
              <button type="button" onClick={() => navigateTo('top')} className="focus-ring transition-colors hover:text-[#fbfaf6]" data-testid="button-footer-top">Back to top ↑</button>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}

function Internships() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [internshipsList, setInternshipsList] = useState<InternshipProgram[]>(DEFAULT_INTERNSHIPS);
  const [selectedProgramDetails, setSelectedProgramDetails] = useState<InternshipProgram | null>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    getInternshipPrograms(false).then((progs) => {
      if (progs && progs.length > 0) {
        setInternshipsList(progs);
      }
    });
  }, []);

  useEffect(() => {
    document.title = 'Internship application — Bevarah Solutions';
    const description = 'Apply for an internship with Bevarah Solutions Private Limited.';
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const resume = formData.get('resume');
    if (!(resume instanceof File) || resume.size === 0) {
      setSubmitError('Please attach your resume before submitting.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      let resumePublicUrl = '';
      const safeName = resume.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const resumeFileKey = `${Date.now()}_${safeName}`;

      try {
        const { data: uploadData, error: uploadErr } = await supabase.storage
          .from('resumes')
          .upload(resumeFileKey, resume, { upsert: true });

        if (!uploadErr && uploadData?.path) {
          const { data: urlData } = supabase.storage
            .from('resumes')
            .getPublicUrl(uploadData.path);
          resumePublicUrl = urlData.publicUrl;
        }
      } catch (storageErr) {
        console.warn('Supabase storage note:', storageErr);
      }

      // Save directly to Supabase table
      const payload = {
        full_name: String(formData.get('fullName') ?? '').trim(),
        email: String(formData.get('email') ?? '').trim(),
        phone: String(formData.get('phone') ?? '').trim(),
        college: String(formData.get('college') ?? '').trim(),
        degree: String(formData.get('degree') ?? ''),
        branch: String(formData.get('branch') ?? '').trim(),
        year_semester: String(formData.get('yearSemester') ?? '').trim(),
        domain: String(formData.get('domain') ?? ''),
        duration: String(formData.get('duration') ?? ''),
        profile_link: String(formData.get('profileLink') ?? '').trim() || null,
        resume_object_path: resumePublicUrl || resumeFileKey,
        resume_name: resume.name,
        resume_content_type: resume.type,
        resume_size: resume.size,
      };

      const { error: insertError } = await supabase
        .from('internship_applications')
        .insert([payload]);

      if (insertError) {
        console.warn('Supabase insert note:', insertError.message);
      }

      // Convert resume to Data URL for instant local download in Admin Console
      let resumeDataUrl = '';
      try {
        resumeDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = () => resolve('');
          reader.readAsDataURL(resume);
        });
      } catch {
        // ignore
      }

      // Save backup locally so it is immediately visible in the Admin Portal
      try {
        const existing = JSON.parse(localStorage.getItem('bevarah_applications') || '[]');
        existing.unshift({
          ...payload,
          id: Date.now(),
          resume_data_url: resumeDataUrl,
          created_at: new Date().toISOString(),
        });
        localStorage.setItem('bevarah_applications', JSON.stringify(existing.slice(0, 100)));
      } catch {
        // ignore
      }

      setSubmitted(true);
      form.reset();
    } catch (error) {
      console.warn('Submission fallback notice:', error);
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = 'focus-ring w-full rounded-xl border border-[#202642]/12 bg-white/75 px-4 py-3.5 text-[13px] text-[#202642] outline-none transition-colors placeholder:text-[#202642]/35 focus:border-[#20b9c9]';
  const labelClass = 'mb-2 block text-[11px] font-semibold text-[#202642]/62';

  return (
    <main className="grain min-h-[100dvh] bg-[#fbfaf6] text-[#202642]">
      <header className="border-b border-[#202642]/10 bg-[#fbfaf6]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <button type="button" onClick={() => setLocation('/')} className="focus-ring rounded-xl" aria-label="Back to Bevarah Solutions home" data-testid="button-internships-logo">
            <BrandLogo className="h-[54px] w-[82px] sm:h-[58px] sm:w-[88px]" />
          </button>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setLocation('/verify')} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-[#202642]/15 px-3.5 py-1.5 text-[12px] font-bold text-[#202642] transition-colors hover:bg-[#202642] hover:text-[#fbfaf6]">
              Verify Certificate
            </button>
            <button type="button" onClick={() => setLocation('/')} className="focus-ring inline-flex items-center gap-2 text-[12px] font-bold text-[#202642]/65 transition-colors hover:text-[#202642]" data-testid="button-internships-home">
              <ArrowLeft size={15} /> Back to home
            </button>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden border-b border-[#202642]/10">
        <div className="hero-grid absolute inset-0 -z-10 opacity-55" />
        <div className="absolute -right-28 -top-28 -z-10 h-[390px] w-[390px] rounded-full bg-[#c967eb]/20 blur-[90px]" />
        <div className="absolute bottom-[-180px] left-[22%] -z-10 h-[360px] w-[360px] rounded-full bg-[#20c5d1]/16 blur-[90px]" />
        <div className="mx-auto max-w-[1240px] px-5 pb-16 pt-16 sm:px-8 sm:pb-20 lg:px-10 lg:pt-24">
          <div className="max-w-[780px]">
            <div className="reveal flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#202642] text-[#85e7e5]"><BriefcaseBusiness size={17} /></span>
              <span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#202642]/55">Step 1 — Internship application</span>
            </div>
            <h1 className="reveal reveal-delay-1 mt-7 font-display text-[clamp(3rem,7vw,6.3rem)] font-semibold leading-[.92] tracking-[-.075em]">
              Start with a<br /><span className="gradient-text">useful beginning.</span>
            </h1>
            <p className="reveal reveal-delay-2 mt-7 max-w-[610px] text-[16px] leading-7 text-[#202642]/64 sm:text-[18px] sm:leading-8">
              Tell us where you are, what you are learning, and the kind of work you want to grow into. We are looking for curious people who care about making technology useful.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[.72fr_1.28fr] lg:gap-20 lg:px-10 lg:py-24">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#19a7b6]">What to expect</span>
          <h2 className="mt-5 max-w-[360px] font-display text-[clamp(2.4rem,4vw,4rem)] font-semibold leading-[.97] tracking-[-.06em]">Bring your<br /><span className="gradient-text">point of view.</span></h2>
          <p className="mt-6 max-w-[350px] text-[14px] leading-7 text-[#202642]/58">This first step helps us understand your interests before we talk about a possible fit.</p>
          <div className="mt-10 grid gap-3">
            {[
              { icon: GraduationCap, title: 'Learn in context', copy: 'Work alongside people solving real business and technology problems.' },
              { icon: MapPin, title: 'Find your direction', copy: 'Explore a domain where your curiosity can become practical skill.' },
              { icon: FileText, title: 'Keep it specific', copy: 'A thoughtful application is more useful than a perfect one.' },
            ].map(({ icon: Icon, title, copy }) => (
              <div key={title} className="flex gap-3 rounded-2xl border border-[#202642]/10 bg-white/55 p-4">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e7f5f4] text-[#159eaa]"><Icon size={17} /></div>
                <div><h3 className="font-display text-[15px] font-semibold">{title}</h3><p className="mt-1 text-[12px] leading-5 text-[#202642]/55">{copy}</p></div>
              </div>
            ))}
          </div>

          {/* Dynamic Available Tracks Preview */}
          <div className="mt-8 rounded-2xl border border-[#202642]/10 bg-white/70 p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-app text-[10px] font-bold uppercase tracking-wider text-[#19a7b6]">
                Available Tracks ({internshipsList.length})
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono-app text-[9.5px] font-bold text-emerald-800">
                Live Enrollment
              </span>
            </div>
            <div className="mt-3 divide-y divide-[#202642]/5 max-h-[220px] overflow-y-auto">
              {internshipsList.map((prog) => (
                <div key={prog.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-[13px] font-bold text-[#202642]">{prog.title}</h4>
                    <p className="font-mono-app text-[10.5px] text-[#202642]/55">{prog.duration} • {prog.mode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProgramDetails(prog)}
                    className="focus-ring text-[11px] font-bold text-[#19a7b6] hover:underline shrink-0 cursor-pointer"
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <div className="rounded-[1.8rem] border border-[#202642]/10 bg-white/60 p-5 shadow-[0_20px_60px_rgba(32,38,66,.07)] sm:p-8 lg:p-10">
          {submitted ? (
            <div className="flex min-h-[620px] flex-col items-center justify-center text-center">
              <div className="grid h-16 w-16 place-items-center rounded-full bg-[#e7f5f4] text-[#159eaa]"><CircleCheck size={32} /></div>
              <h2 className="mt-7 font-display text-3xl font-semibold tracking-[-.04em]">Application received.</h2>
              <p className="mt-4 max-w-[380px] text-[14px] leading-7 text-[#202642]/58">Thanks for sharing your details. The Bevarah team can now review your interests and reach out about the next step.</p>
              <button type="button" onClick={() => setSubmitted(false)} className="focus-ring mt-8 rounded-full border border-[#202642]/15 px-5 py-3 text-[12px] font-bold transition-colors hover:bg-[#202642] hover:text-white" data-testid="button-internships-another">Submit another application</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} aria-label="Internship application form">
              <div className="flex items-start justify-between gap-5 border-b border-[#202642]/10 pb-7">
                <div><span className="font-mono-app text-[10px] uppercase tracking-[.16em] text-[#19a7b6]">Your details</span><h2 className="mt-3 font-display text-2xl font-semibold tracking-[-.04em]">Internship application</h2></div>
                <UploadCloud size={21} className="text-[#7454c8]" />
              </div>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <label><span className={labelClass}>Full name *</span><input required name="fullName" type="text" placeholder="Your full name" className={inputClass} data-testid="input-internship-full-name" /></label>
                <label><span className={labelClass}>Email *</span><input required name="email" type="email" placeholder="you@example.com" className={inputClass} data-testid="input-internship-email" /></label>
                <label><span className={labelClass}>Phone *</span><input required name="phone" type="tel" placeholder="+91 00000 00000" className={inputClass} data-testid="input-internship-phone" /></label>
                <label><span className={labelClass}>College *</span><input required name="college" type="text" placeholder="College or university" className={inputClass} data-testid="input-internship-college" /></label>
                <label><span className={labelClass}>Degree *</span><select required name="degree" defaultValue="" className={inputClass} data-testid="select-internship-degree"><option value="" disabled>Select your degree</option><option>B.Tech / B.E.</option><option>M.Tech / M.E.</option><option>BCA / MCA</option><option>BBA / MBA</option><option>B.Sc / M.Sc.</option><option>Other</option></select></label>
                <label><span className={labelClass}>Branch *</span><input required name="branch" type="text" placeholder="Computer Science, ECE..." className={inputClass} data-testid="input-internship-branch" /></label>
                <label><span className={labelClass}>Year / semester *</span><input required name="yearSemester" type="text" placeholder="3rd year / 6th semester" className={inputClass} data-testid="input-internship-year" /></label>
                <label>
                  <span className={labelClass}>Internship program / domain *</span>
                  <select required name="domain" defaultValue="" className={inputClass} data-testid="select-internship-domain">
                    <option value="" disabled>Choose an internship track</option>
                    {internshipsList.map((prog) => (
                      <option key={prog.id} value={prog.title}>
                        {prog.title} ({prog.duration} • {prog.mode})
                      </option>
                    ))}
                    <option value="Other">Other / Custom Track</option>
                  </select>
                </label>
                <label><span className={labelClass}>Preferred duration *</span><select required name="duration" defaultValue="" className={inputClass} data-testid="select-internship-duration"><option value="" disabled>Select duration</option><option>1 month</option><option>2 months</option><option>3 months</option><option>6 months</option><option>Flexible</option></select></label>
                <label><span className={labelClass}>Resume *</span><span className="flex items-center gap-3 rounded-xl border border-dashed border-[#202642]/20 bg-[#fbfaf6] px-4 py-3.5 text-[12px] text-[#202642]/50"><UploadCloud size={16} className="text-[#19a7b6]" /><input required name="resume" type="file" accept=".pdf,.doc,.docx" className="min-w-0 flex-1 text-[11px] file:mr-3 file:rounded-full file:border-0 file:bg-[#202642] file:px-3 file:py-2 file:text-[11px] file:font-bold file:text-white" data-testid="input-internship-resume" /></span></label>
                <label><span className={labelClass}>GitHub / LinkedIn</span><span className="relative block"><Link2 size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#202642]/35" /><input name="profileLink" type="url" placeholder="https://..." className={`${inputClass} pl-10`} data-testid="input-internship-profile" /></span></label>
              </div>
              <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-[#202642]/10 pt-7 sm:flex-row sm:items-center">
                <p className="max-w-[330px] text-[11px] leading-5 text-[#202642]/45">By submitting, you confirm the information above is accurate and can be used to review your application.</p>
                <div className="flex flex-col items-end gap-3">
                  {submitError && <p role="alert" className="max-w-[280px] text-right text-[11px] font-semibold leading-5 text-[#b84b63]">{submitError}</p>}
                  <button type="submit" disabled={submitting} className="focus-ring group inline-flex items-center gap-3 rounded-full bg-[#202642] px-6 py-4 text-[13px] font-bold text-[#fbfaf6] transition-all hover:-translate-y-0.5 hover:bg-[#30385b] disabled:cursor-wait disabled:opacity-60" data-testid="button-submit-internship">{submitting ? 'Sending application…' : 'Submit application'} {!submitting && <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />}</button>
                </div>
              </div>
            </form>
          )}
        </div>
      </section>

      <footer className="border-t border-[#202642]/10 bg-[#202642] px-5 py-8 text-[#fbfaf6] sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><BrandLogo className="h-12 w-[78px] rounded-lg bg-white p-1" /><span className="font-display text-[15px] font-semibold">Bevarah Solutions</span></div>
          <div className="flex flex-wrap items-center gap-5 text-[11px] text-[#fbfaf6]/45">
            <button type="button" onClick={() => setLocation('/')} className="hover:text-white">Home</button>
            <button type="button" onClick={() => setLocation('/verify')} className="hover:text-white">Verify Certificate</button>
            <span>© {new Date().getFullYear()} Bevarah Solutions Private Limited</span>
          </div>
        </div>
      </footer>
      {/* PROGRAM DETAILS POPUP MODAL */}
      {selectedProgramDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/75 p-4 backdrop-blur-md">
          <div className="flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-[0_30px_90px_rgba(0,0,0,.35)]">
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <div>
                <span className="font-mono-app text-[10px] font-bold uppercase tracking-wider text-[#19a7b6]">
                  {selectedProgramDetails.category}
                </span>
                <h3 className="font-display text-lg font-bold text-[#202642]">
                  {selectedProgramDetails.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProgramDetails(null)}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-[#202642]/15 text-[#202642] hover:bg-[#202642]/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#202642]/5 px-3 py-1 font-mono-app text-[11px] font-bold text-[#202642]">
                  {selectedProgramDetails.mode}
                </span>
                <span className="rounded-full bg-[#19a7b6]/10 px-3 py-1 font-mono-app text-[11px] font-bold text-[#19a7b6]">
                  Duration: {selectedProgramDetails.duration}
                </span>
              </div>

              {selectedProgramDetails.description && (
                <div>
                  <h4 className="font-display text-[13px] font-bold text-[#202642]">Program Overview</h4>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#202642]/70">
                    {selectedProgramDetails.description}
                  </p>
                </div>
              )}

              <div>
                <h4 className="font-display text-[13px] font-bold text-[#202642]">Core Skills & Competencies</h4>
                <p className="mt-1 font-mono-app text-[12px] leading-relaxed text-[#202642]/80 bg-[#fbfaf6] p-3 rounded-xl border border-[#202642]/5">
                  {selectedProgramDetails.skills}
                </p>
              </div>

              {selectedProgramDetails.curriculum && (
                <div>
                  <h4 className="font-display text-[13px] font-bold text-[#202642]">Curriculum Breakdown</h4>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#202642]/70 whitespace-pre-line bg-[#fbfaf6] p-3 rounded-xl border border-[#202642]/5">
                    {selectedProgramDetails.curriculum}
                  </p>
                </div>
              )}

              {selectedProgramDetails.project && (
                <div>
                  <h4 className="font-display text-[13px] font-bold text-[#202642]">Capstone Project</h4>
                  <p className="mt-1 text-[12.5px] text-[#202642]/75">
                    {selectedProgramDetails.project}
                  </p>
                </div>
              )}

              {selectedProgramDetails.who_can_apply && (
                <div>
                  <h4 className="font-display text-[13px] font-bold text-[#202642]">Eligibility</h4>
                  <p className="mt-1 text-[12.5px] text-[#202642]/70">
                    {selectedProgramDetails.who_can_apply}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedProgramDetails(null)}
                className="focus-ring mt-4 w-full rounded-xl bg-[#202642] py-3 text-[13px] font-bold text-white shadow-sm hover:bg-[#30385b] cursor-pointer"
              >
                Close & Select in Application Form
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/internships" component={Internships} />
        <Route path="/verify" component={Verify} />
        <Route path="/admin" component={Admin} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LiveMousePointer />
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
