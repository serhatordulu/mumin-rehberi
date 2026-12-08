import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ALL_QUIZ_QUESTIONS, QuizQuestion } from '../data/quiz_data';
import { Trophy, RefreshCcw, Check, ChevronLeft, AlertTriangle, Timer } from './Icons';
import { recordQuizResult } from '../services/statsService';
import { useApp } from '../contexts/AppContext';
import { PortalDialog } from './PortalOverlay';

interface IslamicQuizProps {
    onBack: () => void;
}

type CategoryFilter = 'all' | 'kuran' | 'siyer' | 'fikih' | 'genel';
type DifficultyFilter = 'all' | 'easy' | 'medium' | 'hard';

const QUIZ_WRONG_IDS_KEY = 'quiz_wrong_ids_v1';
const QUESTION_SECONDS = 20;

const getQuestionCategory = (id: number): Exclude<CategoryFilter, 'all'> => {
    if (id <= 10 || id === 51 || id === 54) return 'kuran';
    if (id <= 20 || id === 52) return 'siyer';
    if (id <= 30 || id === 53) return 'fikih';
    return 'genel';
};

const HARD_QUESTION_IDS = new Set([6, 7, 16, 18, 21, 29, 49, 50, 51, 52, 53, 54]);
const MEDIUM_QUESTION_IDS = new Set([4, 8, 9, 10, 13, 14, 19, 20, 24, 25, 28, 30, 36, 37, 38, 39, 40, 46, 47, 48]);

const getQuestionDifficulty = (id: number): Exclude<DifficultyFilter, 'all'> => {
    if (HARD_QUESTION_IDS.has(id)) return 'hard';
    if (MEDIUM_QUESTION_IDS.has(id)) return 'medium';
    return 'easy';
};

const readWrongQuestionIds = (): number[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(QUIZ_WRONG_IDS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((n): n is number => typeof n === 'number' && Number.isInteger(n));
    } catch {
        return [];
    }
};

export const IslamicQuiz: React.FC<IslamicQuizProps> = ({ onBack }) => {
    const { registerBackHandler, vibrationEnabled } = useApp();
    const [quizState, setQuizState] = useState<'intro' | 'playing' | 'result'>('intro');
    const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [isAnswered, setIsAnswered] = useState(false);
    const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>([]);
    const [showExitModal, setShowExitModal] = useState(false);

    // Filters, timed mode, wrong queue
    const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
    const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');
    const [timedMode, setTimedMode] = useState<boolean>(false);
    const [timeLeft, setTimeLeft] = useState<number>(QUESTION_SECONDS);
    const [wrongIds, setWrongIds] = useState<number[]>(() => readWrongQuestionIds());
    const [isWrongReviewMode, setIsWrongReviewMode] = useState(false);

    useEffect(() => {
        try {
            localStorage.setItem(QUIZ_WRONG_IDS_KEY, JSON.stringify(wrongIds.slice(0, 100)));
        } catch {
            // Storage unavailable
        }
    }, [wrongIds]);

    const handleBackAction = useCallback((): boolean => {
        if (showExitModal) {
            setShowExitModal(false);
            return true;
        }
        if (quizState === 'result') {
            setQuizState('intro');
            return true;
        }
        if (quizState === 'playing') {
            if (currentQuestionIdx > 0 || isAnswered) {
                setShowExitModal(true);
            } else {
                setQuizState('intro');
            }
            return true;
        }
        return false;
    }, [showExitModal, quizState, currentQuestionIdx, isAnswered]);

    useEffect(() => {
        if (quizState === 'intro' && !showExitModal) return;
        return registerBackHandler('quiz-navigation', handleBackAction);
    }, [quizState, showExitModal, registerBackHandler, handleBackAction]);

    const filteredPool = useMemo(() => {
        return ALL_QUIZ_QUESTIONS.filter((q) => {
            if (categoryFilter !== 'all' && getQuestionCategory(q.id) !== categoryFilter) return false;
            if (difficultyFilter !== 'all' && getQuestionDifficulty(q.id) !== difficultyFilter) return false;
            return true;
        });
    }, [categoryFilter, difficultyFilter]);

    const startQuiz = (reviewWrongOnly = false) => {
        let pool: QuizQuestion[] = [];
        if (reviewWrongOnly) {
            const setIds = new Set(wrongIds);
            pool = ALL_QUIZ_QUESTIONS.filter((q) => setIds.has(q.id));
            setIsWrongReviewMode(true);
        } else {
            pool = filteredPool.length > 0 ? filteredPool : ALL_QUIZ_QUESTIONS;
            setIsWrongReviewMode(false);
        }

        const shuffled = [...pool].sort(() => 0.5 - Math.random());
        const selected = shuffled.slice(0, Math.min(10, shuffled.length));
        if (selected.length === 0) return;

        setActiveQuestions(selected);
        setQuizState('playing');
        setCurrentQuestionIdx(0);
        setScore(0);
        setIsAnswered(false);
        setSelectedOption(null);
        setTimeLeft(QUESTION_SECONDS);
    };

    const recordAnswerOutcome = useCallback((questionId: number, isCorrect: boolean) => {
        setWrongIds((prev) => {
            if (isCorrect) {
                return prev.filter((id) => id !== questionId);
            }
            return prev.includes(questionId) ? prev : [...prev, questionId];
        });
    }, []);

    // Countdown timer when timedMode is active
    useEffect(() => {
        if (quizState !== 'playing' || !timedMode || isAnswered) return;
        if (timeLeft <= 0) {
            const currentQ = activeQuestions[currentQuestionIdx];
            if (currentQ) {
                setSelectedOption(-1);
                setIsAnswered(true);
                recordAnswerOutcome(currentQ.id, false);
            }
            return;
        }
        const timer = setTimeout(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
        return () => clearTimeout(timer);
    }, [quizState, timedMode, isAnswered, timeLeft, activeQuestions, currentQuestionIdx, recordAnswerOutcome]);

    const handleAnswer = (optionIndex: number) => {
        if (isAnswered) return;
        setSelectedOption(optionIndex);
        setIsAnswered(true);
        const currentQ = activeQuestions[currentQuestionIdx];
        const correct = optionIndex === currentQ.correctIndex;
        recordAnswerOutcome(currentQ.id, correct);
        if (correct) {
            setScore((prev) => prev + 1);
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
        } else {
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate([40, 30, 40]);
        }
    };

    const finishQuiz = () => {
        setQuizState('result');
        recordQuizResult(score);
    };

    const nextQuestion = () => {
        if (currentQuestionIdx < activeQuestions.length - 1) {
            setCurrentQuestionIdx((prev) => prev + 1);
            setIsAnswered(false);
            setSelectedOption(null);
            setTimeLeft(QUESTION_SECONDS);
        } else {
            finishQuiz();
        }
    };

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
            <header
                className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
                style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
            >
                <button
                    onClick={() => {
                        if (!handleBackAction()) onBack();
                    }}
                    aria-label="Geri"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <ChevronLeft size={20} />
                </button>
                <div className="text-center truncate flex-1 px-2">
                    <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                        Bilgi Yarışması
                    </h2>
                </div>
                <div className="w-11 shrink-0" />
            </header>

            <div className="flex-1 min-h-0 flex flex-col p-4 overflow-y-auto no-scrollbar pb-10">
                {quizState === 'intro' && (
                    <div className="flex flex-col items-center justify-center flex-1 text-center space-y-5 px-2 max-w-md mx-auto w-full">
                        <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[12px] flex items-center justify-center border border-emerald-600/15 dark:border-emerald-500/20 arch-soft-shadow">
                            <Trophy size={32} />
                        </div>
                        <div>
                            <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-1.5">
                                Dini Bilgi Yarışması
                            </h3>
                            <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                                Kategori, zorluk seviyesi ve süreli mod seçerek bilgini sına; yanlışlarını tekrar çöz.
                            </p>
                        </div>

                        {/* Category & Difficulty Selectors */}
                        <div className="w-full limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-4 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow space-y-3.5 text-left">
                            <div className="space-y-1.5">
                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">Kategori</span>
                                <div className="flex flex-wrap gap-1.5">
                                    {[
                                        { id: 'all' as const, label: 'Tümü' },
                                        { id: 'kuran' as const, label: "Kur'an" },
                                        { id: 'siyer' as const, label: 'Siyer' },
                                        { id: 'fikih' as const, label: 'Fıkıh' },
                                        { id: 'genel' as const, label: 'Genel Kültür' }
                                    ].map((cat) => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => setCategoryFilter(cat.id)}
                                            className={`min-h-[36px] px-3 rounded-[8px] text-xs font-semibold border transition-colors ${
                                                categoryFilter === cat.id
                                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                                    : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                            }`}
                                        >
                                            {cat.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">Zorluk Seviyesi</span>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {[
                                        { id: 'all' as const, label: 'Karma' },
                                        { id: 'easy' as const, label: 'Kolay' },
                                        { id: 'medium' as const, label: 'Orta' },
                                        { id: 'hard' as const, label: 'Zor' }
                                    ].map((diff) => (
                                        <button
                                            key={diff.id}
                                            type="button"
                                            onClick={() => setDifficultyFilter(diff.id)}
                                            className={`min-h-[36px] px-2 rounded-[8px] text-xs font-semibold border transition-colors ${
                                                difficultyFilter === diff.id
                                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                                    : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                            }`}
                                        >
                                            {diff.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setTimedMode((v) => !v)}
                                className="w-full min-h-[42px] px-3 py-2 rounded-[9px] bg-warm-100/80 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between text-xs"
                            >
                                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                    <Timer size={15} className="text-emerald-600 dark:text-emerald-400" />
                                    Süreli Mod ({QUESTION_SECONDS} sn / soru)
                                </span>
                                <span
                                    className={`px-2 py-0.5 rounded-[6px] font-semibold text-[11px] ${
                                        timedMode
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {timedMode ? 'Açık' : 'Kapalı'}
                                </span>
                            </button>

                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Seçili filtrede <strong>{filteredPool.length}</strong> soru mevcut
                                {filteredPool.length === 0 ? ' (tüm sorular kullanılacak)' : ''}.
                            </p>
                        </div>

                        <div className="w-full space-y-2.5">
                            <button
                                onClick={() => startQuiz(false)}
                                className="w-full min-h-[48px] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-base active:scale-[0.98] transition-all"
                            >
                                Yarışmaya Başla
                            </button>

                            {wrongIds.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => startQuiz(true)}
                                    className="w-full min-h-[44px] py-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-[10px] font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                                >
                                    <RefreshCcw size={15} />
                                    <span>Yanlışları Tekrar Çöz ({wrongIds.length})</span>
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {quizState === 'playing' && activeQuestions[currentQuestionIdx] && (
                    <div className="flex flex-col flex-1 justify-between max-w-lg mx-auto w-full">
                        <div>
                            <div className="flex justify-between items-center mb-3 text-xs font-medium tabular-nums">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {isWrongReviewMode ? 'Yanlış Tekrarı · ' : ''}Soru {currentQuestionIdx + 1}/{activeQuestions.length}
                                </span>
                                <div className="flex items-center gap-3">
                                    {timedMode && (
                                        <span
                                            className={`px-2 py-0.5 rounded-[6px] font-mono font-semibold flex items-center gap-1 ${
                                                timeLeft <= 5
                                                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                                                    : 'bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                            }`}
                                        >
                                            <Timer size={12} /> {timeLeft}s
                                        </span>
                                    )}
                                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                        {score * 10} Puan
                                    </span>
                                </div>
                            </div>

                            <div className="w-full h-1.5 bg-warm-100 dark:bg-slate-800 rounded-full overflow-hidden mb-5">
                                <div
                                    className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                                    style={{ width: `${((currentQuestionIdx + 1) / activeQuestions.length) * 100}%` }}
                                />
                            </div>

                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow mb-4">
                                <h3 className="font-display text-base sm:text-lg font-medium text-slate-900 dark:text-slate-50 leading-snug">
                                    {activeQuestions[currentQuestionIdx].question}
                                </h3>
                            </div>

                            <div className="space-y-2.5">
                                {activeQuestions[currentQuestionIdx].options.map((option, idx) => {
                                    let btnClass =
                                        'limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10 arch-soft-shadow text-slate-800 dark:text-slate-200 hover:border-emerald-600/40';
                                    const isSelected = selectedOption === idx;
                                    const isCorrect = idx === activeQuestions[currentQuestionIdx].correctIndex;

                                    if (isAnswered) {
                                        if (isCorrect) {
                                            btnClass = 'bg-emerald-600 text-white border-emerald-600';
                                        } else if (isSelected && !isCorrect) {
                                            btnClass = 'bg-rose-600 text-white border-rose-600';
                                        } else {
                                            btnClass =
                                                'bg-warm-100 dark:bg-slate-900/50 text-slate-400 dark:text-slate-500 border-slate-200/50 dark:border-slate-800/50 opacity-60';
                                        }
                                    }

                                    return (
                                        <button
                                            key={idx}
                                            onClick={() => handleAnswer(idx)}
                                            disabled={isAnswered}
                                            className={`w-full min-h-[48px] px-4 py-3.5 rounded-[10px] border text-left font-medium text-sm transition-all active:scale-[0.99] ${btnClass}`}
                                        >
                                            {option}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {isAnswered && (
                            <div className="mt-5 animate-fade-in space-y-3">
                                {selectedOption === -1 && (
                                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                        Süre doldu! Doğru cevap yukarıda işaretlendi.
                                    </p>
                                )}
                                <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] text-xs text-slate-600 dark:text-slate-300 border border-limestone-200/10 arch-soft-shadow leading-relaxed">
                                    <span className="font-semibold text-slate-900 dark:text-slate-100 block mb-1">
                                        Açıklama
                                    </span>
                                    {activeQuestions[currentQuestionIdx].explanation}
                                </div>
                                <button
                                    onClick={nextQuestion}
                                    className="w-full min-h-[48px] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm active:scale-[0.98] transition-all"
                                >
                                    {currentQuestionIdx === activeQuestions.length - 1 ? 'Sonuçları Gör' : 'Sıradaki Soru'}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {quizState === 'result' && (
                    <div className="flex flex-col items-center justify-center flex-1 text-center space-y-5 animate-scale-up px-4 max-w-md mx-auto w-full">
                        <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[12px] flex items-center justify-center border border-emerald-600/15 dark:border-emerald-500/20 arch-soft-shadow">
                            <Check size={40} strokeWidth={2.5} />
                        </div>

                        <div>
                            <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-1">
                                Tebrikler!
                            </h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm tabular-nums">
                                Başarı oranı · %{Math.round((score / (activeQuestions.length || 1)) * 100)}
                            </p>
                        </div>

                        <div className="w-full limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 text-sm">
                            <div className="flex justify-between items-center px-4 py-3">
                                <span className="text-slate-500 dark:text-slate-400">Doğru</span>
                                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{score}</span>
                            </div>
                            <div className="flex justify-between items-center px-4 py-3">
                                <span className="text-slate-500 dark:text-slate-400">Yanlış</span>
                                <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                                    {(activeQuestions.length || 1) - score}
                                </span>
                            </div>
                            <div className="flex justify-between items-center px-4 py-3">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">Kazanılan XP</span>
                                <span className="font-mono font-semibold text-gold-500 dark:text-gold-400 tabular-nums">
                                    +{score * 10} XP
                                </span>
                            </div>
                        </div>

                        <div className="w-full space-y-2.5">
                            <button
                                onClick={() => startQuiz(false)}
                                className="w-full min-h-[48px] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                            >
                                <RefreshCcw size={17} />
                                <span>Yeni Yarışma Başlat</span>
                            </button>

                            {wrongIds.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => startQuiz(true)}
                                    className="w-full min-h-[44px] py-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-[10px] font-semibold text-xs flex items-center justify-center gap-2"
                                >
                                    <span>Yanlışları Tekrar Çöz ({wrongIds.length})</span>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => setQuizState('intro')}
                                className="w-full min-h-[40px] text-xs font-semibold text-slate-500 dark:text-slate-400"
                            >
                                Kategori / Zorluk Seçimine Dön
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <PortalDialog
                isOpen={showExitModal}
                onClose={() => setShowExitModal(false)}
                maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                panelClassName="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10 dark:border-slate-800"
                ariaLabel="Yarışmadan Çıkılsın mı?"
            >
                <div className="flex flex-col items-center text-center mb-5">
                    <div className="w-12 h-12 rounded-[10px] bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                        <AlertTriangle size={24} />
                    </div>
                    <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1.5">
                        Yarışmadan Çıkılsın mı?
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        Mevcut yarışma ilerlemeniz kaydedilmeyecektir.
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={() => setShowExitModal(false)}
                        className="min-h-[44px] py-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-sm"
                    >
                        Devam Et
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setShowExitModal(false);
                            setQuizState('intro');
                        }}
                        className="min-h-[44px] py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
                    >
                        Çık
                    </button>
                </div>
            </PortalDialog>
        </div>
    );
};
