import React, { useState, useEffect, useRef } from 'react';
import {
  askIslamicQuestion,
  askIslamicQuestionStream,
  AssistantChatMessage,
  GeminiServiceError,
} from '../services/geminiService';
import {
  Send, Loader2, MessageCircle, Trash2, ChevronLeft, User, Bot,
  RefreshCcw, Copy, Check, Share2, BookOpen, Clock, Coins, Hand, X, ChevronRight, AppIcon,
  Flag, AlertTriangle, Pin, Plus, History, ArrowRight
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { PortalDialog, PortalSheet } from './PortalOverlay';
import { launchExternalUri } from '../services/ratingService';
import { AppTab } from '../types';
import { copyTextToClipboard } from '../utils/appHelpers';
import { openShareSheet } from '../services/shareService';

interface GeminiAssistantProps {
  onBack: () => void;
}

interface TopicCardConfig {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  questions: string[];
}

interface ConversationThread {
  id: string;
  title: string;
  topic: string | null;
  messages: AssistantChatMessage[];
  updatedAt: number;
}

interface PinnedNote {
  id: string;
  title: string;
  text: string;
  createdAt: number;
}

const TOPIC_CARDS: TopicCardConfig[] = [
  {
    id: 'namaz',
    title: 'Namaz & Abdest',
    subtitle: 'Farzlar, sehiv ve kaza',
    icon: Clock,
    questions: [
      'Namazın farzları ve vacipleri nelerdir?',
      'Sehiv secdesi hangi durumlarda ve nasıl yapılır?',
      'Seferi iken namazlar nasıl kısaltılır?',
      'Kaza namazı nasıl niyet edilip kılınır?',
    ],
  },
  {
    id: 'oruc-zekat',
    title: 'Oruç & Zekât',
    subtitle: 'Nisap, fidye ve ibadetler',
    icon: Coins,
    questions: [
      'Zekât kimlere verilir ve nisap miktarı nedir?',
      'Orucu bozan ve kaza gerektiren durumlar nelerdir?',
      'Fitre kimler üzerine vaciptir, ne zaman verilir?',
      'Altın ve birikim üzerinden zekât nasıl hesaplanır?',
    ],
  },
  {
    id: 'kuran-hadis',
    title: 'Kur’an & Hadis',
    subtitle: 'Ayet mealleri ve sünnet',
    icon: BookOpen,
    questions: [
      'Sabır ve tevekkül hakkında Kur’an ayetleri nelerdir?',
      'Ayetel Kürsî’nin anlamı ve fazileti nedir?',
      'Güzel ahlak ile ilgili sahih hadisler hangileridir?',
      'Kul hakkı ve helal kazanç hakkında İslam ne buyurur?',
    ],
  },
  {
    id: 'fikih-dua',
    title: 'Günlük Fıkıh & Dua',
    subtitle: 'Günlük yaşam ve adab',
    icon: Hand,
    questions: [
      'Sabah ve akşam okunacak kısa sünnet dualar nelerdir?',
      'Cuma gününün sünnetleri ve adabı nelerdir?',
      'Hasta ziyareti ve taziye adabı nasıl olmalıdır?',
      'Tevbe ve istiğfar nasıl yapılmalıdır?',
    ],
  },
];

const CHAT_STORAGE_KEY = 'gemini_chat_data';
const THREADS_STORAGE_KEY = 'gemini_threads_v1';
const PINNED_NOTES_KEY = 'gemini_pinned_notes_v1';
const CHAT_TTL_MS = 24 * 60 * 60 * 1000;

interface ParsedResponseParts {
  bodyLines: string[];
  citationLine: string | null;
}

const parseResponseText = (rawText: string): ParsedResponseParts => {
  const lines = rawText.split('\n');
  let citationLine: string | null = null;
  const bodyLines: string[] = [];

  for (const line of lines) {
    const cleaned = line.replace(/\*\*/g, '').trim();
    if (/^(kaynak\s*\/\s*referans|kaynak|referans)\s*:/i.test(cleaned)) {
      citationLine = cleaned.replace(/^(kaynak\s*\/\s*referans|kaynak|referans)\s*:\s*/i, '');
    } else {
      bodyLines.push(line);
    }
  }

  return { bodyLines, citationLine };
};

const detectInAppShortcuts = (text: string): Array<{ tab: AppTab; label: string }> => {
  const lower = text.toLocaleLowerCase('tr-TR');
  const links: Array<{ tab: AppTab; label: string }> = [];
  if (lower.includes('kaza namaz') || lower.includes('kaza oru')) {
    links.push({ tab: AppTab.KAZA, label: 'Kaza Takibi' });
  }
  if (lower.includes('zekât') || lower.includes('zekat') || lower.includes('nisap') || lower.includes('fitre')) {
    links.push({ tab: AppTab.ZAKAT, label: 'Zekât Hesapla' });
  }
  if (lower.includes('kıble') || lower.includes('kâbe')) {
    links.push({ tab: AppTab.QIBLA, label: 'Kıble Bulucu' });
  }
  if (lower.includes('dua') || lower.includes('istiğfar')) {
    links.push({ tab: AppTab.DUA, label: 'Dualar' });
  }
  if (lower.includes('tesbih') || lower.includes('zikir') || lower.includes('salavat')) {
    links.push({ tab: AppTab.ZIKIR, label: 'Zikirmatik' });
  }
  if (lower.includes('sure') || lower.includes('ayet')) {
    links.push({ tab: AppTab.QURAN, label: "Kur'an-ı Kerim" });
  }
  return links.slice(0, 3);
};

const readThreads = (): ConversationThread[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is ConversationThread =>
        t && typeof t.id === 'string' && typeof t.title === 'string' && Array.isArray(t.messages)
    );
  } catch {
    return [];
  }
};

const readPinnedNotes = (): PinnedNote[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PINNED_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is PinnedNote => n && typeof n.id === 'string' && typeof n.text === 'string'
    );
  } catch {
    return [];
  }
};

export const GeminiAssistant: React.FC<GeminiAssistantProps> = ({ onBack }) => {
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('namaz');
  const [activeTopicLabel, setActiveTopicLabel] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string>(() => `th_${Date.now()}`);
  const [threads, setThreads] = useState<ConversationThread[]>(() => readThreads());
  const [pinnedNotes, setPinnedNotes] = useState<PinnedNote[]>(() => readPinnedNotes());

  const [loading, setLoading] = useState(false);
  const [lastUserMessage, setLastUserMessage] = useState('');
  const [showRetry, setShowRetry] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [sharedIdx, setSharedIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [showThreadsSheet, setShowThreadsSheet] = useState(false);
  const [showNotesSheet, setShowNotesSheet] = useState(false);

  const { isKeyboardOpen, registerBackHandler, vibrationEnabled, setActiveTab } = useApp();
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const shouldUpdateThreadRef = useRef(false);
  const pinnedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pinnedTimerRef.current !== null) {
        window.clearTimeout(pinnedTimerRef.current);
        pinnedTimerRef.current = null;
      }
      streamAbortRef.current?.abort();
      streamAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    const savedChat = localStorage.getItem(CHAT_STORAGE_KEY);
    if (savedChat) {
      try {
        const parsed = JSON.parse(savedChat) as {
          messages?: AssistantChatMessage[];
          timestamp?: number;
          topic?: string | null;
          threadId?: string;
        };
        if (
          Array.isArray(parsed.messages) &&
          typeof parsed.timestamp === 'number' &&
          Date.now() - parsed.timestamp < CHAT_TTL_MS
        ) {
          if (typeof parsed.threadId === 'string' && parsed.threadId.trim()) {
            setActiveThreadId(parsed.threadId);
          }
          setMessages(parsed.messages);
          if (parsed.topic) setActiveTopicLabel(parsed.topic);
          const lastUserMsg = [...parsed.messages].reverse().find((m) => m.role === 'user');
          if (lastUserMsg) setLastUserMessage(lastUserMsg.text);
        } else {
          localStorage.removeItem(CHAT_STORAGE_KEY);
        }
      } catch {
        localStorage.removeItem(CHAT_STORAGE_KEY);
      }
    }
  }, []);

  useEffect(() => {
    if (messages.length > 0 && !loading) {
      try {
        localStorage.setItem(
          CHAT_STORAGE_KEY,
          JSON.stringify({
            messages,
            timestamp: Date.now(),
            topic: activeTopicLabel,
            threadId: activeThreadId,
          })
        );

        if (shouldUpdateThreadRef.current) {
          shouldUpdateThreadRef.current = false;
          const firstUser = messages.find((m) => m.role === 'user');
          const threadTitle = (firstUser?.text || activeTopicLabel || 'Sohbet').slice(0, 60);
          setThreads((prev) => {
            const rest = prev.filter((t) => t.id !== activeThreadId);
            const updated: ConversationThread = {
              id: activeThreadId,
              title: threadTitle,
              topic: activeTopicLabel,
              messages: messages.slice(-20),
              updatedAt: Date.now()
            };
            const next = [updated, ...rest].slice(0, 25);
            localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
        }
      } catch {
        // Storage unavailable
      }
    }
  }, [messages, activeTopicLabel, activeThreadId, loading]);

  useEffect(() => {
    try {
      localStorage.setItem(PINNED_NOTES_KEY, JSON.stringify(pinnedNotes.slice(0, 60)));
    } catch {
      // Storage unavailable
    }
  }, [pinnedNotes]);

  useEffect(() => {
    const scrollToBottom = () => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
    };
    scrollToBottom();
    if (isKeyboardOpen) {
      const t = setTimeout(scrollToBottom, 160);
      return () => clearTimeout(t);
    }
  }, [messages, loading, isKeyboardOpen]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [chatInput]);

  useEffect(() => {
    return registerBackHandler('assistant-modal', () => {
      if (showClearModal) {
        setShowClearModal(false);
        return true;
      }
      if (showThreadsSheet) {
        setShowThreadsSheet(false);
        return true;
      }
      if (showNotesSheet) {
        setShowNotesSheet(false);
        return true;
      }
      return false;
    });
  }, [showClearModal, showThreadsSheet, showNotesSheet, registerBackHandler]);

  const startNewThread = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    localStorage.removeItem(CHAT_STORAGE_KEY);
    setActiveThreadId(`th_${Date.now()}`);
    setMessages([]);
    setLastUserMessage('');
    setActiveTopicLabel(null);
    setLoading(false);
    setShowRetry(false);
    setShowThreadsSheet(false);
  };

  const openThread = (thread: ConversationThread) => {
    streamAbortRef.current?.abort();
    setActiveThreadId(thread.id);
    setMessages(thread.messages);
    setActiveTopicLabel(thread.topic);
    const lastU = [...thread.messages].reverse().find((m) => m.role === 'user');
    setLastUserMessage(lastU?.text || '');
    setLoading(false);
    setShowRetry(false);
    setShowThreadsSheet(false);
  };

  const deleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      try {
        localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (id === activeThreadId) {
      startNewThread();
    }
  };

  const togglePinMessage = (answerText: string, idx: number) => {
    const cleaned = answerText.replace(/\*\*/g, '').trim();
    const alreadyPinned = pinnedNotes.some((n) => n.text === cleaned);
    if (alreadyPinned) {
      setPinnedNotes((prev) => prev.filter((n) => n.text !== cleaned));
      setPinnedIdx((prev) => (prev === idx ? null : prev));
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(15);
      return;
    }

    const firstQuestion = messages
      .slice(0, idx)
      .reverse()
      .find((m) => m.role === 'user')?.text;
    const note: PinnedNote = {
      id: `note_${Date.now()}`,
      title: (firstQuestion || activeTopicLabel || 'Sabitlenen Not').slice(0, 70),
      text: cleaned,
      createdAt: Date.now()
    };
    setPinnedNotes((prev) => [note, ...prev].slice(0, 60));
    setPinnedIdx(idx);
    if (pinnedTimerRef.current !== null) {
      window.clearTimeout(pinnedTimerRef.current);
    }
    pinnedTimerRef.current = window.setTimeout(() => setPinnedIdx((prev) => (prev === idx ? null : prev)), 1800);
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
  };

  const sendMessage = async (text: string, isRetry = false, topicOverride?: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    shouldUpdateThreadRef.current = true;
    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;

    const effectiveTopic = topicOverride ?? activeTopicLabel ?? undefined;
    const historySnapshot = isRetry ? messages.slice(0, -1) : messages;

    if (!isRetry) {
      setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
      setLastUserMessage(trimmed);
    }

    setChatInput('');
    setLoading(true);
    setShowRetry(false);
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);

    try {
      setMessages((prev) => {
        const next = [...prev];
        if (isRetry && next.length > 0 && next[next.length - 1].role === 'model') {
          next[next.length - 1] = { role: 'model', text: '' };
          return next;
        }
        return [...prev, { role: 'model', text: '' }];
      });

      let fullResponse = '';
      let streamFailedBeforeText = false;

      try {
        const stream = askIslamicQuestionStream(trimmed, {
          history: historySnapshot.slice(-6),
          topic: effectiveTopic,
          signal: controller.signal,
        });

        for await (const chunk of stream) {
          if (!isMountedRef.current || controller.signal.aborted) return;
          fullResponse += chunk;
          setMessages((prev) =>
            prev.map((msg, idx) =>
              idx === prev.length - 1 && msg.role === 'model'
                ? { ...msg, text: fullResponse }
                : msg
            )
          );
        }
      } catch (streamErr) {
        if (!isMountedRef.current || controller.signal.aborted) return;
        const canFallback =
          !fullResponse.trim() &&
          (streamErr instanceof GeminiServiceError
            ? streamErr.fallbackEligible
            : streamErr instanceof TypeError);
        if (!canFallback) {
          throw streamErr;
        }
        streamFailedBeforeText = true;
      }

      if (!isMountedRef.current || controller.signal.aborted) return;

      if (!fullResponse.trim()) {
        const fallbackText = await askIslamicQuestion(trimmed, {
          history: historySnapshot.slice(-6),
          topic: effectiveTopic,
          signal: controller.signal,
        });
        if (!isMountedRef.current || controller.signal.aborted) return;
        if (!fallbackText.trim()) {
          throw new Error(
            streamFailedBeforeText
              ? 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.'
              : 'Yanıt alınamadı. Lütfen tekrar deneyin.'
          );
        }
        setMessages((prev) =>
          prev.map((msg, idx) =>
            idx === prev.length - 1 && msg.role === 'model'
              ? { ...msg, text: fallbackText }
              : msg
          )
        );
      }
    } catch (err: any) {
      if (!isMountedRef.current || controller.signal.aborted) return;
      const errorText =
        (err instanceof Error && err.message) ||
        'Üzgünüm, şu an bağlantı kuramıyorum. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.';
      setMessages((prev) => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg && lastMsg.role === 'model') {
          return prev.map((msg, idx) =>
            idx === prev.length - 1 ? { ...msg, text: errorText } : msg
          );
        }
        return [...prev, { role: 'model', text: errorText }];
      });
      setShowRetry(true);
    } finally {
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  const handleChat = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || loading) return;
    sendMessage(chatInput);
  };

  const handleTopicQuestionClick = (topicTitle: string, question: string) => {
    setActiveTopicLabel(topicTitle);
    sendMessage(question, false, topicTitle);
  };

  const handleCopyMessage = async (text: string, idx: number) => {
    const ok = await copyTextToClipboard(text.replace(/\*\*/g, ''));
    if (ok) {
      setCopiedIdx(idx);
      setTimeout(() => {
        setCopiedIdx((prev) => (prev === idx ? null : prev));
      }, 1600);
    }
  };

  const handleShareMessage = async (text: string, idx: number) => {
    const cleanText = `${text.replace(/\*\*/g, '')}\n\n— Mümin Rehberi Dini Asistan`;
    const status = await openShareSheet({
      title: 'Mümin Rehberi — Dini Asistan',
      text: cleanText,
      subtitle: 'Dini Asistan Yanıtı',
    });
    if (status === 'copied' || status === 'shared') {
      setSharedIdx(idx);
      setTimeout(() => {
        setSharedIdx((prev) => (prev === idx ? null : prev));
      }, 1600);
    }
  };

  const handleReportMessage = (answerText: string, idx: number) => {
    let questionText = '';
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i]?.role === 'user') {
        questionText = messages[i].text;
        break;
      }
    }
    const subject = 'Dini Asistan - yanıt bildirimi';
    const cleanAnswer = answerText.replace(/\*\*/g, '').slice(0, 1200);
    const cleanQuestion = questionText.slice(0, 400);
    const body = [
      'Merhaba,',
      '',
      'Dini Asistan yanıtı ile ilgili geri bildirimim:',
      '',
      `Soru: ${cleanQuestion || '(Belirtilmedi)'}`,
      '',
      `Yanıt: ${cleanAnswer}`,
    ].join('\n');

    const mailtoUrl = `mailto:serhatordulu83@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (!launchExternalUri(mailtoUrl, false)) {
      handleCopyMessage(body, idx);
    }
  };

  const confirmClearChat = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    localStorage.removeItem(CHAT_STORAGE_KEY);
    setMessages([]);
    setLastUserMessage('');
    setActiveTopicLabel(null);
    setLoading(false);
    setShowRetry(false);
    setShowClearModal(false);
  };

  const activeTopic = TOPIC_CARDS.find((t) => t.id === selectedTopicId) || TOPIC_CARDS[0];

  return (
    <div className="h-full flex flex-col bg-warm-200 dark:bg-slate-950 w-full overflow-hidden">
      {/* Header */}
      <header
        className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Geri"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <AppIcon icon={ChevronLeft} sizeName="md" />
        </button>

        <div className="text-center truncate flex-1 px-2">
          <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
            Dini Asistan
          </h2>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowNotesSheet(true)}
            aria-label="Sabitlenen notlar"
            className="min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 relative"
          >
            <AppIcon icon={Pin} size={17} />
            {pinnedNotes.length > 0 && (
              <span className="absolute top-2 right-1.5 w-2 h-2 rounded-full bg-emerald-600" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowThreadsSheet(true)}
            aria-label="Sohbet arşivi"
            className="min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900"
          >
            <AppIcon icon={History} size={17} />
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={startNewThread}
              aria-label="Yeni sohbet"
              className="min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-900"
            >
              <AppIcon icon={Plus} size={18} />
            </button>
          )}
        </div>
      </header>

      {/* Visible AI Accuracy Disclaimer */}
      <div className="px-4 py-2 bg-amber-50/95 dark:bg-amber-950/35 border-b border-amber-200/80 dark:border-amber-800/50 flex items-start justify-between gap-2 shrink-0">
        <div className="flex items-start gap-2 min-w-0">
          <AppIcon icon={AlertTriangle} size={14} className="text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-950 dark:text-amber-100 leading-snug">
            Yapay zeka hata yapabilir; ayet/hadis kaynaklarını ve önemli dini hükümleri bir âlime danışarak doğrulayın.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setShowClearModal(true)}
            aria-label="Sohbeti temizle"
            className="text-rose-600 dark:text-rose-400 shrink-0 p-1"
          >
            <AppIcon icon={Trash2} size={14} />
          </button>
        )}
      </div>

      {/* Main Chat Container */}
      <div className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
        <div
          className="flex-1 overflow-y-auto px-4 py-4 no-scrollbar space-y-4"
          ref={chatContainerRef}
        >
          {messages.length === 0 ? (
            <div className="space-y-4 pb-2">
              <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[14px] p-5 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow text-center">
                <div className="w-12 h-12 mx-auto rounded-[10px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center border border-emerald-600/15 mb-3">
                  <AppIcon icon={MessageCircle} size={24} />
                </div>
                <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 text-balance">
                  Nasıl yardımcı olabilirim?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
                  Bir konu seçerek hazır sorularla başlayabilir veya merak ettiğiniz dini konuyu aşağıya yazabilirsiniz.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                  Konu Başlıkları
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {TOPIC_CARDS.map((card) => {
                    const isSelected = card.id === selectedTopicId;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setSelectedTopicId(card.id)}
                        className={`p-3.5 rounded-[12px] border text-left transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white arch-soft-shadow'
                            : 'limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border-limestone-200/10 dark:border-slate-800 text-slate-900 dark:text-slate-100 arch-soft-shadow'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-[8px] flex items-center justify-center mb-2.5 ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : 'bg-warm-200 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          <AppIcon icon={card.icon} size={18} />
                        </div>
                        <span className="font-display text-sm font-medium block leading-tight">
                          {card.title}
                        </span>
                        <span
                          className={`text-[11px] block mt-1 truncate ${
                            isSelected
                              ? 'text-emerald-100'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {card.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                  {activeTopic.title} · Örnek Sorular
                </p>
                <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow divide-y divide-slate-200/70 dark:divide-slate-800 overflow-hidden">
                  {activeTopic.questions.map((question, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleTopicQuestionClick(activeTopic.title, question)}
                      className="w-full min-h-[50px] px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-warm-100/70 dark:hover:bg-slate-800/50 active:bg-warm-100 dark:active:bg-slate-800 transition-colors"
                    >
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-snug">
                        {question}
                      </span>
                      <AppIcon icon={ChevronRight} size={15} className="text-slate-400 dark:text-slate-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {activeTopicLabel && (
                <div className="flex items-center justify-between px-3 py-2 rounded-[9px] bg-warm-100/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 text-xs">
                  <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                    Konu Bağlamı · {activeTopicLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTopicLabel(null)}
                    aria-label="Konu bağlamını kaldır"
                    className="w-7 h-7 rounded-[6px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                  >
                    <AppIcon icon={X} size={14} />
                  </button>
                </div>
              )}

              {messages.map((msg, idx) => {
                const isLastModel =
                  msg.role === 'model' &&
                  idx === messages.length - 1 &&
                  !loading &&
                  msg.text.trim() !== '';

                const parsed =
                  msg.role === 'model' && msg.text.trim() !== ''
                    ? parseResponseText(msg.text)
                    : null;

                const shortcuts =
                  msg.role === 'model' && msg.text.trim() !== '' && !(loading && idx === messages.length - 1)
                    ? detectInAppShortcuts(msg.text)
                    : [];

                return (
                  <div
                    key={idx}
                    className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'model' && (
                      <div className="w-8 h-8 rounded-[8px] bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-600/15 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5">
                        <AppIcon icon={Bot} size={17} />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] rounded-[12px] text-sm leading-relaxed arch-soft-shadow ${
                        msg.role === 'user'
                          ? 'bg-emerald-600 text-white px-4 py-3 rounded-tr-sm'
                          : 'bg-warm-50/95 dark:bg-slate-900/95 limestone-surface text-slate-800 dark:text-slate-200 px-4 py-3.5 rounded-tl-sm border border-limestone-200/10 dark:border-slate-800/80'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="leading-relaxed">{msg.text}</p>
                      ) : msg.text === '' ? (
                        <div className="flex gap-1.5 h-5 items-center px-1">
                          <div className="w-1.5 h-1.5 bg-emerald-600/70 rounded-full animate-bounce" />
                          <div className="w-1.5 h-1.5 bg-emerald-600/70 rounded-full animate-bounce delay-100" />
                          <div className="w-1.5 h-1.5 bg-emerald-600/70 rounded-full animate-bounce delay-200" />
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1.5">
                            {parsed?.bodyLines.map((line, i) => {
                              const trimmedLine = line.trim();
                              if (!trimmedLine) return <div key={i} className="h-1" />;
                              const isHeading = line.trimStart().startsWith('**');
                              const isBullet =
                                trimmedLine.startsWith('- ') || trimmedLine.startsWith('• ');
                              return (
                                <p
                                  key={i}
                                  className={`${
                                    isHeading
                                      ? 'font-semibold text-slate-900 dark:text-slate-100 pt-1'
                                      : ''
                                  } ${isBullet ? 'pl-2 text-slate-700 dark:text-slate-300' : ''}`}
                                >
                                  {line.replace(/\*\*/g, '')}
                                </p>
                              );
                            })}
                          </div>

                          {parsed?.citationLine && (
                            <div className="mt-3 p-2.5 rounded-[8px] bg-warm-100/85 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 text-xs text-slate-700 dark:text-slate-300">
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400 block mb-0.5">
                                Kaynak / Referans
                              </span>
                              <span>{parsed.citationLine}</span>
                            </div>
                          )}

                          {/* Smart In-App Navigation Shortcuts */}
                          {shortcuts.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {shortcuts.map((sc) => (
                                <button
                                  key={sc.tab}
                                  type="button"
                                  onClick={() => setActiveTab(sc.tab)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1 active:scale-95 transition-transform"
                                >
                                  <span>{sc.label}</span>
                                  <AppIcon icon={ArrowRight} size={12} />
                                </button>
                              ))}
                            </div>
                          )}

                          {!(loading && idx === messages.length - 1) && (
                            <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                              {idx === messages.length - 1 && showRetry ? (
                                <button
                                  type="button"
                                  onClick={() => sendMessage(lastUserMessage, true)}
                                  className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[8px] text-xs font-semibold border border-emerald-600/20 active:scale-95 transition-all"
                                >
                                  <AppIcon icon={RefreshCcw} size={14} />
                                  <span>Yeniden Dene</span>
                                </button>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyMessage(msg.text, idx)}
                                    className="min-h-[36px] px-2 py-1 rounded-[8px] flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                                  >
                                    <AppIcon
                                      icon={copiedIdx === idx ? Check : Copy}
                                      size={13}
                                      className={copiedIdx === idx ? 'text-emerald-600 dark:text-emerald-400' : ''}
                                    />
                                    <span>{copiedIdx === idx ? 'Kopyalandı' : 'Kopyala'}</span>
                                  </button>

                                  {(() => {
                                    const isPinned =
                                      pinnedIdx === idx ||
                                      pinnedNotes.some((n) => n.text === msg.text.replace(/\*\*/g, '').trim());
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => togglePinMessage(msg.text, idx)}
                                        className="min-h-[36px] px-2 py-1 rounded-[8px] flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                                      >
                                        <AppIcon
                                          icon={isPinned ? Check : Pin}
                                          size={13}
                                          className={isPinned ? 'text-emerald-600 dark:text-emerald-400' : ''}
                                        />
                                        <span>{isPinned ? 'Sabitlendi' : 'Sabitle'}</span>
                                      </button>
                                    );
                                  })()}

                                  <button
                                    type="button"
                                    onClick={() => handleShareMessage(msg.text, idx)}
                                    className="min-h-[36px] px-2 py-1 rounded-[8px] flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                                  >
                                    <AppIcon icon={sharedIdx === idx ? Check : Share2} size={13} />
                                    <span>{sharedIdx === idx ? 'Hazır' : 'Paylaş'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleReportMessage(msg.text, idx)}
                                    aria-label="Yanıtı bildir"
                                    className="min-h-[36px] px-2 py-1 rounded-[8px] flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                                  >
                                    <AppIcon icon={Flag} size={13} />
                                    <span>Bildir</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {isLastModel && !showRetry && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => sendMessage('Bu konuyu daha kısa ve sade özetleyebilir misin?')}
                                className="min-h-[34px] px-2.5 py-1 rounded-[7px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 active:scale-95 transition-transform"
                              >
                                Daha sade anlat
                              </button>
                              <button
                                type="button"
                                onClick={() => sendMessage('Bu konuyla ilgili ayet ve hadis kaynaklarını paylaşır mısın?')}
                                className="min-h-[34px] px-2.5 py-1 rounded-[7px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 active:scale-95 transition-transform"
                              >
                                Delil &amp; kaynak ekle
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {msg.role === 'user' && (
                      <div className="w-8 h-8 rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                        <AppIcon icon={User} size={17} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Input Composer */}
        <div
          className="px-4 py-3 keyboard-pb-flush bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border-t border-slate-200/80 dark:border-slate-800 shrink-0"
        >
          <form onSubmit={handleChat} className="flex items-end gap-2">
            <div className="relative flex-1">
              <textarea
                ref={textareaRef}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Dini sorunuzu yazın..."
                rows={1}
                enterKeyHint="send"
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleChat(e);
                  }
                }}
                className="w-full pl-4 pr-14 py-3 rounded-[10px] border border-slate-200/80 dark:border-slate-700 bg-warm-100 dark:bg-slate-800 text-slate-900 dark:text-slate-50 focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/15 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none text-sm min-h-[48px] max-h-[112px]"
              />
              <button
                type="submit"
                data-keep-keyboard="true"
                aria-label="Gönder"
                disabled={loading || !chatInput.trim()}
                className={`absolute right-1.5 bottom-1.5 h-[38px] w-[38px] rounded-[8px] flex items-center justify-center active:scale-95 transition-all ${
                  loading || !chatInput.trim()
                    ? 'bg-transparent text-slate-300 dark:text-slate-600 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {loading ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Threads Archive Sheet */}
      <PortalSheet
        isOpen={showThreadsSheet}
        onClose={() => setShowThreadsSheet(false)}
        maxWidthClass="max-w-[480px] sm:max-w-[540px]"
        heightClass="max-h-[min(85dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel="Sohbet Arşivi"
      >
        <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
              Konuşma Arşivi
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={startNewThread}
                className="min-h-[38px] px-3 rounded-[8px] bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
              >
                <AppIcon icon={Plus} size={14} /> Yeni Sohbet
              </button>
              <button
                type="button"
                onClick={() => setShowThreadsSheet(false)}
                aria-label="Kapat"
                className="min-w-[40px] min-h-[40px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                <AppIcon icon={X} size={18} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-2.5">
          {threads.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
              Henüz kayıtlı sohbet geçmişi bulunmuyor.
            </div>
          ) : (
            threads.map((t) => (
              <div
                key={t.id}
                className={`p-3 rounded-[10px] border flex items-center justify-between gap-2 ${
                  t.id === activeThreadId
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-500/40'
                    : 'bg-warm-100/70 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => openThread(t)}
                  className="flex-1 min-w-0 text-left"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {t.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.messages.length} mesaj · {new Date(t.updatedAt).toLocaleDateString('tr-TR')}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => deleteThread(t.id)}
                  aria-label="Sohbeti sil"
                  className="min-w-[36px] min-h-[36px] rounded-[7px] flex items-center justify-center text-rose-600 dark:text-rose-400"
                >
                  <AppIcon icon={Trash2} size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </PortalSheet>

      {/* Pinned Notes Sheet */}
      <PortalSheet
        isOpen={showNotesSheet}
        onClose={() => setShowNotesSheet(false)}
        maxWidthClass="max-w-[480px] sm:max-w-[540px]"
        heightClass="max-h-[min(85dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel="Sabitlenen Notlar"
      >
        <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
              Sabitlenen Notlar ({pinnedNotes.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowNotesSheet(false)}
              aria-label="Kapat"
              className="min-w-[40px] min-h-[40px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
            >
              <AppIcon icon={X} size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-3">
          {pinnedNotes.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
              Önemli bulduğunuz yanıtları &quot;Sabitle&quot; butonuna dokunarak burada saklayabilirsiniz.
            </div>
          ) : (
            pinnedNotes.map((note) => (
              <div
                key={note.id}
                className="p-3.5 rounded-[10px] bg-warm-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {note.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPinnedNotes((prev) => prev.filter((n) => n.id !== note.id))}
                    aria-label="Notu sil"
                    className="text-rose-600 dark:text-rose-400 p-1 shrink-0"
                  >
                    <AppIcon icon={Trash2} size={14} />
                  </button>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {note.text}
                </p>
              </div>
            ))
          )}
        </div>
      </PortalSheet>

      {/* Clear Confirmation Modal */}
      <PortalDialog
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        maxWidthClass="max-w-[340px] sm:max-w-[380px]"
        panelClassName="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10 dark:border-slate-800"
        ariaLabel="Sohbet Temizlensin mi?"
      >
        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 text-center mb-1.5">
          Sohbet Temizlensin mi?
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 text-center mb-5 leading-relaxed">
          Mevcut sohbet geçmişiniz ekrandan temizlenecektir.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setShowClearModal(false)}
            className="min-h-[44px] py-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-sm"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={confirmClearChat}
            className="min-h-[44px] py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
          >
            Temizle
          </button>
        </div>
      </PortalDialog>
    </div>
  );
};
