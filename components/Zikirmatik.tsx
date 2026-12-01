import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
    Settings, X, RefreshCcw, Check, PenLine, Layers, Trash2, Plus, ChevronLeft, Sliders, AppIcon
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { recordZikirIncrement } from '../services/statsService';
import compassStoneDialImg from '../src/assets/images/compass_stone_dial_1795957682173.jpg';

interface ZikirmatikProps {
    onBack: () => void;
}

const ZIKIR_DATA = [
  { name: "Sübhanallah", arabic: "سُبْحَانَ اللّٰهِ", meaning: "Allah'ı bütün noksan sıfatlardan tenzih ederim." },
  { name: "Elhamdülillah", arabic: "اَلْحَمْدُ لِلّٰهِ", meaning: "Hamd ve şükür yalnızca Allah'a mahsustur." },
  { name: "Allahu Ekber", arabic: "اَللّٰهُ اَكْبَرُ", meaning: "Allah en büyüktür, yüceliği her şeyden üstündür." },
  { name: "Lâ ilâhe illallah", arabic: "لَا اِلٰهَ اِلَّا اللّٰهُ", meaning: "Allah'tan başka ilâh yoktur." },
  { name: "Estağfirullah", arabic: "اَسْتَغْفِرُ اللّٰهَ", meaning: "Allah'tan bağışlanma dilerim." },
  { name: "Salavat-ı Şerif", arabic: "اَللّٰهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ", meaning: "Allah'ım, Efendimiz Muhammed'e salât ve selâm eyle." },
  { name: "Yâ Allah", arabic: "يَا اللّٰهُ", meaning: "Ey Allah'ım." },
  { name: "Hasbünallah", arabic: "حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَكِيلُ", meaning: "Allah bize yeter, O ne güzel vekildir." }
];

const DEFAULT_TESBIHAT = [
  { name: "Sübhanallah", target: 33 },
  { name: "Elhamdülillah", target: 33 },
  { name: "Allahu Ekber", target: 33 }
];

interface TesbihatStep {
    name: string;
    target: number;
}

export const Zikirmatik: React.FC<ZikirmatikProps> = ({ onBack }) => {
  const [count, setCount] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('zikir_count');
      const parsed = saved ? parseInt(saved, 10) : 0;
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  });

  const [target, setTarget] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('zikir_target');
      const parsed = saved ? parseInt(saved, 10) : 33;
      return Number.isNaN(parsed) ? 33 : parsed;
    }
    return 33;
  });

  const { vibrationEnabled, registerBackHandler, isKeyboardOpen } = useApp();

  const [zikirName, setZikirName] = useState(() => {
    if (typeof window !== 'undefined') {
        return localStorage.getItem('zikir_name') || "Sübhanallah";
    }
    return "Sübhanallah";
  });

  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    return registerBackHandler('zikirmatik-settings', () => {
      if (showSettings) {
        setShowSettings(false);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showSettings]);
  const [isTesbihatMode, setIsTesbihatMode] = useState(false);
  const [tesbihatStep, setTesbihatStep] = useState(0);
  const [tesbihatSequence, setTesbihatSequence] = useState<TesbihatStep[]>(() => {
      if (typeof window !== 'undefined') {
          try {
              const saved = localStorage.getItem('custom_tesbihat_sequence');
              if (saved) {
                  const parsed = JSON.parse(saved);
                  if (Array.isArray(parsed) && parsed.length > 0) return parsed;
              }
          } catch {
              // Ignore malformed localStorage
          }
      }
      return DEFAULT_TESBIHAT;
  });

  const tesbihatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimer = () => {
    if (tesbihatTimerRef.current !== null) {
      clearTimeout(tesbihatTimerRef.current);
      tesbihatTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPendingTimer();
  }, []);

  useEffect(() => { localStorage.setItem('zikir_count', count.toString()); }, [count]);
  useEffect(() => { localStorage.setItem('zikir_target', target.toString()); }, [target]);
  useEffect(() => { localStorage.setItem('zikir_name', zikirName); }, [zikirName]);
  useEffect(() => { localStorage.setItem('custom_tesbihat_sequence', JSON.stringify(tesbihatSequence)); }, [tesbihatSequence]);

  const updateGlobalStats = () => {
    const normZikir = normalizeTurkishSearch(zikirName);
    recordZikirIncrement(1, (t) => {
      if (t.type !== 'zikir') return false;
      const normTask = normalizeTurkishSearch(t.text || '');
      return (
        normTask.includes('defa zikir') ||
        normTask.includes(normZikir) ||
        (normZikir.includes('salavat') && normTask.includes('salavat')) ||
        (normZikir.includes('la ilahe illallah') && normTask.includes('kelime-i tevhid'))
      );
    });
  };

  const getZikirDetails = (name: string) => {
    const normalized = normalizeTurkishSearch(name);
    return ZIKIR_DATA.find(z => normalizeTurkishSearch(z.name) === normalized);
  };
  const activeZikirDetail = getZikirDetails(zikirName);

  const handleCount = () => {
    if (isTesbihatMode && tesbihatStep >= tesbihatSequence.length) {
        startTesbihat();
        return;
    }
    if (!isTesbihatMode && target > 0 && count === target) {
        resetCount();
        return;
    }

    const newCount = count + 1;
    updateGlobalStats();

    if (target > 0 && newCount === target) {
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate([80, 40, 80]);
        if (isTesbihatMode) {
            clearPendingTimer();
            const completedStep = tesbihatStep;
            tesbihatTimerRef.current = setTimeout(() => {
                tesbihatTimerRef.current = null;
                const nextStep = completedStep + 1;
                setTesbihatStep(nextStep);
                if (nextStep < tesbihatSequence.length) {
                    setCount(0);
                    setZikirName(tesbihatSequence[nextStep].name);
                    setTarget(tesbihatSequence[nextStep].target);
                } else {
                    const totalStepsCount = tesbihatSequence.reduce((sum, s) => sum + (s.target || 0), 0);
                    setZikirName("Tesbihat Tamamlandı");
                    setCount(totalStepsCount);
                }
            }, 260);
        } else {
            setCount(newCount);
        }
    } else {
        setCount(newCount);
        if (vibrationEnabled && navigator.vibrate) {
            navigator.vibrate(newCount % 33 === 0 ? 55 : 12);
        }
    }
  };

  const resetCount = () => {
    clearPendingTimer();
    setCount(0);
    setShowSettings(false);
    if (isTesbihatMode) startTesbihat();
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(60);
  };

  const handleTargetChange = (newTarget: number) => {
    clearPendingTimer();
    setTarget(newTarget);
    setIsTesbihatMode(false);
  };

  const startTesbihat = () => {
      if (tesbihatSequence.length === 0) return;
      clearPendingTimer();
      setIsTesbihatMode(true);
      setTesbihatStep(0);
      setTarget(tesbihatSequence[0].target);
      setCount(0);
      setZikirName(tesbihatSequence[0].name);
      setShowSettings(false);
  };

  const exitTesbihatMode = () => {
      clearPendingTimer();
      setIsTesbihatMode(false);
      setTesbihatStep(0);
      setTarget(33);
      setCount(0);
      setZikirName("Sübhanallah");
  };

  const updateTesbihatStep = (index: number, field: keyof TesbihatStep, value: string | number) => {
      const newSeq = [...tesbihatSequence];
      newSeq[index] = { ...newSeq[index], [field]: value };
      setTesbihatSequence(newSeq);
  };

  const addTesbihatStep = () => { setTesbihatSequence([...tesbihatSequence, { name: "Yeni Zikir", target: 33 }]); };
  const removeTesbihatStep = (index: number) => {
    if (tesbihatSequence.length <= 1) return;
    setTesbihatSequence(tesbihatSequence.filter((_, i) => i !== index));
  };
  const resetToDefaultTesbihat = () => { setTesbihatSequence(DEFAULT_TESBIHAT); };

  const isCompleted = (isTesbihatMode && tesbihatStep >= tesbihatSequence.length) || (!isTesbihatMode && target > 0 && count === target);
  const percentage = target > 0 ? Math.min(100, (count / target) * 100) : 100;
  const displayPercentage = isCompleted ? 100 : percentage;

  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (displayPercentage / 100) * circumference;

  const currentArabic = activeZikirDetail
    ? activeZikirDetail.arabic
    : (isTesbihatMode && tesbihatStep < tesbihatSequence.length
        ? (getZikirDetails(tesbihatSequence[tesbihatStep].name)?.arabic || "")
        : "");

  const currentMeaning = activeZikirDetail
    ? activeZikirDetail.meaning
    : (isTesbihatMode && tesbihatStep < tesbihatSequence.length
        ? (getZikirDetails(tesbihatSequence[tesbihatStep].name)?.meaning || "")
        : "");

  return (
    <div className="flex flex-col h-full bg-warm-200 dark:bg-slate-950 overflow-hidden relative">
      {/* Compact Header */}
      <header
        className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-50 sticky top-0"
        style={{ paddingTop: "calc(max(var(--sat, 0px), 10px))", paddingBottom: "10px" }}
      >
        <button
          onClick={onBack}
          aria-label="Geri"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <AppIcon icon={ChevronLeft} sizeName="md" />
        </button>
        <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
          Zikirmatik
        </h2>
        <button
          onClick={() => setShowSettings(true)}
          aria-label="Zikir ayarları"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <AppIcon icon={Sliders} sizeName="md" />
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col justify-between px-4 pt-3 pb-4 min-h-0 overflow-y-auto no-scrollbar">
        {/* Top Selection Strip */}
        <div className="shrink-0 space-y-2.5">
          {!isTesbihatMode ? (
            <>
              <div className="w-full overflow-x-auto no-scrollbar">
                <div className="flex gap-1.5">
                  {ZIKIR_DATA.map(item => (
                    <button
                      key={item.name}
                      onClick={() => { setZikirName(item.name); setIsTesbihatMode(false); setCount(0); }}
                      className={`min-h-[40px] px-3.5 rounded-[8px] text-xs font-medium whitespace-nowrap transition-colors border ${
                        zikirName === item.name
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-warm-50/95 dark:bg-slate-900/95 limestone-surface text-slate-700 dark:text-slate-300 border-limestone-200/10 dark:border-slate-800/80 hover:border-emerald-500/40'
                      }`}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={startTesbihat}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-[8px] bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500/40 active:scale-[0.99] transition-all"
              >
                <AppIcon icon={Layers} size={15} className="text-emerald-600 dark:text-emerald-400" />
                <span>Sıralı Tesbihat Başlat (33 · 33 · 33)</span>
              </button>
            </>
          ) : (
            <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface px-4 py-3 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Sıralı Tesbihat · Adım {Math.min(tesbihatStep + 1, tesbihatSequence.length)} / {tesbihatSequence.length}
                </span>
                <button
                  onClick={exitTesbihatMode}
                  className="min-h-[36px] min-w-[44px] text-xs font-medium text-rose-600 dark:text-rose-400 px-2.5 py-1 rounded-[7px] hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  Çıkış
                </button>
              </div>
              <div className="flex gap-1.5">
                {tesbihatSequence.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex-1 h-1.5 rounded-full transition-colors ${
                      tesbihatStep > idx
                        ? 'bg-emerald-600 dark:bg-emerald-400'
                        : tesbihatStep === idx
                          ? 'bg-gold-500'
                          : 'bg-warm-100 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Center Calligraphy & Meaning */}
        <div className="flex-1 flex flex-col items-center justify-center text-center px-3 py-2 min-h-0">
          {isCompleted ? (
            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-medium text-emerald-700 dark:text-emerald-400">
                Allah Kabul Etsin
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Belirlenen zikir hedefi tamamlandı.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-w-xs">
              {currentArabic && (
                <p
                  dir="rtl"
                  className="font-arabic text-slate-900 dark:text-slate-50 leading-relaxed"
                  style={{ fontSize: 'clamp(1.65rem, 4.5vh, 2.35rem)' }}
                >
                  {currentArabic}
                </p>
              )}
              <h3 className="font-display text-xl font-medium text-emerald-700 dark:text-emerald-400">
                {isTesbihatMode ? tesbihatSequence[tesbihatStep]?.name : zikirName}
              </h3>
              {currentMeaning && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {currentMeaning}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Tactile Stone Instrument Dial */}
        <div className="shrink-0 flex flex-col items-center pb-2">
          <div className="relative flex items-center justify-center">
            {/* Reset Button outside dial */}
            <button
              onClick={resetCount}
              aria-label="Sayacı sıfırla"
              className="absolute -top-2 -right-2 z-20 min-w-[44px] min-h-[44px] rounded-full bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 flex items-center justify-center active:scale-90 transition-all shadow-sm"
            >
              <AppIcon icon={RefreshCcw} size={17} />
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.12 }}
              onClick={handleCount}
              className="relative w-[min(58vw,236px)] h-[min(58vw,236px)] sm:w-[252px] sm:h-[252px] rounded-full flex items-center justify-center select-none outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 overflow-hidden bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-md"
            >
              {/* Subtle Basalt & Brass Stone Texture */}
              <img
                src={compassStoneDialImg}
                alt="Zikir Taşı"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
              />
              <div className="absolute inset-0 bg-slate-950/55 pointer-events-none" />

              {/* Precision Progress Ring */}
              <svg viewBox="0 0 260 260" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
                <circle
                  cx="130"
                  cy="130"
                  r={radius}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="6"
                  fill="transparent"
                />
                {target > 0 && (
                  <circle
                    cx="130"
                    cy="130"
                    r={radius}
                    stroke="#B8A57E"
                    strokeWidth="6"
                    fill="transparent"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className="transition-all duration-200 ease-out"
                  />
                )}
              </svg>

              {/* Center Counter Readout */}
              <div className="relative z-10 flex flex-col items-center justify-center text-warm-50 pointer-events-none">
                {isCompleted ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-full bg-emerald-600 flex items-center justify-center text-white">
                      <AppIcon icon={Check} sizeName="lg" strokeWidth={2.5} />
                    </div>
                    <span className="text-xs font-medium text-warm-100/85">
                      {isTesbihatMode ? 'Başa dönmek için dokunun' : 'Sıfırlamak için dokunun'}
                    </span>
                  </div>
                ) : (
                  <>
                    <span className="font-mono text-5xl font-semibold tracking-tight tabular-nums leading-none">
                      {count}
                    </span>
                    <span className="text-xs font-mono text-gold-400 mt-2 tabular-nums">
                      {target > 0 ? `/ ${target}` : 'Serbest'}
                    </span>
                  </>
                )}
              </div>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Settings Bottom Sheet */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-x-0 z-[200] flex items-end justify-center bg-black/50 backdrop-blur-sm"
            style={{
              top: 'var(--vv-offset-top, 0px)',
              height: 'var(--vvh, 100dvh)',
              paddingTop: 'calc(max(var(--sat, 0px), 12px))',
              paddingBottom: isKeyboardOpen ? '0px' : 'calc(var(--sab, 0px) + var(--admob-banner-height, 0px))',
            }}
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface w-full max-w-[430px] rounded-t-[16px] max-h-full flex flex-col border-t border-limestone-200/10 dark:border-slate-800 arch-soft-shadow overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* Sticky Sheet Header */}
              <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2 min-w-0">
                    <AppIcon icon={Settings} sizeName="sm" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                      Zikir Ayarları
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowSettings(false)}
                    aria-label="Kapat"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
                  >
                    <AppIcon icon={X} sizeName="sm" />
                  </button>
                </div>
              </div>

              {/* Scrollable Sheet Body */}
              <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-4">
                <div className="pb-4 border-b border-slate-200/80 dark:border-slate-800">
                  <div className="flex justify-between items-center mb-2.5 gap-2">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Sıralı Tesbihat Adımları
                    </label>
                    <button
                      onClick={resetToDefaultTesbihat}
                      className="min-h-[36px] px-2 text-xs text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <AppIcon icon={RefreshCcw} sizeName="xs" /> Varsayılan
                    </button>
                  </div>

                  <div className="space-y-2 mb-2.5">
                    {tesbihatSequence.map((step, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <input
                          type="text"
                          enterKeyHint="done"
                          value={step.name}
                          onChange={(e) => updateTesbihatStep(idx, 'name', e.target.value)}
                          onFocus={(e) => {
                            const el = e.currentTarget;
                            setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 180);
                          }}
                          className="flex-1 min-w-0 min-h-[42px] bg-warm-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[8px] px-3 text-xs font-medium text-slate-900 dark:text-slate-100 outline-none"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          enterKeyHint="done"
                          value={step.target}
                          onChange={(e) => updateTesbihatStep(idx, 'target', Math.max(1, parseInt(e.target.value, 10) || 1))}
                          onFocus={(e) => {
                            const el = e.currentTarget;
                            setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 180);
                          }}
                          className="w-16 min-h-[42px] bg-warm-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[8px] px-2 text-xs font-mono font-medium text-center text-slate-900 dark:text-slate-100 outline-none shrink-0"
                        />
                        <button
                          onClick={() => removeTesbihatStep(idx)}
                          disabled={tesbihatSequence.length <= 1}
                          aria-label="Adımı sil"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-[8px] disabled:opacity-35 disabled:cursor-not-allowed transition-opacity shrink-0"
                        >
                          <AppIcon icon={Trash2} sizeName="sm" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={addTesbihatStep}
                    className="w-full min-h-[42px] border border-dashed border-slate-300 dark:border-slate-700 rounded-[8px] text-slate-600 dark:text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 hover:border-emerald-600 hover:text-emerald-700 transition-colors"
                  >
                    <AppIcon icon={Plus} sizeName="xs" /> Adım Ekle
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">
                      Özel Zikir Başlığı
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        enterKeyHint="done"
                        value={zikirName}
                        disabled={isTesbihatMode}
                        onChange={(e) => { setZikirName(e.target.value); setIsTesbihatMode(false); }}
                        onFocus={(e) => {
                          const el = e.currentTarget;
                          setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 180);
                        }}
                        className="w-full min-h-[44px] bg-warm-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[8px] px-3.5 pr-10 text-sm font-medium text-slate-900 dark:text-slate-100 disabled:opacity-50 outline-none"
                        placeholder="Zikir ismi..."
                      />
                      <AppIcon icon={PenLine} sizeName="sm" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">
                      Hedef Sayı
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[33, 99, 500, 0].map((t) => (
                        <button
                          key={t}
                          onClick={() => handleTargetChange(t)}
                          className={`min-h-[44px] rounded-[8px] text-xs font-mono font-medium border transition-colors ${
                            target === t
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-warm-200/70 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {t === 0 ? '∞' : t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Pinned Bottom Action */}
              {!isKeyboardOpen && (
                <div className="shrink-0 px-5 pt-3 pb-3 border-t border-slate-200/80 dark:border-slate-800 bg-warm-50/95 dark:bg-slate-900/95">
                  <button
                    onClick={resetCount}
                    className="w-full min-h-[46px] rounded-[8px] bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-medium text-sm flex items-center justify-center gap-2 border border-rose-200 dark:border-rose-900/40 active:scale-[0.99] transition-all"
                  >
                    <AppIcon icon={RefreshCcw} sizeName="sm" /> Sayacı Sıfırla
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
