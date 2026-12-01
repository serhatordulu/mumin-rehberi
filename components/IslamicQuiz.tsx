import React, { useState, useEffect, useCallback } from 'react';
import { ALL_QUIZ_QUESTIONS, QuizQuestion } from '../data/quiz_data';
import { Trophy, RefreshCcw, Check, ChevronLeft, AlertTriangle } from './Icons';
import { recordQuizResult } from '../services/statsService';
import { useApp } from '../contexts/AppContext';

interface IslamicQuizProps {
    onBack: () => void;
}

export const IslamicQuiz: React.FC<IslamicQuizProps> = ({ onBack }) => {
    const { registerBackHandler } = useApp();
    const [quizState, setQuizState] = useState<'intro' | 'playing' | 'result'>('intro');
    const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [isAnswered, setIsAnswered] = useState(false);
    const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>([]);
    const [showExitModal, setShowExitModal] = useState(false);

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

    const startQuiz = () => {
        const shuffled = [...ALL_QUIZ_QUESTIONS].sort(() => 0.5 - Math.random());
        const selected = shuffled.slice(0, 10);
        setActiveQuestions(selected);
        setQuizState('playing');
        setCurrentQuestionIdx(0);
        setScore(0);
        setIsAnswered(false);
        setSelectedOption(null);
    };

    const handleAnswer = (optionIndex: number) => {
        if (isAnswered) return;
        setSelectedOption(optionIndex);
        setIsAnswered(true);
        const currentQ = activeQuestions[currentQuestionIdx];
        if (optionIndex === currentQ.correctIndex) setScore(prev => prev + 1);
    };

    const nextQuestion = () => {
        if (currentQuestionIdx < activeQuestions.length - 1) {
            setCurrentQuestionIdx(prev => prev + 1);
            setIsAnswered(false);
            setSelectedOption(null);
        } else {
            finishQuiz();
        }
    };

    const finishQuiz = () => {
        setQuizState('result');
        recordQuizResult(score);
    };

    return (
        <div className="h-full flex flex-col bg-warm-200 dark:bg-slate-950">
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

            <div className="flex-1 flex flex-col p-4 overflow-y-auto no-scrollbar pb-10">
                {quizState === 'intro' && (
                    <div className="flex flex-col items-center justify-center flex-1 text-center space-y-6 px-4">
                        <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[12px] flex items-center justify-center border border-emerald-600/15 dark:border-emerald-500/20 arch-soft-shadow">
                            <Trophy size={36} />
                        </div>
                        <div className="max-w-xs">
                            <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-2">
                                Dini Bilgi Yarışması
                            </h3>
                            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                10 soruluk kısa bir değerlendirme ile bilgini tazele, her doğru cevapta puan kazan.
                            </p>
                        </div>
                        <button
                            onClick={startQuiz}
                            className="w-full max-w-xs min-h-[48px] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-base active:scale-[0.98] transition-all"
                        >
                            Yarışmaya Başla
                        </button>
                    </div>
                )}

                {quizState === 'playing' && activeQuestions[currentQuestionIdx] && (
                    <div className="flex flex-col flex-1 justify-between">
                        <div>
                            <div className="flex justify-between items-center mb-3 text-xs font-medium tabular-nums">
                                <span className="text-slate-500 dark:text-slate-400">
                                    Soru {currentQuestionIdx + 1}/{activeQuestions.length}
                                </span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                    {score * 10} Puan
                                </span>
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
                                        "limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10 arch-soft-shadow text-slate-800 dark:text-slate-200 hover:border-emerald-600/40";
                                    const isSelected = selectedOption === idx;
                                    const isCorrect = idx === activeQuestions[currentQuestionIdx].correctIndex;

                                    if (isAnswered) {
                                        if (isCorrect) {
                                            btnClass = "bg-emerald-600 text-white border-emerald-600";
                                        } else if (isSelected && !isCorrect) {
                                            btnClass = "bg-rose-600 text-white border-rose-600";
                                        } else {
                                            btnClass = "bg-warm-100 dark:bg-slate-900/50 text-slate-400 dark:text-slate-500 border-slate-200/50 dark:border-slate-800/50 opacity-60";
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
                    <div className="flex flex-col items-center justify-center flex-1 text-center space-y-6 animate-scale-up px-4">
                        <div className="w-24 h-24 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[12px] flex items-center justify-center border border-emerald-600/15 dark:border-emerald-500/20 arch-soft-shadow">
                            <Check size={44} strokeWidth={2.5} />
                        </div>

                        <div>
                            <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-1">
                                Tebrikler!
                            </h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm tabular-nums">
                                Başarı oranı · %{Math.round((score / (activeQuestions.length || 1)) * 100)}
                            </p>
                        </div>

                        <div className="w-full max-w-xs limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 text-sm">
                            <div className="flex justify-between items-center px-4 py-3">
                                <span className="text-slate-500 dark:text-slate-400">Doğru</span>
                                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{score}</span>
                            </div>
                            <div className="flex justify-between items-center px-4 py-3">
                                <span className="text-slate-500 dark:text-slate-400">Yanlış</span>
                                <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">{(activeQuestions.length || 10) - score}</span>
                            </div>
                            <div className="flex justify-between items-center px-4 py-3">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">Kazanılan XP</span>
                                <span className="font-mono font-semibold text-gold-500 dark:text-gold-400 tabular-nums">+{score * 10} XP</span>
                            </div>
                        </div>

                        <button
                            onClick={startQuiz}
                            className="w-full max-w-xs min-h-[48px] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                        >
                            <RefreshCcw size={17} />
                            <span>Tekrar Oyna</span>
                        </button>
                    </div>
                )}
            </div>

            {showExitModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm animate-fade-in px-4"
                    style={{
                        paddingTop: 'calc(max(var(--sat, 0px), 12px))',
                        paddingBottom: 'calc(max(var(--sab, 0px), 12px) + var(--admob-banner-height, 0px))',
                    }}
                    onClick={() => setShowExitModal(false)}
                >
                    <div
                        className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface w-full max-w-sm rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10 dark:border-slate-800 animate-scale-up"
                        onClick={(e) => e.stopPropagation()}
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
                                onClick={() => setShowExitModal(false)}
                                className="min-h-[44px] py-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-sm"
                            >
                                Devam Et
                            </button>
                            <button
                                onClick={() => {
                                    setShowExitModal(false);
                                    setQuizState('intro');
                                }}
                                className="min-h-[44px] py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
                            >
                                Çık
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
