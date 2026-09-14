import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  ArrowDownRight,
  ArrowUpRight,
  Asterisk,
  BarChart3,
  Check,
  ChevronDown,
  CircleCheck,
  Compass,
  Cpu,
  Layers3,
  Mail,
  Menu,
  MoveUpRight,
  Network,
  Orbit,
  Send,
  Sparkles,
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

function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    event.currentTarget.reset();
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
            <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-[13px] bg-[#202642] text-[#fbfaf6] shadow-[0_9px_20px_rgba(32,38,66,.18)]">
              <span className="absolute -right-4 -top-5 h-12 w-12 rounded-full bg-[#ca68ed] blur-[11px]" />
              <span className="absolute -bottom-5 -left-3 h-10 w-10 rounded-full bg-[#27c4d4] blur-[10px]" />
              <span className="relative font-display text-xl font-bold">B</span>
            </span>
            <span className="hidden text-left sm:block">
              <span className="block font-display text-[15px] font-bold leading-none tracking-[-.03em]">bevarah</span>
              <span className="mt-1 block font-mono-app text-[8px] uppercase tracking-[.18em] text-[#202642]/55">solutions pvt. ltd.</span>
            </span>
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
          </nav>

          <button
            type="button"
            onClick={() => navigateTo('contact')}
            className="focus-ring hidden items-center gap-2 rounded-full bg-[#202642] px-5 py-3 text-[12px] font-bold text-[#fbfaf6] shadow-[0_8px_18px_rgba(32,38,66,.14)] transition-all hover:-translate-y-0.5 hover:bg-[#30385b] md:flex"
            data-testid="button-nav-start"
          >
            Start a conversation <ArrowUpRight size={14} />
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
              <span className="font-mono-app text-[10px] font-medium uppercase tracking-[.2em] text-[#202642]/55">Technology, made useful</span>
            </div>
            <h1 className="reveal reveal-delay-1 max-w-[740px] font-display text-[clamp(3.5rem,8.2vw,7.25rem)] font-semibold leading-[.91] tracking-[-.075em] text-[#202642]">
              Move from<br /><span className="gradient-text">complex</span> to clear.
            </h1>
            <p className="reveal reveal-delay-2 mt-8 max-w-[520px] text-[16px] leading-7 text-[#202642]/66 sm:text-[18px] sm:leading-8">
              Bevarah is the digital partner for teams ready to turn ambitious ideas and tangled operations into dependable momentum.
            </p>
            <div className="reveal reveal-delay-3 mt-10 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigateTo('contact')}
                className="focus-ring group flex items-center gap-3 rounded-full bg-[#202642] px-6 py-4 text-[13px] font-bold text-[#fbfaf6] transition-all hover:-translate-y-1 hover:bg-[#30385b]"
                data-testid="button-hero-contact"
              >
                Tell us what you’re solving <MoveUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('services')}
                className="focus-ring group flex items-center gap-2 px-2 py-3 text-[13px] font-bold text-[#202642]/70 transition-colors hover:text-[#202642]"
                data-testid="button-hero-services"
              >
                Explore our capabilities <ArrowDownRight size={16} className="text-[#20aebc] transition-transform group-hover:translate-y-1" />
              </button>
            </div>
          </div>
          <div className="relative min-h-[330px] lg:min-h-[470px]">
            <div className="absolute right-0 top-0 h-[92%] w-[92%] overflow-hidden rounded-[2.2rem] border border-white/65 bg-[#e8e8f2]/80 shadow-[0_25px_80px_rgba(32,38,66,.14)]">
              <div className="absolute inset-0 opacity-55" style={{ background: 'radial-gradient(circle at 65% 25%, rgba(202,104,237,.62), transparent 30%), radial-gradient(circle at 30% 78%, rgba(39,196,212,.62), transparent 32%), linear-gradient(145deg, rgba(255,255,255,.75), rgba(220,226,244,.8))' }} />
              <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(32,38,66,.16) 1px, transparent 1px), linear-gradient(90deg, rgba(32,38,66,.16) 1px, transparent 1px)', backgroundSize: '34px 34px' }} />
              <svg viewBox="0 0 500 520" className="absolute inset-0 h-full w-full" aria-label="Abstract Bevarah network illustration" role="img">
                <defs>
                  <linearGradient id="beam" x1="0" x2="1">
                    <stop offset="0" stopColor="#7353c6" />
                    <stop offset="1" stopColor="#25bfd0" />
                  </linearGradient>
                  <filter id="soft"><feGaussianBlur stdDeviation="10" /></filter>
                </defs>
                <path d="M80 390 C170 340 128 212 242 172 S378 110 417 45" fill="none" stroke="#fff" strokeOpacity=".72" strokeWidth="22" filter="url(#soft)" />
                <path d="M80 390 C170 340 128 212 242 172 S378 110 417 45" fill="none" stroke="url(#beam)" strokeWidth="3" strokeDasharray="6 9" />
                <path d="M72 158 L180 275 L315 226 L416 358" fill="none" stroke="#202642" strokeOpacity=".23" strokeWidth="1.5" />
                <path d="M72 158 L275 76 L416 358" fill="none" stroke="#202642" strokeOpacity=".16" strokeWidth="1.5" />
                {[[80,390],[72,158],[180,275],[242,172],[275,76],[315,226],[417,45],[416,358]].map(([cx, cy], index) => (
                  <g key={index}><circle cx={cx} cy={cy} r="7" fill="#fbfaf6" stroke={index % 2 ? '#7154c8' : '#1aaebb'} strokeWidth="3" /><circle cx={cx} cy={cy} r="2.5" fill="#202642" /></g>
                ))}
              </svg>
              <div className="absolute bottom-5 left-5 rounded-2xl border border-white/70 bg-white/55 px-4 py-3 backdrop-blur-md">
                <span className="font-mono-app text-[9px] uppercase tracking-[.18em] text-[#202642]/55">Signal / direction</span>
                <span className="mt-1 flex items-center gap-2 font-display text-[17px] font-semibold"><span className="h-2 w-2 rounded-full bg-[#20b9c9]" /> Clarity in motion</span>
              </div>
            </div>
            <div className="absolute -bottom-3 left-0 flex items-center gap-3 rounded-2xl border border-[#202642]/10 bg-[#fbfaf6]/90 px-4 py-3 shadow-[0_15px_35px_rgba(32,38,66,.1)] backdrop-blur-md sm:left-[-18px]">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#202642] text-[#bff5f5]"><Orbit size={17} /></div>
              <div><span className="block font-mono-app text-[9px] uppercase tracking-[.14em] text-[#202642]/50">Built for</span><span className="font-display text-[14px] font-semibold">the next right move</span></div>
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
                <p className="mt-3 max-w-[300px] text-[13px] leading-6 text-[#fbfaf6]/55">Thanks for reaching out. This demo form is now complete — in a live setup, your note would be on its way to the Bevarah team.</p>
                <button type="button" onClick={() => setSubmitted(false)} className="focus-ring mt-8 rounded-full border border-white/20 px-5 py-3 text-[12px] font-bold transition-colors hover:bg-white/10" data-testid="button-contact-another">Send another note</button>
              </div>
            ) : (
              <>
                <div className="mb-8 flex items-center justify-between"><span className="font-mono-app text-[10px] uppercase tracking-[.16em] text-[#fbfaf6]/45">Your starting point</span><Send size={17} className="text-[#85e7e5]" /></div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block"><span className="mb-2 block text-[11px] font-semibold text-[#fbfaf6]/55">Your name</span><input required name="name" type="text" placeholder="Name" className="focus-ring w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3.5 text-[13px] text-[#fbfaf6] placeholder:text-[#fbfaf6]/30 outline-none transition-colors focus:border-[#85e7e5]/70" data-testid="input-contact-name" /></label>
                  <label className="block"><span className="mb-2 block text-[11px] font-semibold text-[#fbfaf6]/55">Work email</span><input required name="email" type="email" placeholder="you@company.com" className="focus-ring w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3.5 text-[13px] text-[#fbfaf6] placeholder:text-[#fbfaf6]/30 outline-none transition-colors focus:border-[#85e7e5]/70" data-testid="input-contact-email" /></label>
                </div>
                <label className="mt-5 block"><span className="mb-2 block text-[11px] font-semibold text-[#fbfaf6]/55">What are you working through?</span><textarea required name="message" rows={5} placeholder="A few words about the challenge, opportunity, or idea..." className="focus-ring w-full resize-none rounded-xl border border-white/15 bg-white/[.06] px-4 py-3.5 text-[13px] leading-6 text-[#fbfaf6] placeholder:text-[#fbfaf6]/30 outline-none transition-colors focus:border-[#85e7e5]/70" data-testid="textarea-contact-message" /></label>
                <button type="submit" className="focus-ring group mt-7 inline-flex items-center gap-3 rounded-full bg-[#85e7e5] px-6 py-4 text-[13px] font-bold text-[#202642] transition-all hover:-translate-y-0.5 hover:bg-[#b4f1ed]" data-testid="button-submit-contact">Send your note <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></button>
              </>
            )}
          </form>
        </div>
      </section>

      <footer className="bg-[#202642] px-5 pb-8 text-[#fbfaf6] sm:px-8 lg:px-10">
        <div className="section-line mx-auto max-w-[1240px]" />
        <div className="mx-auto flex max-w-[1240px] flex-col gap-7 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#fbfaf6] font-display text-lg font-bold text-[#202642]">B</span><span className="font-display text-[15px] font-semibold">bevarah solutions</span></div>
          <div className="flex flex-wrap items-center gap-5 text-[11px] text-[#fbfaf6]/45"><button type="button" onClick={() => navigateTo('top')} className="focus-ring transition-colors hover:text-[#fbfaf6]" data-testid="button-footer-top">Back to top</button><span>© {new Date().getFullYear()} Bevarah Solutions Private Limited</span></div>
        </div>
      </footer>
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
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
