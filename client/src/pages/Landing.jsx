import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, useScroll, useSpring } from 'framer-motion';
import { TypeAnimation } from 'react-type-animation';
import { ArrowRight, ScanLine, BrainCircuit, Wrench, FileText, Sparkles, Check, ShieldCheck, History, Lock } from 'lucide-react';
import { Logo } from '../components/ui';
import { useAuth } from '../context/Auth';
import { useReducedMotion } from '../lib/motion';

gsap.registerPlugin(ScrollTrigger);
const ThreeScene = lazy(() => import('../components/ThreeScene'));

/* ==================================================================
   THE STORY. One real maintenance request, told in the order it happens:
   scan -> report -> AI triage -> admin assigns -> technician fixes -> history.
   E = timeline time at which a chapter's screen starts arriving.
   Every chapter uses the same rhythm:
     E        screen arrives from the centre   (E .. E+1.4)
     E+1.0    caption in
     E+1.2..3.4  the screen performs its step
     E+3.6    caption out
     E+3.8    dive through the screen into the next chapter
   ================================================================== */
const E = [0, 1.6, 6.0, 10.4, 14.8, 19.2, 23.6, 28.0];
const CHAPTERS = [
  { key: 'hero', label: 'Home', nav: '' },
  { key: 'scan', label: 'Scan and report', nav: 'journey' },
  { key: 'triage', label: 'AI triage', nav: 'journey' },
  { key: 'admin', label: 'Admin assigns', nav: 'journey' },
  { key: 'tech', label: 'Technician fixes', nav: 'journey' },
  { key: 'history', label: 'Asset history', nav: 'journey' },
  { key: 'how', label: 'How it works', nav: 'how' },
  { key: 'about', label: 'About', nav: 'about' },
].map((c, i) => ({ ...c, start: i === 0 ? 0 : E[i] + 0.8, stop: i === 0 ? 0 : i === 7 ? E[i] + 2.8 : E[i] + 3.4 }));

const GLOWS = ['rgba(45,190,175,.10)', 'rgba(45,190,175,.12)', 'rgba(90,169,255,.10)', 'rgba(45,190,175,.12)', 'rgba(244,187,60,.09)', 'rgba(45,190,175,.12)', 'rgba(90,169,255,.12)', 'rgba(45,190,175,.10)'];

const STEPS = [
  { icon: ScanLine, title: 'Scan', text: "Scan the asset's QR code and open its public page. No login needed." },
  { icon: FileText, title: 'Report', text: 'Describe the problem in plain words and add photos if you have them.' },
  { icon: BrainCircuit, title: 'Diagnose', text: 'AI drafts the title, priority, likely causes and safe first checks. You review them.' },
  { icon: Wrench, title: 'Maintain', text: 'A technician repairs it, records parts and cost, and the history updates itself.' },
];

/* ---------------- building blocks ---------------- */
const QRMark = () => {
  const n = 15; const cells = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const f = (x < 6 && y < 6) || (x > 8 && y < 6) || (x < 6 && y > 8);
    if (!f && (x * 7 + y * 13 + x * y) % 3 === 0) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
  }
  return (
    <svg viewBox="0 0 15 15" className="h-full w-full" fill="#09090f" shapeRendering="crispEdges" role="img" aria-label="Sample QR code">
      {cells}
      {[[0, 0], [9, 0], [0, 9]].map(([x, y]) => (<g key={`${x}${y}`}><rect x={x} y={y} width="6" height="6" /><rect x={x + 1} y={y + 1} width="4" height="4" fill="#fff" /><rect x={x + 2} y={y + 2} width="2" height="2" /></g>))}
    </svg>
  );
};

const Phone = ({ className = '', children }) => (
  <div className={`relative aspect-[9/18] h-[min(58vh,500px)] overflow-hidden rounded-[2.2rem] border-[6px] border-line bg-paper shadow-[0_0_90px_rgb(var(--brand)/0.18)] ${className}`}>
    <div className="absolute left-1/2 top-2 z-20 h-4 w-16 -translate-x-1/2 rounded-full bg-black" />
    {children}
  </div>
);
const Win = ({ title, className = '', children }) => (
  <div className={`max-h-[min(64vh,460px)] w-[min(92vw,780px)] overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-[0_0_90px_rgb(var(--brand)/0.12)] ${className}`}>
    <div className="flex h-9 items-center gap-2 border-b border-line bg-paper px-4">
      <span className="h-2.5 w-2.5 rounded-full bg-alert/60" /><span className="h-2.5 w-2.5 rounded-full bg-amber/60" /><span className="h-2.5 w-2.5 rounded-full bg-brand/60" />
      <span className="ml-3 text-xs text-muted">{title}</span>
    </div>
    {children}
  </div>
);
const Chip = ({ tone, children, className = '' }) => <span className={`chip ${tone} ${className}`}>{children}</span>;
const Swap = ({ pre, post, className = '' }) => <span className={`stack ${className}`}><span className="pre">{pre}</span><span className="post">{post}</span></span>;

const heroContainer = { hidden: {}, show: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } } };
const heroItem = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } } };

/* ================================================================== */
export default function Landing({ ready = true }) {
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const mainRef = useRef(null);
  const tlRef = useRef(null);
  const navRef = useRef('');
  const sceneScroll = useRef({ progress: 0, dive: 0 }); // shared with Three.js
  const [activeNav, setActiveNav] = useState('');
  const cta = user ? '/app' : '/signup';

  const { scrollYProgress } = useScroll();
  const progressX = useSpring(scrollYProgress, { stiffness: 120, damping: 25, restDelta: 0.001 });

  // Start at the top and hold scrolling while the intro splash plays.
  useEffect(() => { if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'; window.scrollTo(0, 0); }, []);
  useEffect(() => {
    document.body.style.overflow = ready ? '' : 'hidden';
    if (ready) ScrollTrigger.refresh();
    return () => { document.body.style.overflow = ''; };
  }, [ready]);

  const goTo = useCallback((key) => {
    const tl = tlRef.current; const st = tl?.scrollTrigger;
    if (!tl || !st) { document.getElementById(key)?.scrollIntoView({ behavior: 'smooth' }); return; }
    const c = CHAPTERS.find((x) => x.key === key);
    window.scrollTo({ top: st.start + (c.stop / tl.duration()) * (st.end - st.start), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (reduce) return undefined;
    const small = window.innerWidth < 768;

    const ctx = gsap.context(() => {
      gsap.set('.ring', { scale: 0.2, opacity: 0 });
      gsap.set('.scene-0', { transformOrigin: window.innerWidth >= 1024 ? '72% 50%' : '50% 68%' });

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '.dive-stage', start: 'top top', end: small ? '+=1000%' : '+=1250%', pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: (self) => {
            const t = self.progress * tl.duration();
            sceneScroll.current.dive = self.progress;
            sceneScroll.current.progress = Math.min(1, t / 2.5);
            let idx = 0; CHAPTERS.forEach((c, i) => { if (t >= c.start) idx = i; });
            const nav = CHAPTERS[idx].nav;
            if (navRef.current !== nav) { navRef.current = nav; setActiveNav(nav); }
          },
        },
      });
      tlRef.current = tl;

      const into = (sel, at) => tl.fromTo(sel, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.4, ease: 'power2.out' }, at);
      const out = (sel, at, ring) => tl
        .to(sel, { scale: 9, opacity: 0, duration: 1.4, ease: 'power2.in' }, at)
        .to(`.${ring}`, { keyframes: [{ scale: 1.3, opacity: 0.5, duration: 0.7, ease: 'power1.in' }, { scale: 3.6, opacity: 0, duration: 0.7, ease: 'power1.in' }], stagger: 0.12 }, at);
      const capIn = (k) => tl.fromTo(`.cap-${k}`, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5 }, E[k] + 1.0);
      const capOut = (k) => tl.to(`.cap-${k}`, { opacity: 0, y: -20, duration: 0.4 }, E[k] + 3.6);
      const swap = (k, at) => tl.to(`.scene-${k} .pre`, { opacity: 0, duration: 0.25 }, at).fromTo(`.scene-${k} .post`, { opacity: 0 }, { opacity: 1, duration: 0.25 }, at);
      const pop = (sel, at, ease = 'back.out(2.5)') => tl.fromTo(sel, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease }, at);

      /* 0 HERO: dive into the QR identity */
      tl.to('.scene-0', { scale: 7, duration: 1.6, ease: 'power2.in' }, 0.8)
        .to('.scene-0', { opacity: 0, duration: 0.9, ease: 'power1.in' }, 1.4)
        .set('.hero-actions, .hero-visual', { pointerEvents: 'none' }, 1.2)
        .to('.ring-1', { keyframes: [{ scale: 1.3, opacity: 0.5, duration: 0.7, ease: 'power1.in' }, { scale: 3.6, opacity: 0, duration: 0.7, ease: 'power1.in' }], stagger: 0.12 }, 0.9);

      /* 1 SCAN AND REPORT: a phone scans the QR and the public asset page opens */
      let e = E[1];
      into('.scene-1', e).fromTo('.phone-1', { y: 50, rotateY: -22, rotateX: 8 }, { y: 0, rotateY: 0, rotateX: 0, duration: 1.4, ease: 'power2.out' }, e);
      capIn(1);
      tl.fromTo('.scan-line', { top: '0%' }, { top: '100%', duration: 1.0 }, e + 1.0)
        .fromTo('.qr-lock', { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, e + 1.9)
        .fromTo('.scan-toast', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, e + 2.2);
      swap(1, e + 2.7);
      tl.fromTo('.report-btn', { scale: 1 }, { scale: 0.94, duration: 0.15, yoyo: true, repeat: 1 }, e + 3.1);
      capOut(1); out('.scene-1', e + 3.8, 'ring-2');

      /* 2 AI TRIAGE: the complaint is typed, AI drafts a ticket, the reporter edits it */
      e = E[2];
      into('.scene-2', e); capIn(2);
      tl.fromTo('.complaint-type', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.8 }, e + 1.2)
        .fromTo('.ai-btn', { scale: 1 }, { scale: 0.94, duration: 0.15, yoyo: true, repeat: 1 }, e + 2.1)
        .fromTo('.ai-card', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 }, e + 2.4)
        .fromTo('.ai-row', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.12 }, e + 2.5);
      swap(2, e + 3.0);
      pop('.edit-pill', e + 3.0);
      pop('.send-ok', e + 3.2, 'power2.out');
      capOut(2); out('.scene-2', e + 3.8, 'ring-3');

      /* 3 ADMIN: the issue lands, a technician is assigned, the counters change */
      e = E[3];
      into('.scene-3', e); capIn(3);
      tl.fromTo('.issue-row', { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.6, ease: 'power2.out' }, e + 1.2);
      pop('.prio', e + 1.7, 'back.out(3)');
      tl.fromTo('.ai-note', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4 }, e + 2.0)
        .to('.tech-chip-sel', { backgroundColor: '#2dbeaf', color: '#06201e', borderColor: '#2dbeaf', duration: 0.3 }, e + 2.5);
      pop('.assigned-pill', e + 2.9);
      swap(3, e + 2.9);
      capOut(3); out('.scene-3', e + 3.8, 'ring-4');

      /* 4 TECHNICIAN: inspection, part replaced, resolved, asset Operational */
      e = E[4];
      into('.scene-4', e); capIn(4);
      tl.fromTo('.check-item', { opacity: 0.3, x: -12 }, { opacity: 1, x: 0, duration: 0.4, stagger: 0.5 }, e + 1.2)
        .fromTo('.check-tick', { scale: 0 }, { scale: 1, duration: 0.3, stagger: 0.5, ease: 'back.out(3)' }, e + 1.4)
        .fromTo('.work-bar', { scaleX: 0 }, { scaleX: 1, duration: 1.6 }, e + 1.2);
      swap(4, e + 2.8);
      tl.fromTo('.history-item', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4 }, e + 3.0);
      capOut(4); out('.scene-4', e + 3.8, 'ring-5');

      /* 5 HISTORY: every step became a permanent timeline entry, plus an AI service report */
      e = E[5];
      into('.scene-5', e); capIn(5);
      tl.fromTo('.tl-line', { scaleY: 0 }, { scaleY: 1, duration: 1.6 }, e + 1.2)
        .fromTo('.tl-item', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.4, stagger: 0.25 }, e + 1.3)
        .fromTo('.report-card', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5 }, e + 2.5)
        .fromTo('.report-line', { opacity: 0 }, { opacity: 1, duration: 0.3, stagger: 0.15 }, e + 2.9);
      capOut(5); out('.scene-5', e + 3.8, 'ring-6');

      /* 6 HOW IT WORKS: the progress line lights each step */
      e = E[6];
      into('.scene-6', e)
        .fromTo('.wf-head', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, e + 1.0)
        .fromTo('.wf-line', { scaleX: 0 }, { scaleX: 1, duration: 1.8 }, e + 1.3)
        .fromTo('.wf-card', { opacity: 0.25, y: 40, scale: 0.92, borderColor: 'rgba(255,255,255,0.1)' }, { opacity: 1, y: 0, scale: 1, borderColor: 'rgba(45,190,175,0.5)', duration: 0.5, stagger: 0.45, ease: 'power2.out' }, e + 1.3)
        .fromTo('.wf-icon', { scale: 0.5, rotate: -25 }, { scale: 1, rotate: 0, duration: 0.4, stagger: 0.45, ease: 'back.out(2)' }, e + 1.4);
      out('.scene-6', e + 3.8, 'ring-7');

      /* 7 ABOUT: everything converges into one call to action */
      e = E[7];
      into('.scene-7', e)
        .fromTo('.about-ring', { scale: 3, opacity: 0 }, { scale: 1, opacity: 0.35, duration: 1.4, stagger: 0.15, ease: 'power2.out' }, e)
        .fromTo('.ab-item', { opacity: 0, y: 30, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6, stagger: 0.35, ease: 'power2.out' }, e + 1.2)
        .set('.about-cta', { pointerEvents: 'auto' }, e + 2.6)
        .to({}, { duration: 1.4 }, e + 2.8);

      /* side dots + background glow follow the chapters */
      CHAPTERS.forEach((c, i) => {
        if (i === 0) return;
        tl.to(`.dot-${i}`, { backgroundColor: '#2dbeaf', scale: 1.6, duration: 0.3 }, c.start)
          .to(`.dot-${i - 1}`, { backgroundColor: 'rgba(255,255,255,0.25)', scale: 1, duration: 0.3 }, c.start)
          .to('.bg-glow', { backgroundColor: GLOWS[i], duration: 1.4 }, c.start);
      });
    }, mainRef);

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    return () => { window.removeEventListener('load', refresh); tlRef.current = null; ctx.revert(); };
  }, [reduce]);

  const navLink = (id) => `transition ${activeNav === id ? 'text-brand' : 'hover:text-brand'}`;
  const jump = (key) => (e) => { e.preventDefault(); goTo(key); };
  const scene = (k, pad = 'pb-28 pt-10', extra = '') => `scene scene-${k} z-20 flex items-center justify-center ${reduce ? 'relative min-h-[90vh] flex-col px-4 py-16' : `pointer-events-none absolute inset-0 ${pad}`} ${extra}`;
  const cap = (k, title, text) => (
    <div className={`cap cap-${k} ${reduce ? 'mt-8' : 'absolute inset-x-0 bottom-6 px-6'} text-center`}>
      <h3 className="text-2xl font-semibold">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{text}</p>
    </div>
  );

  return (
    <main ref={mainRef} className={`dark relative min-h-screen overflow-x-clip bg-paper text-ink ${reduce ? 'static-mode' : ''}`} style={{ background: '#09090f' }}>
      <motion.div style={{ scaleX: progressX }} className="fixed left-0 right-0 top-0 z-[60] h-[3px] origin-left bg-brand shadow-[0_0_10px_rgb(var(--brand))]" />
      {!reduce && <div className="bg-glow pointer-events-none fixed left-1/2 top-1/2 z-0 -ml-[300px] -mt-[300px] h-[600px] w-[600px] rounded-full blur-[160px]" style={{ backgroundColor: GLOWS[0] }} />}

      <header className="sticky top-0 z-50 border-b border-white/5 bg-[#09090f]/70 backdrop-blur-md">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6" aria-label="Main">
          <Link to="/"><Logo className="text-ink" /></Link>
          <div className="hidden items-center gap-8 text-sm text-muted md:flex">
            <a href="#scan" onClick={jump('scan')} className={navLink('journey')}>The journey</a>
            <a href="#how" onClick={jump('how')} className={navLink('how')}>How it works</a>
            <a href="#about" onClick={jump('about')} className={navLink('about')}>About</a>
            <Link to="/track" className="hover:text-brand">Track a report</Link>
          </div>
          <div className="flex items-center gap-2">
            {!user && <Link to="/login" className="btn btn-ghost">Log in</Link>}
            <Link to={cta} className="btn btn-primary">{user ? 'Dashboard' : 'Get started'} <ArrowRight size={16} /></Link>
          </div>
        </nav>
      </header>

      <div className={`dive-stage relative ${reduce ? '' : 'h-[100svh] overflow-hidden'}`}>
        {!reduce && (<>
          <nav aria-label="Chapters" className="dive-dots absolute right-3 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-4 sm:right-6">
            {CHAPTERS.map((c, i) => (
              <button key={c.key} type="button" title={c.label} aria-label={`Go to ${c.label}`} onClick={() => goTo(c.key)}
                className={`dot dot-${i} relative h-2.5 w-2.5 rounded-full before:absolute before:-inset-2 before:content-['']`}
                style={{ backgroundColor: i === 0 ? '#2dbeaf' : 'rgba(255,255,255,0.25)', transform: i === 0 ? 'scale(1.6)' : undefined }} />
            ))}
          </nav>
          <div className="dive-rings pointer-events-none absolute inset-0 z-30" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7].map((g) => [0, 1, 2, 3].map((i) => <div key={`${g}-${i}`} className={`ring ring-${g} absolute left-1/2 top-1/2 -ml-[20vmin] -mt-[20vmin] h-[40vmin] w-[40vmin] rounded-full border border-brand/40`} style={{ opacity: 0 }} />))}
          </div>
        </>)}

        {/* 0 HERO */}
        <section id="hero" aria-label="Home" className={`scene scene-0 z-20 flex items-center px-6 md:px-12 lg:px-20 ${reduce ? 'relative min-h-[90vh] py-16' : 'pointer-events-none absolute inset-0 pt-10'}`}>
          <div className="relative mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-6 lg:grid-cols-2 lg:gap-10">
            <motion.div variants={heroContainer} initial="hidden" animate={ready ? 'show' : 'hidden'} className="space-y-4 lg:space-y-5">
              <motion.span variants={heroItem} className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand/5 px-4 py-2 text-sm text-brand"><span className="h-2 w-2 rounded-full bg-brand" />QR maintenance with AI triage</motion.span>
              <motion.h1 variants={heroItem} className="text-4xl font-bold leading-[0.95] sm:text-5xl xl:text-6xl">Every asset has a story.<span className="block text-brand">Keep all of it.</span></motion.h1>
              <motion.p variants={heroItem} className="max-w-xl text-base leading-relaxed text-muted md:text-lg">Give each asset a QR code. Anyone can report a problem in seconds, AI drafts the ticket, and your team fixes it with a full service history attached.</motion.p>
              <motion.div variants={heroItem} className="hero-actions pointer-events-auto flex flex-wrap gap-4">
                <Link to={cta} className="btn btn-primary !px-7 !py-3.5">{user ? 'Open dashboard' : 'Get started'}</Link>
                <a href="#scan" onClick={jump('scan')} className="btn btn-ghost !px-7 !py-3.5">Watch it work</a>
              </motion.div>
              <motion.p variants={heroItem} className="min-h-[1.5rem] text-sm text-muted" aria-label="Scan. Report. Diagnose. Maintain.">
                {reduce ? 'Scan. Report. Diagnose. Maintain.' : <TypeAnimation sequence={['Scan.', 900, 'Scan. Report.', 900, 'Scan. Report. Diagnose.', 900, 'Scan. Report. Diagnose. Maintain.', 4000]} repeat={Infinity} speed={50} cursor={false} />}
              </motion.p>
            </motion.div>
            <div className="hero-visual pointer-events-auto relative h-[34vh] sm:h-[44vh] lg:h-[60vh]">
              <div className="absolute inset-10 rounded-full bg-brand/10 blur-[90px]" />
              <div className="relative z-10 h-full w-full" aria-hidden="true">
                <Suspense fallback={null}><ThreeScene scrollRef={sceneScroll} still={reduce} lite={typeof window !== 'undefined' && window.innerWidth < 768} /></Suspense>
              </div>
            </div>
          </div>
        </section>

        {/* 1 SCAN AND REPORT */}
        <section id="scan" aria-label="Scan and report" className={scene(1)} style={{ perspective: 1200 }}>
          <Phone className="phone-1 will-change-transform">
            <div className="stack absolute inset-0">
              <div className="pre relative flex items-center justify-center bg-gradient-to-b from-surface to-paper">
                <div className="relative aspect-square w-[58%] rounded-xl bg-white p-2"><QRMark /><div className="qr-lock absolute -inset-3 rounded-2xl border-2 border-brand" /></div>
                <div className="scan-line absolute inset-x-0 top-0 h-[2px] bg-brand shadow-[0_0_14px_3px_rgb(var(--brand)/0.7)]" />
                <div className="scan-toast absolute inset-x-3 bottom-4 rounded-xl bg-brand p-3 text-brand-fg"><p className="text-xs font-bold">Asset found: PROJ-001</p><p className="text-[11px] opacity-80">Classroom Projector 01 · Block A, Room 12</p></div>
              </div>
              <div className="post flex flex-col gap-3 bg-paper p-4 pt-9 text-left">
                <p className="font-mono text-[11px] text-muted">PROJ-001</p>
                <p className="font-display text-xl font-bold leading-tight">Classroom Projector 01</p>
                <p className="text-xs text-muted">Block A, Room 12</p>
                <div className="flex flex-wrap gap-2"><Chip tone="tone-ok">Operational</Chip><Chip tone="tone-info">Next service 3 Dec</Chip></div>
                <div className="report-btn btn btn-primary mt-1 w-full !py-2 text-xs">Report an issue</div>
                <p className="mt-1 text-[11px] text-muted">Recent activity</p>
                <p className="rounded-lg border border-line p-2 text-[11px]">Issue resolved · 12 Oct</p>
              </div>
            </div>
          </Phone>
          {cap(1, 'Scan the asset.', 'The QR code opens a safe public page. No app and no login. Serial numbers and costs stay private.')}
        </section>

        {/* 2 AI TRIAGE */}
        <section id="triage" aria-label="AI triage" className={scene(2)}>
          <Win title="Report an issue · PROJ-001">
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <div className="space-y-3">
                <p className="text-xs text-muted">What is wrong?</p>
                <div className="rounded-lg border border-line bg-paper p-3 text-sm"><span className="complaint-type block">The projector display is flickering and sometimes does not detect HDMI.</span></div>
                <div className="ai-btn btn btn-ghost w-full !py-2 text-xs"><Sparkles size={14} /> Suggest details with AI</div>
                <Chip tone="tone-ok" className="send-ok">Report ISS-00042 received</Chip>
              </div>
              <div className="ai-card space-y-2.5 rounded-xl border border-brand/50 p-3 text-xs">
                <p className="ai-row flex items-center gap-1.5 text-muted"><Sparkles size={12} /> AI suggestions, for your review</p>
                <div className="ai-row"><p className="text-muted">Title</p><p className="text-sm font-semibold">Display flicker and intermittent HDMI detection</p></div>
                <div className="ai-row flex flex-wrap items-center gap-2"><Chip tone="tone-warn">High</Chip><Swap pre={<Chip tone="tone-info">Display / Signal</Chip>} post={<Chip tone="tone-info">Display</Chip>} /><Chip tone="tone-muted" className="edit-pill">Edited by you</Chip></div>
                <div className="ai-row"><p className="text-muted">Possible causes</p><p>Damaged HDMI cable, failing input port</p></div>
                <div className="ai-row"><p className="text-muted">Safe initial checks</p><p>Reseat the cable at both ends. Try another input.</p></div>
              </div>
            </div>
          </Win>
          {cap(2, 'AI drafts it. You decide.', 'A rough complaint becomes a clear ticket. Reporters can edit or reject every field before sending.')}
        </section>

        {/* 3 ADMIN */}
        <section id="admin" aria-label="Admin assigns" className={scene(3)}>
          <Win title="MaintainIQ · Admin">
            <div className="space-y-3 p-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-line p-2"><p className="font-display text-2xl font-extrabold">4</p><p className="text-[11px] text-muted">Open issues</p></div>
                <div className="rounded-lg border border-line p-2"><Swap className="justify-items-center" pre={<span className="font-display text-2xl font-extrabold">1</span>} post={<span className="font-display text-2xl font-extrabold">0</span>} /><p className="text-[11px] text-muted">Waiting for a technician</p></div>
                <div className="rounded-lg border border-line p-2"><p className="font-display text-2xl font-extrabold">0</p><p className="text-[11px] text-muted">Critical, open</p></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr]">
                <div className="issue-row rounded-xl border border-brand/40 bg-brand/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div><p className="text-sm font-semibold">ISS-00042 · Display flicker and intermittent HDMI</p><p className="text-[11px] text-muted">Classroom Projector 01 · reported by QR scan</p></div>
                    <div className="flex shrink-0 flex-col items-end gap-1"><Chip tone="tone-warn" className="prio">High</Chip><Swap pre={<Chip tone="tone-danger">Reported</Chip>} post={<Chip tone="tone-info">Assigned</Chip>} /></div>
                  </div>
                  <p className="ai-note mt-2 text-[11px] leading-relaxed text-muted">AI: likely a damaged HDMI cable. No similar issue in the last 90 days.</p>
                </div>
                <div className="space-y-2">
                  <p className="text-xs text-muted">Assign technician</p>
                  <div className="flex flex-wrap gap-2 sm:flex-col">{['Bilal T.', 'Sana R.', 'Usman K.'].map((n) => <span key={n} className={`rounded-lg border border-line px-3 py-1.5 text-xs text-muted ${n === 'Bilal T.' ? 'tech-chip-sel' : ''}`}>{n}</span>)}</div>
                  <Chip tone="tone-ok" className="assigned-pill">Assigned to Bilal T.</Chip>
                </div>
              </div>
            </div>
          </Win>
          {cap(3, 'The admin sees it first.', 'The issue arrives with an AI priority and a likely cause. Assigning a technician takes one click.')}
        </section>

        {/* 4 TECHNICIAN */}
        <section id="tech" aria-label="Technician fixes" className={scene(4)}>
          <Phone>
            <div className="absolute inset-0 flex flex-col gap-3 p-4 pt-9 text-left">
              <div><p className="text-[11px] text-muted">My work · ISS-00042</p><p className="text-sm font-semibold">Classroom Projector 01</p></div>
              <div className="flex flex-wrap items-center gap-2"><Swap pre={<Chip tone="tone-warn">Maintenance in progress</Chip>} post={<Chip tone="tone-ok">Resolved</Chip>} /><Swap pre={<Chip tone="tone-muted">Under maintenance</Chip>} post={<Chip tone="tone-ok">Operational</Chip>} /></div>
              <div className="space-y-2">
                {['Start inspection', 'Finding: HDMI cable damaged', 'Replaced HDMI cable ×1 · Rs 850', 'Maintenance note saved'].map((l) => (
                  <div key={l} className="check-item flex items-center gap-2 text-xs"><span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-brand/50"><Check size={10} className="check-tick text-brand" /></span>{l}</div>
                ))}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="work-bar h-full origin-left rounded-full bg-brand" /></div>
              <div className="history-item mt-auto rounded-xl border border-brand/30 bg-brand/5 p-3"><p className="text-xs font-semibold text-brand">Added to asset history</p><p className="text-[11px] text-muted">Resolved with a maintenance note</p></div>
            </div>
          </Phone>
          {cap(4, 'The technician fixes it.', 'Inspection, the part replaced and the cost are recorded. Resolving needs a note, and the asset returns to Operational.')}
        </section>

        {/* 5 HISTORY */}
        <section id="history" aria-label="Asset history" className={scene(5)}>
          <Win title="Classroom Projector 01 · History">
            <div className="grid gap-4 p-4 sm:grid-cols-[1.3fr_1fr]">
              <ol className="relative space-y-3 pl-6 text-sm">
                <span className="absolute bottom-2 left-[7px] top-2 w-px bg-line" /><span className="tl-line absolute bottom-2 left-[7px] top-2 w-px origin-top bg-brand" />
                {[['Asset registered', 'Admin'], ['Issue reported', 'ISS-00042 · public reporter'], ['Assigned to Bilal T.', 'Admin'], ['Inspection started', 'Bilal T.'], ['Maintenance recorded', 'HDMI cable replaced'], ['Issue resolved', 'Asset Operational']].map(([t, d]) => (
                  <li key={t} className="tl-item relative"><span className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-2 border-brand bg-surface" /><p className="font-medium leading-tight">{t}</p><p className="text-[11px] text-muted">{d}</p></li>
                ))}
              </ol>
              <div className="report-card space-y-2 rounded-xl border border-brand/40 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-brand"><Sparkles size={12} /> AI service report</p>
                <p className="report-line">The projector was reported with flickering and HDMI dropouts. A damaged HDMI cable was found and replaced. The unit is back in service.</p>
                <p className="report-line text-muted"><span className="font-semibold text-ink">Preventive: </span>re-check the HDMI input in 30 days.</p>
                <p className="report-line flex items-center gap-1.5 text-muted"><Lock size={12} /> History cannot be edited or deleted.</p>
              </div>
            </div>
          </Win>
          {cap(5, 'Nothing is forgotten.', 'Every step becomes a permanent entry. AI turns the technician’s notes into a service report and a preventive tip.')}
        </section>

        {/* 6 HOW IT WORKS */}
        <section id="how" aria-label="How it works" className={scene(6, 'px-6 pb-6 pt-16')}>
          <div className="w-full max-w-6xl">
            <div className="wf-head mb-8 text-center sm:mb-12">
              <p className="text-sm font-semibold tracking-widest text-brand">Simple workflow</p>
              <h2 className="mt-3 text-3xl font-bold sm:text-5xl">From scan to solution.</h2>
              <p className="mx-auto mt-4 hidden max-w-xl text-muted sm:block">The four steps you just watched, in one line.</p>
            </div>
            <div className="relative mx-[10%] mb-[-1px] hidden h-[2px] bg-white/10 lg:block"><div className="wf-line absolute left-0 top-0 h-full w-full origin-left bg-gradient-to-r from-brand to-emerald-400 shadow-[0_0_12px_rgb(var(--brand))]" /></div>
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {STEPS.map((s, i) => { const Icon = s.icon; return (
                <div key={s.title} className="wf-card rounded-2xl border border-line bg-surface p-4 sm:p-7">
                  <span className="text-sm font-bold tracking-widest text-brand">0{i + 1}</span>
                  <div className="wf-icon my-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-brand/20 bg-brand/10 sm:my-7 sm:h-16 sm:w-16"><Icon size={26} className="text-brand" /></div>
                  <h3 className="mb-2 text-lg font-semibold sm:text-2xl">{s.title}</h3>
                  <p className="text-xs leading-6 text-muted sm:text-sm">{s.text}</p>
                </div>); })}
            </div>
          </div>
        </section>

        {/* 7 ABOUT */}
        <section id="about" aria-label="About" className={scene(7, 'px-6 pt-10', 'text-center')}>
          {!reduce && [0, 1, 2].map((i) => <div key={i} className="about-ring absolute left-1/2 top-1/2 rounded-full border border-brand/30" style={{ width: `${40 + i * 22}vmin`, height: `${40 + i * 22}vmin`, marginLeft: `-${20 + i * 11}vmin`, marginTop: `-${20 + i * 11}vmin` }} />)}
          <div className="relative max-w-3xl">
            <h2 className="ab-item text-3xl font-bold leading-tight sm:text-5xl">One platform. Every asset’s full story.</h2>
            <p className="ab-item mt-6 leading-relaxed text-muted">MaintainIQ connects QR identity, issue reporting, AI triage and your technicians, so nothing about an asset lives in a chat thread or a register.</p>
            <div className="ab-item mt-6 flex flex-wrap justify-center gap-2">
              <Chip tone="tone-ok"><ShieldCheck size={13} /> Roles enforced on the server</Chip><Chip tone="tone-ok"><History size={13} /> History cannot be edited</Chip><Chip tone="tone-ok"><ScanLine size={13} /> Public page shows only safe info</Chip>
            </div>
            <div className={`ab-item about-cta ${reduce ? '' : 'pointer-events-none'}`}>
              <motion.div className="mt-9 inline-flex flex-wrap justify-center gap-3" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
                <Link to={cta} className="btn btn-primary !px-8 !py-4">{user ? 'Open dashboard' : 'Create your workspace'} <ArrowRight size={18} /></Link>
                {!user && <Link to="/login" className="btn btn-ghost !px-8 !py-4">Log in</Link>}
              </motion.div>
            </div>
          </div>
        </section>
      </div>

      <motion.footer initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="relative z-10 border-t border-white/10 px-6 py-8 text-center text-sm text-muted">
        © {new Date().getFullYear()} MaintainIQ. Scan. Report. Diagnose. Maintain. · <Link to="/track" className="underline">Track a report</Link>
      </motion.footer>
    </main>
  );
}
