/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Rocket, 
  Zap, 
  BatteryCharging, 
  Sun, 
  Check, 
  X, 
  Menu, 
  Sliders, 
  Flame,
  Globe
} from 'lucide-react';
import { translations, Language } from './translations.ts';
import Roadster3DCanvas from './components/Roadster3DCanvas.tsx';

const BG_IMAGE_URL = `${import.meta.env.BASE_URL}assets/aistudio/image_4b08d6a2.png`;

interface ColorOption {
  name: { en: string; ko: string };
  hex: string;
  accent: string;
  glowHex: string;
  filter: string;
  description: { en: string; ko: string };
}

const COLOR_OPTIONS: ColorOption[] = [
  { 
    name: { en: 'Ultra Red', ko: '울트라 레드' }, 
    hex: '#C4121B', 
    accent: '#FF3344', 
    glowHex: '#E50914',
    filter: 'hue-rotate(0deg) saturate(1.2) brightness(1.05)',
    description: { 
      en: 'Deep multi-coat red formulated for high-speed aero definition.', 
      ko: '고속 주행 시 유선형 라인을 극대화하는 멀티코트 시그니처 레드.' 
    } 
  },
  { 
    name: { en: 'Electric Cyan', ko: '일렉트릭 사이언' }, 
    hex: '#00E5FF', 
    accent: '#33EEFF', 
    glowHex: '#00E5FF',
    filter: 'hue-rotate(160deg) saturate(1.7) brightness(1.15)',
    description: { 
      en: 'Hyper-frequency cyan with luminescent cosmic brilliance.', 
      ko: '심우주의 성운을 연상시키는 네온 발광 일렉트릭 사이언.' 
    } 
  },
  { 
    name: { en: 'Solid Black', ko: '솔리드 블랙' }, 
    hex: '#111317', 
    accent: '#2A2E39', 
    glowHex: '#64748B',
    filter: 'grayscale(1) brightness(0.62) contrast(1.4)',
    description: { 
      en: 'Stealth obsidian finish absorbing deep space reflections.', 
      ko: '우주의 빛을 흡수하는 스텔스 옵시디언 블랙 마감.' 
    } 
  },
  { 
    name: { en: 'Pearl White', ko: '펄 화이트' }, 
    hex: '#E5E7EB', 
    accent: '#FFFFFF', 
    glowHex: '#FFFFFF',
    filter: 'grayscale(0.85) brightness(1.8) contrast(1.1)',
    description: { 
      en: 'Multi-layer metallic white reflecting stellar ambient light.', 
      ko: '성단 조명을 반사하는 다층 메탈릭 펄 화이트.' 
    } 
  },
  { 
    name: { en: 'Deep Metallic Blue', ko: '딥 메탈릭 블루' }, 
    hex: '#0052CC', 
    accent: '#2678FF', 
    glowHex: '#2563EB',
    filter: 'hue-rotate(215deg) saturate(1.55) brightness(0.98)',
    description: { 
      en: 'Orbital dark sapphire inspired by Earth atmospheric rim.', 
      ko: '지구의 대기 경계면에서 영감을 얻은 궤도형 다크 사파이어 블루.' 
    } 
  },
];

export default function App() {
  // Language state: 'ko' (Korean) or 'en' (English)
  const [lang, setLang] = useState<Language>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem('tesla_roadster_lang');
      if (saved === 'en' || saved === 'ko') return saved;
    }
    // Default to Korean if user's browser is Korean or by default
    return typeof navigator !== 'undefined' && navigator.language.startsWith('ko') ? 'ko' : 'ko';
  });

  const t = translations[lang];

  const handleLanguageChange = (newLang: Language) => {
    setLang(newLang);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('tesla_roadster_lang', newLang);
    }
  };

  // Navigation & mobile menu
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Background display modes: 'normal' | 'cinematic' | 'vivid'
  const [bgDimLevel, setBgDimLevel] = useState<'normal' | 'cinematic' | 'vivid'>('normal');

  // Hero rolling counters
  const [accelCounter, setAccelCounter] = useState('0.0');

  // SpaceX Thruster Interactive State
  const [thrusterActive, setThrusterActive] = useState(false);
  const [thrustValue, setThrustValue] = useState(0);

  // Customizer State
  const [selectedColor, setSelectedColor] = useState<ColorOption>(COLOR_OPTIONS[0]);
  const [wheelType, setWheelType] = useState<'turbine' | 'arachnid'>('arachnid');
  const [roofOpen, setRoofOpen] = useState(false);

  // Reservation Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<'base' | 'founders'>('base');
  const [includeSpaceXPkg, setIncludeSpaceXPkg] = useState(true);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    country: 'South Korea'
  });
  const [reservationSubmitted, setReservationSubmitted] = useState(false);
  const [reservationCode, setReservationCode] = useState('');

  // Specs Tab state
  const [activeSpecCategory, setActiveSpecCategory] = useState<'performance' | 'powertrain' | 'aerodynamics'>('performance');

  // Canvas starfield reference
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroImgRef = useRef<HTMLImageElement | null>(null);

  // Rolling counter effect on initial load
  useEffect(() => {
    let start = 0.0;
    const end = 1.9;
    const duration = 1800;
    const startTime = performance.now();

    const updateCounter = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const currentVal = (start + (end - start) * easeOut).toFixed(1);
      setAccelCounter(currentVal);

      if (progress < 1) {
        requestAnimationFrame(updateCounter);
      }
    };

    const animId = requestAnimationFrame(updateCounter);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Starfield & Parallax Canvas Animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Create cosmic star particles
    const stars = Array.from({ length: 140 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.5 + 0.3,
      alpha: Math.random() * 0.8 + 0.2,
      speed: Math.random() * 0.4 + 0.1,
      twinkle: Math.random() * 0.02 + 0.005,
    }));

    let mouseX = 0;
    let mouseY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX - width / 2) * 0.035;
      mouseY = (e.clientY - height / 2) * 0.035;

      if (heroImgRef.current) {
        heroImgRef.current.style.transform = `translate(${mouseX * 0.65}px, ${mouseY * 0.65}px) scale(1.04)`;
      }
    };
    window.addEventListener('mousemove', handleMouseMove);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Draw starry depth
      stars.forEach((s) => {
        s.alpha += Math.sin(Date.now() * s.twinkle) * 0.01;
        const currentAlpha = Math.max(0.15, Math.min(1, s.alpha));

        ctx.beginPath();
        ctx.arc(s.x + mouseX * s.speed, s.y + mouseY * s.speed, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${currentAlpha})`;
        ctx.fill();

        s.y -= s.speed * 0.4;
        if (s.y < 0) s.y = height;
      });

      // Subtle dynamic galactic gradient
      const glowGrad = ctx.createRadialGradient(
        width / 2 + mouseX,
        height / 2 + mouseY,
        150,
        width / 2,
        height / 2,
        width * 0.75
      );
      glowGrad.addColorStop(0, 'rgba(229, 9, 20, 0.08)');
      glowGrad.addColorStop(0.4, 'rgba(0, 229, 255, 0.04)');
      glowGrad.addColorStop(1, 'transparent');

      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      animFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animFrameId);
    };
  }, []);

  // Thruster telemetry calculations
  const simulatedAccel = (1.90 - (thrustValue / 100) * 0.70).toFixed(2);
  const simulatedDownforce = Math.round((thrustValue / 100) * 1200);
  const gasVesselPSI = Math.round(10000 * (thrustValue > 0 ? (100 - thrustValue * 0.3) / 100 : 1));

  const handleThrusterToggle = () => {
    const next = !thrusterActive;
    setThrusterActive(next);
    setThrustValue(next ? 100 : 0);
  };

  const handleThrustSliderChange = (val: number) => {
    setThrustValue(val);
    setThrusterActive(val > 0);
  };

  const handleReservationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = 'TSLA-RDS-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    setReservationCode(code);
    setReservationSubmitted(true);
  };

  const resetReservation = () => {
    setReservationSubmitted(false);
    setModalOpen(false);
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      country: lang === 'ko' ? 'South Korea' : 'United States'
    });
  };

  return (
    <div className="relative min-h-screen bg-[#0B0C10] text-white selection:bg-[#E50914] selection:text-white font-sans overflow-x-hidden">
      
      {/* -------------------------------------------------------------
          GLOBAL WEBPAGE BACKGROUND: THE HIGH-RESOLUTION PNG IMAGE
          Applied as a fixed ambient cosmic backdrop across the whole page
      ------------------------------------------------------------- */}
      <div 
        className={`fixed inset-0 z-0 pointer-events-none transition-opacity duration-700 ease-out ${
          bgDimLevel === 'vivid' ? 'opacity-40' : bgDimLevel === 'cinematic' ? 'opacity-25' : 'opacity-20'
        }`}
      >
        <img 
          src={BG_IMAGE_URL} 
          alt="Tesla Roadster Deep Space Background" 
          className="w-full h-full object-cover object-center filter saturate-125"
        />
        {/* Subtle vignette & cosmic deep contrast gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0C10]/80 via-[#0B0C10]/60 to-[#0B0C10]/90" />
      </div>

      {/* FIXED GLASSMORPHISM HEADER / GNB */}
      <header className="fixed top-0 left-0 w-full z-50 glass-nav transition-all duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
          
          {/* Tesla Logo & Roadster wordmark */}
          <a href="#hero" className="flex items-center gap-3 group shrink-0">
            <svg 
              className="h-5 sm:h-6 w-auto fill-current text-white group-hover:text-[#E50914] transition-colors duration-300" 
              viewBox="0 0 342 35" 
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Tesla"
            >
              <path d="M0 .1a9.7 9.7 0 0 0 7 7h11v27.8h9.2V7.1h11a9.7 9.7 0 0 0 7-7H0zm69.6 7h24.8V0H62.7v34.9h31.7v-7.1H69.6V18.7h23.2v-7.1H69.6V7.1zM140.9 0c-11.8 0-14.7 4.7-14.7 10.6 0 9 12 8.7 12 14.8 0 2.4-2.2 3.8-5.7 3.8-4.6 0-10.2-1.9-14.2-4.7l-3 6.6c4.6 3.3 11.5 5.5 17.6 5.5 12.3 0 15.3-5 15.3-11.2 0-9.6-12.1-9.2-12.1-14.7 0-2.2 2-3.4 5.1-3.4 3.9 0 8.6 1.4 12 3.3l2.9-6.6c-4-2.6-9.9-4-15.2-4zm50.3 0h-9.2v34.9h31.7v-7.1h-22.5V0zM245.8.1h-9.2l-14.4 34.8h9.6l2.9-7.4h13.2l2.9 7.4h9.6L245.8.1zm-8.2 20.6l3.7-9.7 3.7 9.7h-7.4zM294.2 0h-9.2v34.9h9.2V0zM324.7 0h-9.2v34.9h9.2V0z"/>
            </svg>
            <span className="text-xs font-semibold tracking-widest text-gray-400 uppercase border-l border-gray-700 pl-3 hidden sm:inline-block">
              Roadster
            </span>
          </a>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-7 text-sm font-medium tracking-wider text-gray-300">
            <a href="#hero" className="hover:text-white hover:cyan-glow-text transition-all">{t.nav.overview}</a>
            <a href="#spacex" className="hover:text-white hover:cyan-glow-text transition-all flex items-center gap-1.5">
              <span>{t.nav.spacexPkg}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]"></span>
            </a>
            <a href="#features" className="hover:text-white hover:cyan-glow-text transition-all">{t.nav.benefits}</a>
            <a href="#specs" className="hover:text-white hover:cyan-glow-text transition-all">{t.nav.specs}</a>
            <a href="#customizer" className="hover:text-white hover:cyan-glow-text transition-all">{t.nav.studio}</a>
          </nav>

          {/* Action Area: Language Switcher + Backdrop + Reserve CTA */}
          <div className="flex items-center gap-2 sm:gap-3">
            
            {/* PROMINENT LANGUAGE TOGGLE: KO / EN */}
            <div className="flex items-center bg-white/10 hover:bg-white/15 border border-white/20 rounded-full p-0.5 shadow-sm transition-all">
              <button 
                onClick={() => handleLanguageChange('ko')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  lang === 'ko' 
                    ? 'bg-[#E50914] text-white shadow-[0_0_12px_rgba(229,9,20,0.6)]' 
                    : 'text-gray-300 hover:text-white'
                }`}
                aria-label="한국어로 보기"
                title="한국어 (Korean)"
              >
                <span>한국어</span>
              </button>
              <button 
                onClick={() => handleLanguageChange('en')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  lang === 'en' 
                    ? 'bg-[#00E5FF] text-black shadow-[0_0_12px_rgba(0,229,255,0.6)]' 
                    : 'text-gray-300 hover:text-white'
                }`}
                aria-label="View in English"
                title="English"
              >
                <span>EN</span>
              </button>
            </div>

            {/* Quick Backdrop Image Opacity Switcher */}
            <div className="hidden xl:flex items-center bg-black/40 border border-white/10 rounded-full px-2.5 py-1 text-xs gap-1">
              <span className="text-[10px] text-gray-400 font-mono uppercase tracking-wider mr-1">{t.nav.backdrop}</span>
              <button 
                onClick={() => setBgDimLevel('cinematic')}
                className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${bgDimLevel === 'cinematic' ? 'bg-white/20 text-white font-semibold' : 'text-gray-400 hover:text-white'}`}
                title="Cinematic dark backdrop"
              >
                {t.nav.dim}
              </button>
              <button 
                onClick={() => setBgDimLevel('normal')}
                className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${bgDimLevel === 'normal' ? 'bg-[#E50914] text-white font-semibold' : 'text-gray-400 hover:text-white'}`}
                title="Standard balance backdrop"
              >
                {t.nav.balanced}
              </button>
              <button 
                onClick={() => setBgDimLevel('vivid')}
                className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${bgDimLevel === 'vivid' ? 'bg-[#00E5FF] text-black font-semibold' : 'text-gray-400 hover:text-white'}`}
                title="High visibility PNG backdrop"
              >
                {t.nav.vivid}
              </button>
            </div>

            <button 
              onClick={() => setModalOpen(true)} 
              className="btn-neon px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs font-bold uppercase tracking-widest text-white shadow-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.nav.reserveNow}
            </button>
            
            <button 
              className="lg:hidden text-gray-300 focus:outline-none p-2 rounded-lg bg-white/5" 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden glass-panel border-b border-white/10 px-6 py-4 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-xs text-gray-400 font-medium flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#00E5FF]" /> Language / 언어 선택:
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => handleLanguageChange('ko')}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    lang === 'ko' ? 'bg-[#E50914] text-white' : 'bg-white/10 text-gray-300'
                  }`}
                >
                  한국어
                </button>
                <button
                  onClick={() => handleLanguageChange('en')}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    lang === 'en' ? 'bg-[#00E5FF] text-black' : 'bg-white/10 text-gray-300'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <a 
              href="#hero" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-semibold tracking-wider text-gray-300 hover:text-white py-1"
            >
              {t.nav.overview}
            </a>
            <a 
              href="#spacex" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-semibold tracking-wider text-gray-300 hover:text-white py-1"
            >
              {t.nav.spacexPkg}
            </a>
            <a 
              href="#features" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-semibold tracking-wider text-gray-300 hover:text-white py-1"
            >
              {t.nav.benefits}
            </a>
            <a 
              href="#specs" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-semibold tracking-wider text-gray-300 hover:text-white py-1"
            >
              {t.nav.specs}
            </a>
            <a 
              href="#customizer" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-semibold tracking-wider text-gray-300 hover:text-white py-1"
            >
              {t.nav.studio}
            </a>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
              <span>{t.nav.backdrop}</span>
              <div className="flex gap-1">
                {(['cinematic', 'normal', 'vivid'] as const).map((level) => {
                  const label = level === 'cinematic' ? t.nav.dim : level === 'normal' ? t.nav.balanced : t.nav.vivid;
                  return (
                    <button 
                      key={level}
                      onClick={() => setBgDimLevel(level)}
                      className={`px-2 py-1 rounded text-[10px] uppercase font-bold cursor-pointer ${bgDimLevel === level ? 'bg-[#00E5FF] text-black' : 'bg-white/10 text-white'}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* HERO SECTION (Interactive Deep Space Canvas & Car) */}
      <section id="hero" className="relative w-full min-h-screen overflow-hidden flex flex-col justify-between pt-24 pb-12 px-6">
        
        {/* Interactive Background Canvas for Dynamic Starfield */}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full z-0 pointer-events-auto" />

        {/* High-Resolution Floating Roadster Space Hero Image (User's PNG Asset) */}
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none overflow-hidden">
          <img 
            ref={heroImgRef}
            src={BG_IMAGE_URL} 
            alt="Tesla Roadster floating in space with SpaceX thruster smoke" 
            className="w-full h-full object-cover object-center max-w-none transform scale-105 transition-transform duration-75 ease-out animate-float-car shadow-2xl opacity-90 drop-shadow-[0_0_60px_rgba(229,9,20,0.45)]"
          />
        </div>

        {/* Dark Gradient Overlays for Readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0C10]/70 via-transparent to-[#0B0C10] pointer-events-none z-10" />

        {/* Main Headline Overlay */}
        <div className="relative z-20 max-w-7xl mx-auto w-full text-center mt-10 md:mt-14 pointer-events-none">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md text-[#00E5FF] text-xs font-semibold uppercase tracking-widest mb-6 shadow-[0_0_20px_rgba(0,229,255,0.2)]">
            <span className="w-2 h-2 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF] animate-pulse"></span>
            {t.hero.badge}
          </div>
          
          <h1 className="text-4xl sm:text-6xl lg:text-7xl xl:text-8xl font-black uppercase tracking-tight chrome-text mb-5 leading-[1.08] font-display text-balance break-keep">
            {t.hero.title1}<br />
            <span className="text-white drop-shadow-[0_4px_25px_rgba(255,255,255,0.4)]">{t.hero.title2}</span>
          </h1>

          <p className="text-gray-300 text-sm sm:text-base md:text-lg font-light tracking-wide max-w-2xl mx-auto drop-shadow-md leading-relaxed text-balance break-keep">
            {t.hero.subtitle}
          </p>
        </div>

        {/* Floating Supercar Dashboard Dock */}
        <div className="relative z-20 max-w-5xl mx-auto w-full mt-8">
          <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-white/15">
            
            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-4 sm:gap-10 text-center w-full md:w-auto">
              {/* Metric 1: 0-60 */}
              <div className="flex flex-col items-center">
                <div className="flex items-baseline justify-center font-black text-3xl sm:text-5xl tracking-tight text-white font-mono tabular-nums">
                  <span>{accelCounter}</span>
                  <span className="text-[#E50914] text-xl sm:text-2xl ml-1 font-sans font-bold">s</span>
                </div>
                <div className="text-[10px] sm:text-xs text-gray-400 font-medium uppercase tracking-widest mt-1.5 whitespace-nowrap break-keep">
                  {t.hero.metricAccelLabel}
                </div>
              </div>

              {/* Metric 2: Top Speed */}
              <div className="border-x border-white/10 px-3 sm:px-8 flex flex-col items-center">
                <div className="flex items-baseline justify-center font-black text-3xl sm:text-5xl tracking-tight text-white font-mono tabular-nums">
                  <span className="text-gray-400 text-xl sm:text-2xl mr-0.5">+</span>
                  <span>250</span>
                  <span className="text-[#00E5FF] text-lg sm:text-xl ml-1 font-sans font-bold">mph</span>
                </div>
                <div className="text-[10px] sm:text-xs text-gray-400 font-medium uppercase tracking-widest mt-1.5 whitespace-nowrap break-keep">
                  {t.hero.metricSpeedLabel} <span className="text-gray-500 font-normal">· 400km/h+</span>
                </div>
              </div>

              {/* Metric 3: Range */}
              <div className="flex flex-col items-center">
                <div className="flex items-baseline justify-center font-black text-3xl sm:text-5xl tracking-tight text-white font-mono tabular-nums">
                  <span>620</span>
                  <span className="text-gray-400 text-lg sm:text-xl ml-1 font-sans font-bold">mi</span>
                </div>
                <div className="text-[10px] sm:text-xs text-gray-400 font-medium uppercase tracking-widest mt-1.5 whitespace-nowrap break-keep">
                  {t.hero.metricRangeLabel} <span className="text-gray-500 font-normal">· ~1,000km</span>
                </div>
              </div>
            </div>

            {/* CTA Action Group */}
            <div className="flex items-center gap-4 w-full md:w-auto justify-center">
              <button 
                onClick={() => setModalOpen(true)} 
                className="btn-neon flex-1 md:flex-none px-8 py-4 rounded-2xl text-xs font-bold uppercase tracking-widest text-white shadow-xl text-center cursor-pointer whitespace-nowrap"
              >
                {t.hero.reserveBtn}
              </button>
              <a 
                href="#spacex" 
                className="px-6 py-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-widest text-gray-200 transition-all text-center whitespace-nowrap"
              >
                {t.hero.exploreBtn}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SPACEX ROCKET THRUSTER INTERACTIVE SECTION */}
      <section id="spacex" className="relative w-full py-28 px-6 bg-gradient-to-b from-[#0B0C10] via-[#1F2833]/30 to-[#0B0C10] border-t border-white/5 z-20">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-16">
            
            {/* Left Details Content */}
            <div className="lg:w-1/2 space-y-7">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#E50914]/10 border border-[#E50914]/30 text-[#E50914] text-xs font-bold uppercase tracking-wider">
                <Rocket className="w-3.5 h-3.5" /> <span>{t.spacex.tag}</span>
              </div>
              
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold uppercase tracking-tight text-white leading-[1.15] font-display text-balance break-keep">
                {t.spacex.heading1} <br />
                <span className="text-[#00E5FF] cyan-glow-text">{t.spacex.heading2}</span>
              </h2>

              <p className="text-gray-300 text-sm sm:text-base leading-relaxed break-keep">
                {t.spacex.description}
              </p>

              {/* Interactive Control Panel */}
              <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
                
                {/* Switch toggle */}
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <span className="break-keep">{t.spacex.panelTitle}</span>
                      {thrustValue > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40 font-mono tracking-wider animate-pulse">
                          {t.spacex.armed}
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-gray-400 mt-0.5 break-keep">{t.spacex.panelSubtitle}</p>
                  </div>
                  
                  {/* Mode Toggle Button */}
                  <button 
                    onClick={handleThrusterToggle} 
                    className={`relative inline-flex h-8 w-16 items-center rounded-full transition-colors focus:outline-none cursor-pointer shrink-0 ${
                      thrusterActive ? 'bg-[#E50914] shadow-[0_0_15px_rgba(229,9,20,0.8)]' : 'bg-gray-800'
                    }`}
                    aria-label="Toggle SpaceX Cold-Gas Thrusters"
                  >
                    <span 
                      className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                        thrusterActive ? 'translate-x-9' : 'translate-x-1'
                      }`} 
                    />
                  </button>
                </div>

                {/* Thruster Thrust Slider Control */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-gray-400 uppercase flex items-center gap-1.5 tracking-wider">
                      <Sliders className="w-3.5 h-3.5 text-[#00E5FF]" /> {t.spacex.thrustLabel}
                    </span>
                    <span className="text-[#00E5FF] font-mono tabular-nums tracking-wide">
                      {thrustValue}% {thrustValue === 0 ? t.spacex.vectorStandard : thrustValue === 100 ? t.spacex.vectorOverdrive : t.spacex.vectorActive}
                    </span>
                  </div>
                  <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    value={thrustValue} 
                    onChange={(e) => handleThrustSliderChange(Number(e.target.value))} 
                    className="w-full cursor-pointer" 
                  />
                  
                  {/* Preset quick buttons */}
                  <div className="flex gap-2 pt-1">
                    {[
                      { label: t.spacex.presetOff, val: 0 },
                      { label: t.spacex.presetLaunch, val: 50 },
                      { label: t.spacex.presetWarp, val: 100 }
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        onClick={() => handleThrustSliderChange(preset.val)}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all border cursor-pointer ${
                          thrustValue === preset.val
                            ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF] font-bold shadow-sm'
                            : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dynamic Telemetry Gauge */}
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 text-center font-mono">
                  <div className="bg-black/40 p-3 rounded-xl border border-white/5 flex flex-col justify-center">
                    <div className="text-[10px] sm:text-[11px] text-gray-400 uppercase tracking-wider break-keep">{t.spacex.telemetryAccel}</div>
                    <div className="text-lg sm:text-xl font-bold text-white mt-1 tabular-nums">{simulatedAccel}s</div>
                  </div>
                  <div className="bg-black/40 p-3 rounded-xl border border-white/5 flex flex-col justify-center">
                    <div className="text-[10px] sm:text-[11px] text-gray-400 uppercase tracking-wider break-keep">{t.spacex.telemetryDownforce}</div>
                    <div className="text-lg sm:text-xl font-bold text-[#00E5FF] mt-1 tabular-nums">+{simulatedDownforce} lbs</div>
                  </div>
                  <div className="bg-black/40 p-3 rounded-xl border border-white/5 flex flex-col justify-center">
                    <div className="text-[10px] sm:text-[11px] text-gray-400 uppercase tracking-wider break-keep">{t.spacex.telemetryPSI}</div>
                    <div className="text-lg sm:text-xl font-bold text-gray-200 mt-1 tabular-nums">{gasVesselPSI.toLocaleString()}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Visual Display Graphic */}
            <div className="lg:w-1/2 w-full">
              <div className="relative glass-panel rounded-3xl p-6 border border-white/15 overflow-hidden flex flex-col items-center justify-center min-h-[440px] group">
                
                {/* Space Roadster Background Image Overlay for System Standby Card */}
                <div className="absolute inset-0 z-0">
                  <img 
                    src={BG_IMAGE_URL} 
                    alt="Tesla Roadster Space View" 
                    className="w-full h-full object-cover opacity-45 group-hover:scale-105 transition-transform duration-700 filter brightness-90 saturate-125"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/70 to-[#0B0C10]/40" />
                </div>
                
                {/* Blueprint Graphic HUD Overlay Grid */}
                <div className="absolute inset-0 bg-[radial-gradient(#00E5FF_1px,transparent_1px)] [background-size:24px_24px] opacity-20 pointer-events-none z-0" />
                
                {/* Visual Vehicle Model Graphic & HUD Elements */}
                <div className="relative z-10 w-full flex flex-col items-center">
                  
                  {/* SVG Thruster HUD Overlay Diagram over Car Image */}
                  <div className="relative w-full max-w-md h-64 flex items-center justify-center">
                    <svg className="w-full h-full text-gray-400 transition-all duration-500 drop-shadow-[0_0_15px_rgba(0,229,255,0.4)]" viewBox="0 0 500 250" fill="none">
                      
                      {/* Car Silhouette Edge Tracer */}
                      <path 
                        d="M50 160 C 100 160, 130 110, 200 100 C 270 90, 360 105, 410 130 C 450 145, 470 160, 480 170 L 450 185 L 60 185 Z" 
                        stroke={thrustValue > 0 ? '#00E5FF' : '#55657E'} 
                        strokeWidth="2.5" 
                        fill={thrustValue > 0 ? 'rgba(0, 229, 255, 0.08)' : 'rgba(31, 40, 51, 0.4)'} 
                        className="transition-colors duration-300" 
                      />
                      
                      {/* Wheels */}
                      <circle cx="120" cy="185" r="28" stroke={thrustValue > 0 ? '#00E5FF' : '#55657E'} strokeWidth="3" fill="#0B0C10" fillOpacity="0.85" />
                      <circle cx="120" cy="185" r="14" stroke={thrustValue > 0 ? '#E50914' : '#334155'} strokeWidth="2" fill="#1F2833" />
                      <circle cx="390" cy="185" r="28" stroke={thrustValue > 0 ? '#00E5FF' : '#55657E'} strokeWidth="3" fill="#0B0C10" fillOpacity="0.85" />
                      <circle cx="390" cy="185" r="14" stroke={thrustValue > 0 ? '#E50914' : '#334155'} strokeWidth="2" fill="#1F2833" />
                      
                      {/* Cold Gas Air Thruster Ports on Vehicle */}
                      <circle cx="48" cy="165" r="5" fill="#E50914" className={thrustValue > 0 ? 'animate-ping' : ''} />
                      <circle cx="445" cy="148" r="4" fill="#00E5FF" className={thrustValue > 0 ? 'animate-ping' : ''} />
                      <circle cx="210" cy="102" r="3" fill="#00E5FF" />
                      <circle cx="310" cy="108" r="3" fill="#00E5FF" />

                      {/* Rear Thruster Nozzle & Dynamic Vector Streams */}
                      <g className={`transition-opacity duration-300 ${thrustValue > 0 ? 'opacity-100' : 'opacity-0'}`}>
                        {/* Rear rocket plume */}
                        <path d="M40 162 L5 130" stroke="#00E5FF" strokeWidth={Math.max(2, (thrustValue / 100) * 5)} strokeLinecap="round" className="animate-pulse" />
                        <path d="M40 167 L-15 167" stroke="#00E5FF" strokeWidth={Math.max(3, (thrustValue / 100) * 7)} strokeLinecap="round" className="animate-pulse" />
                        <path d="M40 172 L5 204" stroke="#00E5FF" strokeWidth={Math.max(2, (thrustValue / 100) * 5)} strokeLinecap="round" className="animate-pulse" />
                        
                        {/* Front downforce vector */}
                        <path d="M445 145 L475 110" stroke="#00E5FF" strokeWidth="3" strokeLinecap="round" className="animate-pulse" />
                        <path d="M445 152 L485 165" stroke="#00E5FF" strokeWidth="2.5" strokeLinecap="round" className="animate-pulse" />
                      </g>
                    </svg>
                  </div>

                  {/* Live Status Indicator */}
                  <div className="mt-4 flex items-center gap-3 bg-black/80 backdrop-blur-md px-5 py-2.5 rounded-full border border-white/20 shadow-lg">
                    <span 
                      className={`w-3 h-3 rounded-full transition-all duration-300 ${
                        thrustValue > 0 
                          ? 'bg-[#00E5FF] shadow-[0_0_12px_#00E5FF] animate-ping' 
                          : 'bg-gray-500'
                      }`} 
                    />
                    <span 
                      className={`text-xs font-mono tracking-widest uppercase ${
                        thrustValue > 0 ? 'text-[#00E5FF] font-bold' : 'text-gray-300'
                      }`}
                    >
                      {thrustValue > 0 
                        ? t.spacex.statusActive(thrustValue) 
                        : t.spacex.statusStandby}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BENTO GRID FEATURE SHOWCASE SECTION */}
      <section id="features" className="py-28 px-6 max-w-7xl mx-auto relative z-20">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="text-[#00E5FF] text-xs font-bold uppercase tracking-widest mb-3">
            {t.bento.kicker}
          </div>
          <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white font-display text-balance break-keep leading-tight">
            {t.bento.heading}
          </h2>
          <p className="text-gray-400 text-sm sm:text-base mt-4 text-balance break-keep leading-relaxed">
            {t.bento.subtitle}
          </p>
        </div>

        {/* BENTO GRID CONTAINERS */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">

          {/* Card 1: SpaceX Rocket Thrusters (Large - Spans 2 Cols, 2 Rows) */}
          <div className="lg:col-span-2 md:row-span-2 glass-panel glass-panel-interactive rounded-3xl p-8 relative overflow-hidden flex flex-col justify-between group">
            <div className="absolute -right-8 -bottom-8 opacity-10 group-hover:opacity-25 transition-opacity duration-500 pointer-events-none">
              <Rocket className="w-56 h-56 text-white" />
            </div>
            
            <div className="space-y-4 relative z-10">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#E50914]/20 text-[#E50914] border border-[#E50914]/30 text-[10px] font-bold tracking-widest uppercase">
                  {t.bento.card1Badge}
                </span>
                <span className="text-xs text-gray-400 font-mono">{t.bento.card1Sub}</span>
              </div>
              
              <h3 className="text-3xl font-extrabold text-white tracking-tight font-display text-balance break-keep">
                {t.bento.card1Title}
              </h3>
              
              <p className="text-gray-300 text-sm leading-relaxed max-w-md break-keep">
                {t.bento.card1Desc}
              </p>
            </div>

            <div className="pt-12 relative z-10">
              <div className="grid grid-cols-2 gap-3 text-xs font-mono text-[#00E5FF] pt-4 border-t border-white/10">
                <div className="flex items-center gap-2 break-keep">
                  <Zap className="w-4 h-4 text-[#00E5FF] shrink-0" />
                  <span>{t.bento.card1Feature1}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-300 break-keep">
                  <Flame className="w-4 h-4 text-[#E50914] shrink-0" />
                  <span>{t.bento.card1Feature2}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Removable Glass Roof (Medium - 2 Cols) */}
          <div className="lg:col-span-2 glass-panel glass-panel-interactive rounded-3xl p-8 relative overflow-hidden flex flex-col justify-between group">
            <div className="space-y-3 relative z-10">
              <div className="flex items-center justify-between">
                <div className="text-[#00E5FF] text-xs font-bold tracking-widest uppercase">{t.bento.card2Kicker}</div>
                <Sun className="w-5 h-5 text-amber-400" />
              </div>
              
              <h3 className="text-2xl font-bold text-white font-display text-balance break-keep">
                {t.bento.card2Title}
              </h3>
              
              <p className="text-gray-400 text-sm leading-relaxed max-w-md break-keep">
                {t.bento.card2Desc}
              </p>
            </div>
            
            <div className="mt-8 flex items-center justify-between text-xs text-gray-400 border-t border-white/10 pt-4 break-keep">
              <span className="font-mono text-gray-300">{t.bento.card2Footer}</span>
              <span className="text-[#00E5FF] text-xs font-bold">{t.bento.card2Seats}</span>
            </div>
          </div>

          {/* Card 3: All-Wheel Drive & 10,000 Nm Torque */}
          <div className="lg:col-span-2 glass-panel glass-panel-interactive rounded-3xl p-8 relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="text-[#E50914] text-xs font-bold tracking-widest uppercase">{t.bento.card3Kicker}</div>
              <h3 className="text-2xl font-bold text-white font-display text-balance break-keep">{t.bento.card3Title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed break-keep">
                {t.bento.card3Desc}
              </p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 text-center font-mono">
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <div className="text-lg font-bold text-white tabular-nums">{t.bento.card3Stat1Val}</div>
                <div className="text-[10px] text-gray-400 uppercase break-keep mt-0.5">{t.bento.card3Stat1Sub}</div>
              </div>
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <div className="text-lg font-bold text-[#00E5FF] tabular-nums">{t.bento.card3Stat2Val}</div>
                <div className="text-[10px] text-gray-400 uppercase break-keep mt-0.5">{t.bento.card3Stat2Sub}</div>
              </div>
            </div>
          </div>

          {/* Card 4: 620 Miles Battery Range */}
          <div className="lg:col-span-2 glass-panel glass-panel-interactive rounded-3xl p-8 relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="text-emerald-400 text-xs font-bold tracking-widest uppercase">{t.bento.card4Kicker}</div>
              <h3 className="text-2xl font-bold text-white font-display text-balance break-keep">{t.bento.card4Title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed break-keep">
                {t.bento.card4Desc}
              </p>
            </div>
            <div className="mt-6 flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl text-emerald-400 text-xs font-semibold break-keep">
              <BatteryCharging className="w-5 h-5 shrink-0" />
              <span>{t.bento.card4Footer}</span>
            </div>
          </div>

        </div>
      </section>

      {/* DETAILED SPECIFICATIONS SECTION */}
      <section id="specs" className="py-24 px-6 max-w-7xl mx-auto relative z-20">
        <div className="glass-panel rounded-3xl p-8 sm:p-12 border border-white/10 relative overflow-hidden">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 pb-6 border-b border-white/10">
            <div>
              <div className="text-[#00E5FF] text-xs font-bold uppercase tracking-widest mb-2">{t.specs.kicker}</div>
              <h2 className="text-3xl sm:text-4xl font-extrabold uppercase text-white font-display tracking-tight text-balance break-keep">
                {t.specs.title}
              </h2>
            </div>

            {/* Spec Tab Filter */}
            <div className="flex items-center gap-2 p-1 bg-white/5 rounded-2xl border border-white/10 self-start md:self-auto">
              <button
                onClick={() => setActiveSpecCategory('performance')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeSpecCategory === 'performance'
                    ? 'bg-white text-black shadow-md'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {t.specs.tabPerformance}
              </button>
              <button
                onClick={() => setActiveSpecCategory('powertrain')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeSpecCategory === 'powertrain'
                    ? 'bg-white text-black shadow-md'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {t.specs.tabPowertrain}
              </button>
              <button
                onClick={() => setActiveSpecCategory('aerodynamics')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeSpecCategory === 'aerodynamics'
                    ? 'bg-white text-black shadow-md'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {t.specs.tabAerodynamics}
              </button>
            </div>
          </div>

          {/* Tab Content Tables */}
          {activeSpecCategory === 'performance' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.perfAccel}</div>
                  <div className="text-3xl font-black text-white font-mono mt-1 tabular-nums">1.9 <span className="text-lg font-sans font-medium text-gray-400">s</span></div>
                </div>
                <div className="text-[11px] text-[#00E5FF] mt-2 break-keep">{t.specs.perfAccelSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.perfSpeed}</div>
                  <div className="text-3xl font-black text-white font-mono mt-1 tabular-nums">+250 <span className="text-lg font-sans font-medium text-gray-400">mph</span></div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.perfSpeedSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.perfQuarter}</div>
                  <div className="text-3xl font-black text-[#E50914] font-mono mt-1 tabular-nums">8.8 <span className="text-lg font-sans font-medium text-gray-400">s</span></div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.perfQuarterSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.perfZeroToHundred}</div>
                  <div className="text-3xl font-black text-white font-mono mt-1 tabular-nums">4.2 <span className="text-lg font-sans font-medium text-gray-400">s</span></div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.perfZeroToHundredSub}</div>
              </div>
            </div>
          )}

          {activeSpecCategory === 'powertrain' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.powerBattery}</div>
                  <div className="text-3xl font-black text-white font-mono mt-1 tabular-nums">200 <span className="text-lg font-sans font-medium text-gray-400">kWh</span></div>
                </div>
                <div className="text-[11px] text-emerald-400 mt-2 break-keep">{t.specs.powerBatterySub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.powerDrive}</div>
                  <div className="text-3xl font-black text-white font-mono mt-1">Tri-Motor</div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.powerDriveSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.powerTorque}</div>
                  <div className="text-3xl font-black text-[#00E5FF] font-mono mt-1 tabular-nums">10,000 <span className="text-lg font-sans font-medium text-gray-400">Nm</span></div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.powerTorqueSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.powerCharge}</div>
                  <div className="text-3xl font-black text-white font-mono mt-1 tabular-nums">350 <span className="text-lg font-sans font-medium text-gray-400">kW+</span></div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.powerChargeSub}</div>
              </div>
            </div>
          )}

          {activeSpecCategory === 'aerodynamics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.aeroRoof}</div>
                  <div className="text-2xl font-black text-white font-display mt-1 break-keep">{t.specs.aeroRoofVal}</div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.aeroRoofSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.aeroSeats}</div>
                  <div className="text-2xl font-black text-white font-display mt-1 break-keep">{t.specs.aeroSeatsVal}</div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.aeroSeatsSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.aeroWing}</div>
                  <div className="text-2xl font-black text-[#00E5FF] font-display mt-1 break-keep">{t.specs.aeroWingVal}</div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.aeroWingSub}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wider">{t.specs.aeroCd}</div>
                  <div className="text-3xl font-black text-white font-mono mt-1 tabular-nums">{t.specs.aeroCdVal}</div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2 break-keep">{t.specs.aeroCdSub}</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* STUDIO EXTERIOR COLOR CUSTOMIZER SECTION */}
      <section id="customizer" className="py-24 px-6 bg-[#1F2833]/20 border-t border-b border-white/5 relative z-20">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-12">
            
            {/* Color Controls & Details */}
            <div className="lg:w-1/3 space-y-6">
              <div className="text-[#00E5FF] text-xs font-bold uppercase tracking-widest">
                {t.studio.kicker}
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold uppercase text-white tracking-tight font-display text-balance break-keep leading-tight">
                {t.studio.title}
              </h2>
              <p className="text-gray-400 text-sm leading-relaxed break-keep">
                {t.studio.description}
              </p>

              {/* Color Swatches */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-gray-300 uppercase tracking-wider">{t.studio.paintSelection}</div>
                <div className="flex items-center gap-3">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => setSelectedColor(c)}
                      className={`w-11 h-11 rounded-full transition-all cursor-pointer relative flex items-center justify-center ${
                        selectedColor.hex === c.hex 
                          ? 'ring-2 ring-offset-2 ring-offset-[#0B0C10] ring-white scale-110' 
                          : 'opacity-80 hover:opacity-100 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name[lang]}
                      aria-label={c.name[lang]}
                    >
                      {selectedColor.hex === c.hex && (
                        <Check className={`w-4 h-4 ${c.name.en === 'Pearl White' ? 'text-black' : 'text-white'}`} />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Option Label */}
              <div className="glass-panel p-4 rounded-xl border border-white/10 space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400 uppercase tracking-wider">{t.studio.selectedExterior}</span>
                  <span className="font-bold text-white uppercase font-mono">{selectedColor.name[lang]}</span>
                </div>
                <p className="text-[11px] text-gray-400 break-keep leading-normal">{selectedColor.description[lang]}</p>
              </div>

              {/* Roof & Wheels Configuration */}
              <div className="space-y-3 pt-2">
                <div className="text-xs font-semibold text-gray-300 uppercase tracking-wider">{t.studio.aeroTrim}</div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setRoofOpen(!roofOpen)}
                    className={`p-3 rounded-xl border text-xs font-medium text-left transition-all cursor-pointer ${
                      roofOpen 
                        ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-white' 
                        : 'border-white/10 bg-white/5 text-gray-400 hover:text-white'
                    }`}
                  >
                    <div className="font-bold uppercase text-[10px] text-gray-400">{t.studio.glassRoof}</div>
                    <div className="text-white mt-0.5 break-keep">{roofOpen ? t.studio.roofRemoved : t.studio.roofInstalled}</div>
                  </button>

                  <button
                    onClick={() => setWheelType(wheelType === 'turbine' ? 'arachnid' : 'turbine')}
                    className="p-3 rounded-xl border border-white/10 bg-white/5 text-xs font-medium text-left hover:border-white/20 transition-all cursor-pointer"
                  >
                    <div className="font-bold uppercase text-[10px] text-gray-400">{t.studio.wheels}</div>
                    <div className="text-white mt-0.5 break-keep">{wheelType === 'turbine' ? t.studio.wheelTurbine : t.studio.wheelArachnid}</div>
                  </button>
                </div>
              </div>

            </div>

            {/* Customizer Studio Pure 3D Display Frame */}
            <div className="lg:w-2/3 w-full flex flex-col gap-3">
              <Roadster3DCanvas 
                colorHex={selectedColor.hex}
                glowHex={selectedColor.glowHex}
                roofOpen={roofOpen}
                wheelType={wheelType}
                lang={lang}
              />

              {/* Live Studio Badges & Active Trims below 3D Model */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono px-1">
                <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 shadow-sm">
                  <span 
                    className="w-2.5 h-2.5 rounded-full shadow-sm"
                    style={{ backgroundColor: selectedColor.hex }} 
                  />
                  <span className="text-white font-bold tracking-wider uppercase">
                    {selectedColor.name[lang]}
                  </span>
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-gray-300">
                    <span className="text-[10px] text-gray-400 uppercase">Roof:</span>
                    <span className="text-white font-semibold break-keep">
                      {roofOpen ? (lang === 'ko' ? '오픈에어 (탈착)' : 'Open Air') : (lang === 'ko' ? '쿠페 글래스' : 'Coupe Glass')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-gray-300">
                    <span className="text-[10px] text-gray-400 uppercase">Wheels:</span>
                    <span className="text-[#00E5FF] font-semibold capitalize break-keep">
                      {wheelType === 'turbine' ? (lang === 'ko' ? '터빈 에어로' : 'Turbine Aero') : (lang === 'ko' ? '아라크니드' : 'Arachnid')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* FOOTER CTA SECTION */}
      <footer className="py-24 px-6 border-t border-white/10 text-center relative overflow-hidden z-20">
        <div className="max-w-4xl mx-auto space-y-8 relative z-10">
          <h2 className="text-4xl sm:text-6xl font-black uppercase tracking-tight text-white font-display text-balance break-keep leading-tight">
            {t.footer.title}
          </h2>
          <p className="text-gray-400 text-sm sm:text-base max-w-xl mx-auto text-balance break-keep leading-relaxed">
            {t.footer.description}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={() => setModalOpen(true)} 
              className="btn-neon w-full sm:w-auto px-10 py-4 rounded-2xl text-xs font-bold uppercase tracking-widest text-white shadow-2xl cursor-pointer break-keep"
            >
              {t.footer.reserveBtn}
            </button>
            <a 
              href="#hero" 
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold uppercase tracking-widest text-gray-300 transition-all text-center break-keep"
            >
              {t.footer.backToTop}
            </a>
          </div>
          
          <div className="text-xs text-gray-500 pt-10 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 break-keep">
            <span>{t.footer.copyright}</span>
            <div className="flex items-center gap-6 text-gray-400">
              <a href="#hero" className="hover:text-white transition-colors">{t.footer.privacy}</a>
              <a href="#features" className="hover:text-white transition-colors">{t.footer.careers}</a>
              <a href="#customizer" className="hover:text-white transition-colors">{t.footer.contact}</a>
            </div>
          </div>
        </div>
      </footer>

      {/* INTERACTIVE RESERVATION MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="glass-panel w-full max-w-xl rounded-3xl p-6 sm:p-8 border border-white/20 relative shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Close Button */}
            <button 
              onClick={() => setModalOpen(false)} 
              className="absolute top-6 right-6 text-gray-400 hover:text-white transition-colors p-1 rounded-full hover:bg-white/10 cursor-pointer"
              aria-label="Close Modal"
            >
              <X className="w-5 h-5" />
            </button>

            {reservationSubmitted ? (
              /* Success confirmation state without window.alert */
              <div className="text-center py-6 space-y-6">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(16,185,129,0.4)]">
                  <Check className="w-8 h-8" />
                </div>
                
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-widest text-[#00E5FF]">{t.modal.successBadge}</div>
                  <h3 className="text-2xl font-black uppercase text-white font-display text-balance break-keep">{t.modal.successTitle}</h3>
                  <p className="text-gray-300 text-sm max-w-md mx-auto text-balance break-keep leading-relaxed">
                    {t.modal.successDesc(`${formData.firstName} ${formData.lastName}`)}
                  </p>
                </div>

                {/* Ticket Details */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-left font-mono text-xs space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">{t.modal.resId}</span>
                    <span className="text-[#00E5FF] font-bold tabular-nums">{reservationCode}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">{t.modal.modelEdition}</span>
                    <span className="text-white font-semibold break-keep">
                      {selectedVariant === 'base' ? t.modal.baseTitle : t.modal.foundersTitle}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">{t.modal.spacexPkgStatus}</span>
                    <span className="text-emerald-400 break-keep">{includeSpaceXPkg ? (lang === 'ko' ? '포함 (10개 추진기 장착)' : 'Equipped (10 Thrusters)') : (lang === 'ko' ? '기본 EV' : 'Standard EV')}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">{t.modal.colorFinish}</span>
                    <span className="text-white break-keep">{selectedColor.name[lang]}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">{t.modal.confirmationSent}</span>
                    <span className="text-gray-300">{formData.email}</span>
                  </div>
                </div>

                <button
                  onClick={resetReservation}
                  className="btn-neon w-full py-4 rounded-xl text-xs font-bold uppercase tracking-widest text-white shadow-xl cursor-pointer break-keep"
                >
                  {t.modal.doneBtn}
                </button>
              </div>
            ) : (
              /* Reservation Form */
              <>
                {/* Modal Header */}
                <div>
                  <div className="text-[#00E5FF] text-xs font-bold uppercase tracking-widest">
                    {t.modal.portalBadge}
                  </div>
                  <h3 className="text-2xl font-black uppercase text-white mt-1 font-display text-balance break-keep">
                    {t.modal.title}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1 break-keep leading-relaxed">
                    {t.modal.subtitle}
                  </p>
                </div>

                {/* Edition Select */}
                <div className="grid grid-cols-2 gap-4">
                  <div 
                    onClick={() => setSelectedVariant('base')} 
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                      selectedVariant === 'base'
                        ? 'border-[#E50914] bg-[#E50914]/15 shadow-[0_0_15px_rgba(229,9,20,0.3)]'
                        : 'border-white/10 bg-white/5 hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-white uppercase break-keep">{t.modal.baseTitle}</div>
                      <div className="text-sm font-extrabold text-[#E50914] mt-1 tabular-nums">{t.modal.baseDeposit}</div>
                    </div>
                    <div className="text-[10px] text-gray-400 mt-2 break-keep">{t.modal.baseSub}</div>
                  </div>

                  <div 
                    onClick={() => setSelectedVariant('founders')} 
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                      selectedVariant === 'founders'
                        ? 'border-[#00E5FF] bg-[#00E5FF]/15 shadow-[0_0_15px_rgba(0,229,255,0.3)]'
                        : 'border-white/10 bg-white/5 hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-white uppercase break-keep">{t.modal.foundersTitle}</div>
                      <div className="text-sm font-extrabold text-[#00E5FF] mt-1 tabular-nums">{t.modal.foundersDeposit}</div>
                    </div>
                    <div className="text-[10px] text-gray-400 mt-2 break-keep">{t.modal.foundersSub}</div>
                  </div>
                </div>

                {/* SpaceX thruster addon checkbox */}
                <label className="flex items-center gap-3 p-3.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:border-white/20 transition-colors">
                  <input
                    type="checkbox"
                    checked={includeSpaceXPkg}
                    onChange={(e) => setIncludeSpaceXPkg(e.target.checked)}
                    className="w-4 h-4 text-[#00E5FF] rounded bg-black/40 border-white/20 focus:ring-0 shrink-0"
                  />
                  <div className="text-xs break-keep">
                    <span className="font-bold text-white block">{t.modal.spacexOptionTitle}</span>
                    <span className="block text-[10px] text-gray-400 mt-0.5">{t.modal.spacexOptionSub}</span>
                  </div>
                </label>

                {/* Reservation Form Fields */}
                <form onSubmit={handleReservationSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1 tracking-wider">{t.modal.firstNameLabel}</label>
                      <input 
                        type="text" 
                        required 
                        value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                        placeholder={lang === 'ko' ? '일론' : 'Elon'}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1 tracking-wider">{t.modal.lastNameLabel}</label>
                      <input 
                        type="text" 
                        required 
                        value={formData.lastName}
                        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                        placeholder={lang === 'ko' ? '머스크' : 'Musk'}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1 tracking-wider">{t.modal.emailLabel}</label>
                    <input 
                      type="email" 
                      required 
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="driver@tesla.com"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1 tracking-wider">{t.modal.countryLabel}</label>
                    <select
                      value={formData.country}
                      onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                      className="w-full bg-[#111317] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                    >
                      <option value="South Korea">{lang === 'ko' ? '대한민국 (South Korea)' : 'South Korea'}</option>
                      <option value="United States">{lang === 'ko' ? '미국 (United States)' : 'United States'}</option>
                      <option value="Canada">{lang === 'ko' ? '캐나다 (Canada)' : 'Canada'}</option>
                      <option value="Germany">{lang === 'ko' ? '독일 (Germany)' : 'Germany'}</option>
                      <option value="Japan">{lang === 'ko' ? '일본 (Japan)' : 'Japan'}</option>
                      <option value="United Kingdom">{lang === 'ko' ? '영국 (United Kingdom)' : 'United Kingdom'}</option>
                    </select>
                  </div>

                  {/* Submit Button */}
                  <button 
                    type="submit" 
                    className="btn-neon w-full py-4 rounded-xl text-xs font-bold uppercase tracking-widest text-white shadow-xl mt-4 cursor-pointer break-keep"
                  >
                    {t.modal.submitBtn}
                  </button>
                </form>
              </>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
