import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Settings,
  X,
  RefreshCcw,
  Check,
  PenLine,
  Layers,
  Trash2,
  Plus,
  ChevronLeft,
  Sliders,
  Volume2,
  VolumeX,
  Moon,
  Sun,
  History,
  AppIcon,
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { PortalSheet } from './PortalOverlay';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { recordZikirIncrement } from '../services/statsService';
import compassStoneDialImg from '../src/assets/images/compass_stone_dial_1795957682173.jpg';

interface ZikirmatikProps {
  onBack: () => void;
}

interface ZikirSlot {
  id: string;
  name: string;
  arabic?: string;
  meaning?: string;
  count: number;
  target: number;
  updatedAt: number;
}

interface TesbihatStep {
  name: string;
  target: number;
}

const SLOTS_KEY = 'zikir_slots_v1';
const ACTIVE_SLOT_KEY = 'zikir_active_slot_v1';
const SOUND_KEY = 'zikir_sound_enabled';
const HISTORY_KEY = 'zikir_history_v1';
const DRAFT_KEY = 'zikir_start_draft_v1';

const ZIKIR_DATA = [
  { name: 'Sübhanallah', arabic: 'سُبْحَانَ اللّٰهِ', meaning: "Allah'ı bütün noksan sıfatlardan tenzih ederim." },
  { name: 'Elhamdülillah', arabic: 'اَلْحَمْدُ لِلّٰهِ', meaning: "Hamd ve şükür yalnızca Allah'a mahsustur." },
  { name: 'Allahu Ekber', arabic: 'اَللّٰهُ اَكْبَرُ', meaning: 'Allah en büyüktür, yüceliği her şeyden üstündür.' },
  { name: 'Lâ ilâhe illallah', arabic: 'لَا اِلٰهَ اِلَّا اللّٰهُ', meaning: "Allah'tan başka ilâh yoktur." },
  { name: 'Estağfirullah', arabic: 'اَسْتَغْفِرُ اللّٰهَ', meaning: "Allah'tan bağışlanma dilerim." },
  { name: 'Salavat-ı Şerif', arabic: 'اَللّٰهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ', meaning: "Allah'ım, Efendimiz Muhammed'e salât ve selâm eyle." },
  { name: 'Yâ Allah', arabic: 'يَا اللّٰهُ', meaning: "Ey Allah'ım." },
  { name: 'Hasbünallah', arabic: 'حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَكِيلُ', meaning: 'Allah bize yeter, O ne güzel vekildir.' },
];

const DEFAULT_TESBIHAT: TesbihatStep[] = [
  { name: 'Sübhanallah', target: 33 },
  { name: 'Elhamdülillah', target: 33 },
  { name: 'Allahu Ekber', target: 33 },
];

const getTodayISO = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const loadInitialSlots = (): { slots: ZikirSlot[]; activeId: string } => {
  const fallback: ZikirSlot = {
    id: 'slot_default_1',
    name: localStorage.getItem('zikir_name') || 'Sübhanallah',
    arabic: undefined,
    meaning: undefined,
    count: Math.max(0, parseInt(localStorage.getItem('zikir_count') || '0', 10) || 0),
    target: Math.max(0, parseInt(localStorage.getItem('zikir_target') || '33', 10) || 33),
    updatedAt: Date.now(),
  };

  let slots: ZikirSlot[] = [fallback];
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        slots = parsed.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string');
      }
    }
  } catch {
    slots = [fallback];
  }

  let activeId = localStorage.getItem(ACTIVE_SLOT_KEY) || slots[0].id;
  if (!slots.some((s) => s.id === activeId)) {
    activeId = slots[0].id;
  }
  return { slots, activeId };
};

const loadHistory = (): Record<string, number> => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return {};
};

let sharedAudioCtx: AudioContext | null = null;
const playBeadSound = (milestone: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = milestone ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(milestone ? 660 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(milestone ? 880 : 210, now + (milestone ? 0.14 : 0.045));
    gain.gain.setValueAtTime(milestone ? 0.14 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (milestone ? 0.16 : 0.05));
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + (milestone ? 0.17 : 0.055));
  } catch {
    // ignore WebAudio failures
  }
};

export const Zikirmatik: React.FC<ZikirmatikProps> = ({ onBack }) => {
  const { vibrationEnabled, registerBackHandler, isKeyboardOpen } = useApp();

  const initial = useMemo(() => loadInitialSlots(), []);
  const [slots, setSlots] = useState<ZikirSlot[]>(initial.slots);
  const [activeSlotId, setActiveSlotId] = useState<string>(initial.activeId);

  const activeSlot = useMemo(
    () => slots.find((s) => s.id === activeSlotId) || slots[0],
    [slots, activeSlotId]
  );

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [nightFocusMode, setNightFocusMode] = useState<boolean>(false);
  const [zikirHistory, setZikirHistory] = useState<Record<string, number>>(() => loadHistory());

  const [showSettings, setShowSettings] = useState(false);
  const [showAddSlotModal, setShowAddSlotModal] = useState(false);
  const [newSlotName, setNewSlotName] = useState('');
  const [newSlotTarget, setNewSlotTarget] = useState(33);

  const [isTesbihatMode, setIsTesbihatMode] = useState(false);
  const [tesbihatStep, setTesbihatStep] = useState(0);
  const [tesbihatCount, setTesbihatCount] = useState(0);
  const [tesbihatSequence, setTesbihatSequence] = useState<TesbihatStep[]>(() => {
    try {
      const saved = localStorage.getItem('custom_tesbihat_sequence');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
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

  // Check Esmaül Hüsna draft handoff on mount
  useEffect(() => {
    try {
      const rawDraft = localStorage.getItem(DRAFT_KEY);
      if (!rawDraft) return;
      localStorage.removeItem(DRAFT_KEY);
      const parsed = JSON.parse(rawDraft);
      if (!parsed || typeof parsed.name !== 'string') return;

      const draftName = parsed.name.trim();
      const draftTarget = Math.max(0, Number(parsed.target) || 33);
      setIsTesbihatMode(false);

      const baseSlots = initial.slots;
      const existing = baseSlots.find(
        (s) => normalizeTurkishSearch(s.name) === normalizeTurkishSearch(draftName)
      );
      if (existing) {
        const updated = baseSlots.map((s) =>
          s.id === existing.id
            ? {
                ...s,
                arabic: parsed.arabic || s.arabic,
                meaning: parsed.meaning || s.meaning,
                target: draftTarget || s.target,
                updatedAt: Date.now(),
              }
            : s
        );
        setSlots(updated);
        setActiveSlotId(existing.id);
      } else {
        const created: ZikirSlot = {
          id: `slot_${Date.now()}`,
          name: draftName,
          arabic: parsed.arabic,
          meaning: parsed.meaning,
          count: 0,
          target: draftTarget,
          updatedAt: Date.now(),
        };
        setSlots([created, ...baseSlots].slice(0, 12));
        setActiveSlotId(created.id);
      }
    } catch {
      // ignore malformed draft
    }
  }, [initial.slots]);

  useEffect(() => {
    return registerBackHandler('zikirmatik-modals', () => {
      if (showAddSlotModal) {
        setShowAddSlotModal(false);
        return true;
      }
      if (showSettings) {
        setShowSettings(false);
        return true;
      }
      if (nightFocusMode) {
        setNightFocusMode(false);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showSettings, showAddSlotModal, nightFocusMode]);

  useEffect(() => {
    try {
      localStorage.setItem(SLOTS_KEY, JSON.stringify(slots));
      localStorage.setItem(ACTIVE_SLOT_KEY, activeSlotId);
      if (activeSlot) {
        localStorage.setItem('zikir_count', String(activeSlot.count));
        localStorage.setItem('zikir_target', String(activeSlot.target));
        localStorage.setItem('zikir_name', activeSlot.name);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [slots, activeSlotId, activeSlot]);

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_KEY, String(soundEnabled));
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(zikirHistory));
    } catch {
      // ignore
    }
  }, [zikirHistory]);

  useEffect(() => {
    try {
      localStorage.setItem('custom_tesbihat_sequence', JSON.stringify(tesbihatSequence));
    } catch {
      // ignore
    }
  }, [tesbihatSequence]);

  const currentName = isTesbihatMode
    ? tesbihatStep < tesbihatSequence.length
      ? tesbihatSequence[tesbihatStep].name
      : 'Tesbihat Tamamlandı'
    : activeSlot.name;

  const currentCount = isTesbihatMode ? tesbihatCount : activeSlot.count;
  const currentTarget = isTesbihatMode
    ? tesbihatSequence[tesbihatStep]?.target || 33
    : activeSlot.target;

  const updateGlobalAndDailyStats = (label: string) => {
    const normZikir = normalizeTurkishSearch(label);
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
    const todayKey = getTodayISO();
    setZikirHistory((prev) => ({
      ...prev,
      [todayKey]: (prev[todayKey] || 0) + 1,
    }));
  };

  const getZikirDetails = (name: string) => {
    const normalized = normalizeTurkishSearch(name);
    return ZIKIR_DATA.find((z) => normalizeTurkishSearch(z.name) === normalized);
  };

  const updateActiveSlot = (updater: (slot: ZikirSlot) => ZikirSlot) => {
    setSlots((prev) => prev.map((s) => (s.id === activeSlot.id ? updater(s) : s)));
  };

  const handleCount = () => {
    if (tesbihatTimerRef.current !== null) return;

    if (isTesbihatMode) {
      if (tesbihatStep >= tesbihatSequence.length) {
        startTesbihat();
        return;
      }
      const nextVal = tesbihatCount + 1;
      updateGlobalAndDailyStats(currentName);
      const isHit = currentTarget > 0 && nextVal === currentTarget;
      if (soundEnabled) playBeadSound(isHit);

      if (isHit) {
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate([80, 40, 80]);
        clearPendingTimer();
        const completedStep = tesbihatStep;
        tesbihatTimerRef.current = setTimeout(() => {
          tesbihatTimerRef.current = null;
          const nextStep = completedStep + 1;
          setTesbihatStep(nextStep);
          if (nextStep < tesbihatSequence.length) {
            setTesbihatCount(0);
          } else {
            const totalStepsCount = tesbihatSequence.reduce((sum, s) => sum + (s.target || 0), 0);
            setTesbihatCount(totalStepsCount);
          }
        }, 250);
      } else {
        setTesbihatCount(nextVal);
        if (vibrationEnabled && navigator.vibrate) {
          navigator.vibrate(nextVal % 33 === 0 ? 55 : 12);
        }
      }
      return;
    }

    if (currentTarget > 0 && currentCount >= currentTarget) {
      resetCount();
      return;
    }

    const nextVal = currentCount + 1;
    updateGlobalAndDailyStats(activeSlot.name);
    const isHit = currentTarget > 0 && nextVal === currentTarget;
    if (soundEnabled) playBeadSound(isHit || nextVal % 33 === 0);

    updateActiveSlot((s) => ({ ...s, count: nextVal, updatedAt: Date.now() }));
    if (vibrationEnabled && navigator.vibrate) {
      navigator.vibrate(isHit ? [80, 40, 80] : nextVal % 33 === 0 ? 55 : 12);
    }
  };

  const resetCount = () => {
    clearPendingTimer();
    if (isTesbihatMode) {
      startTesbihat();
    } else {
      updateActiveSlot((s) => ({ ...s, count: 0, updatedAt: Date.now() }));
    }
    setShowSettings(false);
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(60);
  };

  const handleTargetChange = (newTarget: number) => {
    clearPendingTimer();
    setIsTesbihatMode(false);
    updateActiveSlot((s) => ({ ...s, target: newTarget, updatedAt: Date.now() }));
  };

  const handleSelectPreset = (item: (typeof ZIKIR_DATA)[number]) => {
    setIsTesbihatMode(false);
    const existing = slots.find((s) => normalizeTurkishSearch(s.name) === normalizeTurkishSearch(item.name));
    if (existing) {
      setActiveSlotId(existing.id);
    } else {
      const created: ZikirSlot = {
        id: `slot_${Date.now()}`,
        name: item.name,
        arabic: item.arabic,
        meaning: item.meaning,
        count: 0,
        target: 33,
        updatedAt: Date.now(),
      };
      setSlots((prev) => [created, ...prev]);
      setActiveSlotId(created.id);
    }
  };

  const handleCreateSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSlotName.trim();
    if (!trimmed) return;
    const preset = getZikirDetails(trimmed);
    const created: ZikirSlot = {
      id: `slot_${Date.now()}`,
      name: trimmed,
      arabic: preset?.arabic,
      meaning: preset?.meaning,
      count: 0,
      target: Math.max(0, newSlotTarget),
      updatedAt: Date.now(),
    };
    setSlots((prev) => [created, ...prev].slice(0, 12));
    setActiveSlotId(created.id);
    setIsTesbihatMode(false);
    setNewSlotName('');
    setNewSlotTarget(33);
    setShowAddSlotModal(false);
  };

  const handleDeleteSlot = (id: string) => {
    if (slots.length <= 1) return;
    const next = slots.filter((s) => s.id !== id);
    setSlots(next);
    if (activeSlotId === id) {
      setActiveSlotId(next[0].id);
    }
  };

  const startTesbihat = () => {
    if (tesbihatSequence.length === 0) return;
    setTesbihatSequence((prev) =>
      prev.map((step) => ({
        ...step,
        name: step.name.trim() || 'Zikir',
        target: Math.max(1, step.target || 1),
      }))
    );
    clearPendingTimer();
    setIsTesbihatMode(true);
    setTesbihatStep(0);
    setTesbihatCount(0);
    setShowSettings(false);
  };

  const exitTesbihatMode = () => {
    clearPendingTimer();
    setIsTesbihatMode(false);
    setTesbihatStep(0);
    setTesbihatCount(0);
  };

  const updateTesbihatStep = (index: number, field: keyof TesbihatStep, value: string | number) => {
    const newSeq = [...tesbihatSequence];
    newSeq[index] = { ...newSeq[index], [field]: value };
    setTesbihatSequence(newSeq);
  };

  const addTesbihatStep = () => {
    setTesbihatSequence([...tesbihatSequence, { name: 'Yeni Zikir', target: 33 }]);
  };

  const removeTesbihatStep = (index: number) => {
    if (tesbihatSequence.length <= 1) return;
    const nextSeq = tesbihatSequence.filter((_, i) => i !== index);
    setTesbihatSequence(nextSeq);
    if (isTesbihatMode) {
      clearPendingTimer();
      if (index < tesbihatStep) {
        setTesbihatStep((s) => Math.max(0, s - 1));
      } else if (index === tesbihatStep) {
        const clampedIdx = Math.min(tesbihatStep, nextSeq.length - 1);
        setTesbihatStep(clampedIdx);
        setTesbihatCount((c) => Math.min(c, nextSeq[clampedIdx].target));
      }
    }
  };

  const resetToDefaultTesbihat = () => {
    setTesbihatSequence(DEFAULT_TESBIHAT);
    if (isTesbihatMode) {
      clearPendingTimer();
      setTesbihatStep(0);
      setTesbihatCount(0);
    }
  };

  const isCompleted =
    (isTesbihatMode && tesbihatStep >= tesbihatSequence.length) ||
    (!isTesbihatMode && currentTarget > 0 && currentCount >= currentTarget);
  const percentage = currentTarget > 0 ? Math.min(100, (currentCount / currentTarget) * 100) : 100;
  const displayPercentage = isCompleted ? 100 : percentage;

  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (displayPercentage / 100) * circumference;

  const activePreset = getZikirDetails(currentName);
  const currentArabic = isTesbihatMode
    ? activePreset?.arabic || ''
    : activeSlot.arabic || activePreset?.arabic || '';
  const currentMeaning = isTesbihatMode
    ? activePreset?.meaning || ''
    : activeSlot.meaning || activePreset?.meaning || '';

  const last7Days = useMemo(() => {
    const out: { key: string; label: string; value: number }[] = [];
    const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      out.push({
        key,
        label: i === 0 ? 'Bugün' : dayNames[d.getDay()],
        value: zikirHistory[key] || 0,
      });
    }
    return out;
  }, [zikirHistory]);

  const maxHistoryVal = Math.max(1, ...last7Days.map((d) => d.value));
  const sevenDayTotal = last7Days.reduce((sum, d) => sum + d.value, 0);

  return (
    <div
      className={`flex flex-col h-full overflow-hidden relative transition-colors duration-300 ${
        nightFocusMode ? 'bg-black text-slate-300' : 'bg-warm-200 dark:bg-slate-950'
      }`}
    >
      {/* Compact Header */}
      <header
        className={`flex items-center justify-between px-3 backdrop-blur-md border-b shrink-0 z-50 sticky top-0 transition-colors ${
          nightFocusMode
            ? 'bg-black/95 border-slate-900'
            : 'bg-warm-200/95 dark:bg-slate-950/95 border-slate-200/80 dark:border-slate-800'
        }`}
        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
      >
        <button
          onClick={onBack}
          aria-label="Geri"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <AppIcon icon={ChevronLeft} sizeName="md" />
        </button>

        <div className="text-center truncate flex-1 px-2">
          <h2
            className={`font-display text-lg font-medium truncate ${
              nightFocusMode ? 'text-slate-300' : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            Zikirmatik
          </h2>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? 'Zikir sesini kapat' : 'Zikir sesini aç'}
            className={`min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center transition-colors ${
              soundEnabled
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <AppIcon icon={soundEnabled ? Volume2 : VolumeX} size={18} />
          </button>

          <button
            type="button"
            onClick={() => setNightFocusMode((prev) => !prev)}
            aria-label={nightFocusMode ? 'Normal görünüme dön' : 'Gece odak modu'}
            className={`min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center transition-colors ${
              nightFocusMode ? 'text-amber-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <AppIcon icon={nightFocusMode ? Sun : Moon} size={18} />
          </button>

          <button
            onClick={() => setShowSettings(true)}
            aria-label="Zikir ayarları"
            className="min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
          >
            <AppIcon icon={Sliders} sizeName="md" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col px-4 pt-3 pb-4 min-h-0 overflow-y-auto no-scrollbar gap-3">
        {/* Top Multi-Slot & Preset Strip (hidden in Night Focus Mode) */}
        {!nightFocusMode && (
          <div className="shrink-0 space-y-2.5">
            {!isTesbihatMode ? (
              <>
                {/* Active Multi-Slot Switcher */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setShowAddSlotModal(true)}
                    className="min-h-[38px] px-3 rounded-[8px] text-xs font-semibold whitespace-nowrap bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-600/25 flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
                  >
                    <Plus size={14} />
                    <span>Yeni Slot</span>
                  </button>

                  {slots.map((slot) => {
                    const isActive = slot.id === activeSlot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setActiveSlotId(slot.id)}
                        className={`min-h-[38px] px-3 rounded-[8px] text-xs font-medium whitespace-nowrap flex items-center gap-2 transition-colors border shrink-0 ${
                          isActive
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-warm-50/95 dark:bg-slate-900/95 limestone-surface text-slate-700 dark:text-slate-300 border-limestone-200/10 dark:border-slate-800/80'
                        }`}
                      >
                        <span className="max-w-[110px] truncate">{slot.name}</span>
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            isActive ? 'text-emerald-100' : 'text-slate-400'
                          }`}
                        >
                          {slot.count}/{slot.target > 0 ? slot.target : '∞'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Classic Presets */}
                <div className="w-full overflow-x-auto no-scrollbar">
                  <div className="flex gap-1.5">
                    {ZIKIR_DATA.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => handleSelectPreset(item)}
                        className={`min-h-[34px] px-2.5 rounded-[7px] text-[11px] font-medium whitespace-nowrap transition-colors border ${
                          activeSlot.name === item.name
                            ? 'bg-gold-500/15 text-gold-600 dark:text-gold-400 border-gold-500/40'
                            : 'bg-warm-100/70 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-slate-200/70 dark:border-slate-800'
                        }`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={startTesbihat}
                  className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-[8px] bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500/40 active:scale-[0.99] transition-all"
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
                  {tesbihatSequence.map((_, idx) => (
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
        )}

        {/* Center Calligraphy & Meaning */}
        <div className="shrink-0 my-auto flex flex-col items-center justify-center text-center px-3 py-2">
          {isCompleted ? (
            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-medium text-emerald-600 dark:text-emerald-400">
                Allah Kabul Etsin
              </h3>
              <p className={`text-sm ${nightFocusMode ? 'text-slate-400' : 'text-slate-600 dark:text-slate-400'}`}>
                Belirlenen zikir hedefi tamamlandı.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-w-xs">
              {currentArabic && (
                <p
                  dir="rtl"
                  className={`font-arabic leading-relaxed ${
                    nightFocusMode ? 'text-slate-200' : 'text-slate-900 dark:text-slate-50'
                  }`}
                  style={{ fontSize: 'clamp(1.65rem, 4.5vh, 2.35rem)' }}
                >
                  {currentArabic}
                </p>
              )}
              <h3
                className={`font-display text-xl font-medium ${
                  nightFocusMode ? 'text-emerald-400/90' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {currentName}
              </h3>
              {currentMeaning && !nightFocusMode && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {currentMeaning}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Tactile Stone Instrument Dial */}
        <div className="shrink-0 flex flex-col items-center pt-2 pb-2">
          <div className="relative flex items-center justify-center">
            {!nightFocusMode && (
              <button
                onClick={resetCount}
                aria-label="Sayacı sıfırla"
                className="absolute -top-2 -right-2 z-20 min-w-[44px] min-h-[44px] rounded-full bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 flex items-center justify-center active:scale-90 transition-all shadow-sm"
              >
                <AppIcon icon={RefreshCcw} size={17} />
              </button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.12 }}
              onClick={handleCount}
              className={`relative w-[min(58vw,236px)] h-[min(58vw,236px)] sm:w-[252px] sm:h-[252px] rounded-full flex items-center justify-center select-none outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 overflow-hidden shadow-md ${
                nightFocusMode
                  ? 'bg-neutral-950 border border-neutral-800'
                  : 'bg-slate-900 border border-slate-300 dark:border-slate-700'
              }`}
            >
              {!nightFocusMode && (
                <>
                  <img
                    src={compassStoneDialImg}
                    alt="Zikir Taşı"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-slate-950/55 pointer-events-none" />
                </>
              )}

              {/* Precision Progress Ring */}
              <svg viewBox="0 0 260 260" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
                <circle
                  cx="130"
                  cy="130"
                  r={radius}
                  stroke={nightFocusMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.12)'}
                  strokeWidth="6"
                  fill="transparent"
                />
                {currentTarget > 0 && (
                  <circle
                    cx="130"
                    cy="130"
                    r={radius}
                    stroke={nightFocusMode ? '#34d399' : '#B8A57E'}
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
              <div
                className={`relative z-10 flex flex-col items-center justify-center pointer-events-none ${
                  nightFocusMode ? 'text-slate-200' : 'text-warm-50'
                }`}
              >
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
                      {currentCount}
                    </span>
                    <span
                      className={`text-xs font-mono mt-2 tabular-nums ${
                        nightFocusMode ? 'text-slate-500' : 'text-gold-400'
                      }`}
                    >
                      {currentTarget > 0 ? `/ ${currentTarget}` : 'Serbest'}
                    </span>
                  </>
                )}
              </div>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Add New Zikir Slot Bottom Sheet */}
      <PortalSheet
        isOpen={showAddSlotModal}
        onClose={() => setShowAddSlotModal(false)}
        maxWidthClass="max-w-[440px]"
        heightClass="max-h-[min(80dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel="Yeni Zikir Slotu"
      >
        <form onSubmit={handleCreateSlot} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
            <div className="flex justify-between items-center">
              <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                Yeni Zikir Ekle
              </h3>
              <button
                type="button"
                onClick={() => setShowAddSlotModal(false)}
                className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                Zikir Adı
              </label>
              <input
                type="text"
                value={newSlotName}
                onChange={(e) => setNewSlotName(e.target.value)}
                placeholder="Ör. Yâ Fettâh, Salavat-ı Şerif..."
                className="w-full min-h-[44px] px-3.5 rounded-[9px] bg-warm-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                Hedef Sayı
              </label>
              <div className="grid grid-cols-5 gap-2">
                {[33, 99, 100, 500, 0].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setNewSlotTarget(val)}
                    className={`min-h-[42px] rounded-[8px] text-xs font-mono font-medium border ${
                      newSlotTarget === val
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {val === 0 ? '∞' : val}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 shrink-0">
            <button
              type="submit"
              disabled={!newSlotName.trim()}
              className="w-full min-h-[46px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Plus size={16} />
              <span>Slot Oluştur ve Başla</span>
            </button>
          </div>
        </form>
      </PortalSheet>

      {/* Settings Bottom Sheet */}
      <PortalSheet
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        maxWidthClass="max-w-[480px] sm:max-w-[560px]"
        heightClass="max-h-[min(88dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel="Zikir Ayarları"
      >
        <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2 min-w-0">
              <AppIcon icon={Settings} sizeName="sm" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                Zikir Ayarları ve Geçmiş
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              aria-label="Kapat"
              className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
            >
              <AppIcon icon={X} sizeName="sm" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-5">
          {/* 7-Day Zikir History Mini Chart */}
          <div className="p-3.5 rounded-[10px] bg-warm-200/60 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <History size={15} className="text-emerald-600 dark:text-emerald-400" />
                <span>Son 7 Gün Zikir Geçmişi</span>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {sevenDayTotal.toLocaleString('tr-TR')} zikir
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2">
              {last7Days.map((d) => {
                const hPct = d.value > 0 ? Math.max(12, Math.round((d.value / maxHistoryVal) * 100)) : 4;
                return (
                  <div key={d.key} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {d.value > 0 ? d.value : ''}
                    </span>
                    <div
                      className={`w-full rounded-t-[4px] transition-all ${
                        d.value > 0 ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-slate-300/60 dark:bg-slate-700/60'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Zikir Slots Management */}
          <div className="space-y-2 pb-4 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Kayıtlı Zikir Slotları ({slots.length})
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  setShowAddSlotModal(true);
                }}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1"
              >
                <Plus size={13} /> Ekle
              </button>
            </div>
            <div className="space-y-1.5">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-warm-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlotId(slot.id);
                      setIsTesbihatMode(false);
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block truncate">
                      {slot.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {slot.count} / {slot.target > 0 ? slot.target : '∞'}
                    </span>
                  </button>
                  {slots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSlot(slot.id)}
                      aria-label={`${slot.name} slotunu sil`}
                      className="min-w-[36px] min-h-[36px] rounded-[7px] flex items-center justify-center text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Active Slot Name & Target */}
          <div className="space-y-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">
                Aktif Zikir Başlığı
              </label>
              <div className="relative">
                <input
                  type="text"
                  enterKeyHint="done"
                  value={activeSlot.name}
                  disabled={isTesbihatMode}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    updateActiveSlot((s) => ({ ...s, name: nextName, updatedAt: Date.now() }));
                    setIsTesbihatMode(false);
                  }}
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
                    type="button"
                    onClick={() => handleTargetChange(t)}
                    className={`min-h-[44px] rounded-[8px] text-xs font-mono font-medium border transition-colors ${
                      currentTarget === t && !isTesbihatMode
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

          {/* Sequential Tesbihat Editor */}
          <div>
            <div className="flex justify-between items-center mb-2.5 gap-2">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Sıralı Tesbihat Adımları
              </label>
              <button
                type="button"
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
                    className="flex-1 min-w-0 min-h-[42px] bg-warm-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[8px] px-3 text-xs font-medium text-slate-900 dark:text-slate-100 outline-none"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    enterKeyHint="done"
                    value={step.target > 0 ? step.target : ''}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      updateTesbihatStep(idx, 'target', digits ? Math.min(9999, parseInt(digits, 10)) : 0);
                    }}
                    onBlur={() => {
                      if (!step.target || step.target < 1) {
                        updateTesbihatStep(idx, 'target', 1);
                      }
                    }}
                    className="w-16 min-h-[42px] bg-warm-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[8px] px-2 text-xs font-mono font-medium text-center text-slate-900 dark:text-slate-100 outline-none shrink-0"
                  />
                  <button
                    type="button"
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
              type="button"
              onClick={addTesbihatStep}
              className="w-full min-h-[42px] border border-dashed border-slate-300 dark:border-slate-700 rounded-[8px] text-slate-600 dark:text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 hover:border-emerald-600 hover:text-emerald-700 transition-colors"
            >
              <AppIcon icon={Plus} sizeName="xs" /> Adım Ekle
            </button>
          </div>
        </div>

        {!isKeyboardOpen && (
          <div className="shrink-0 px-5 pt-3 pb-3 border-t border-slate-200/80 dark:border-slate-800 bg-warm-50/95 dark:bg-slate-900/95">
            <button
              type="button"
              onClick={resetCount}
              className="w-full min-h-[46px] rounded-[8px] bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-medium text-sm flex items-center justify-center gap-2 border border-rose-200 dark:border-rose-900/40 active:scale-[0.99] transition-all"
            >
              <AppIcon icon={RefreshCcw} sizeName="sm" /> Aktif Sayacı Sıfırla
            </button>
          </div>
        )}
      </PortalSheet>
    </div>
  );
};
