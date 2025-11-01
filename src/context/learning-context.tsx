import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { useFlowWallet } from "@/context/flow-wallet-context";
import { useFlowBadges, type FlowBadgeSummary } from "@/hooks/use-flow-badges";

// Types
export interface QuizOption {
	id: string;
	text: string;
	correct?: boolean;
	explanation?: string;
}

export interface QuizQuestion {
	id: string;
	question: string;
	options: QuizOption[];
	difficulty: "easy" | "medium" | "hard";
	topic: string;
}

export interface QuizResultItem {
	questionId: string;
	correct: boolean;
	selectedOptionId: string;
	timestamp: number;
}

interface LearningContextValue {
	dailyQuestions: QuizQuestion[];
	currentIndex: number;
	inProgress: boolean;
	answers: Record<string, QuizResultItem>;
	streak: number; // consecutive days
	lastCompletedDate: string | null;
	startDailyQuiz: (category?: string) => void;
	selectAnswer: (questionId: string, optionId: string) => void;
	nextQuestion: () => void;
	resetQuiz: () => void;
	progressPct: number;
	completed: boolean;
	correctCount: number;
	fireBurst: number; // increments to trigger fire animation
	activeCategory: string | null;
	setActiveCategory: (c: string | null) => void;
	// points / gamification
	pointsToday: number;
	pointsTotal: number;
	lastAwardedPoints: number;
	dailyPointsCap: number;
	pointsPerCorrect: number;
	// cumulative learning stats
	totalQuestionsAnswered: number;
	totalCorrectAnswers: number;
	perDifficulty: Record<string, { answered: number; correct: number }>;
	perTopic: Record<string, { answered: number; correct: number }>;
	// module tests
	moduleTestResults: Record<string, boolean>;
	passModuleTest: (moduleId: string) => void;
	// structured module progress
	moduleProgress: Record<string, { lessonsCompleted: number; totalLessons: number; quizCorrect?: number; quizTotal?: number; finalPassed?: boolean }>;
	markLessonComplete: (moduleId: string, lessonIndex: number, totalLessons: number) => void;
	recordModuleQuiz: (moduleId: string, correct: number, total: number) => void;
	flowBadges: FlowBadgeSummary[];
	isLoadingFlowBadges: boolean;
	isFetchingFlowBadges: boolean;
	flowBadgesError: Error | null;
	refreshFlowBadges: () => Promise<unknown>;
	flowBadgeClaimedStreaks: number[];
	hasClaimedFlowBadge: (streak: number) => boolean;
}

const LearningContext = createContext<LearningContextValue | undefined>(undefined);

// Helper persistence keys
const LS_KEYS = {
	STREAK: "cv_streak",
	LAST_COMPLETED: "cv_last_completed",
	POINTS_TOTAL: "cv_points_total",
	POINTS_TODAY_AMOUNT: "cv_points_today_amount",
	POINTS_TODAY_DATE: "cv_points_today_date",
	STATS_TOTAL_ANSWERED: "cv_stats_total_answered",
	STATS_TOTAL_CORRECT: "cv_stats_total_correct",
	STATS_PER_DIFF: "cv_stats_per_diff",
	STATS_PER_TOPIC: "cv_stats_per_topic",
	MODULE_TEST_RESULTS: "cv_module_tests",
	MODULE_PROGRESS: "cv_module_progress",
	FLOW_BADGE_STREAKS: "cv_flow_badge_streaks",
};

const FLOW_BADGE_STREAK_THRESHOLDS = [1, 3, 7, 14, 30];
const FLOW_BADGE_STORAGE_FALLBACK_KEY = "__legacy__";
const FLOW_BADGE_STORAGE_GUEST_KEY = "__guest__";

// Sample questions (could later be fetched from API)
const baseQuestions: QuizQuestion[] = [
	{
		id: "q1",
		question: "What is the maximum supply of Bitcoin?",
		difficulty: "easy",
		topic: "bitcoin",
		options: [
			{ id: "o1", text: "21 million", correct: true, explanation: "Bitcoin supply is capped at 21 million coins." },
			{ id: "o2", text: "No limit" },
			{ id: "o3", text: "100 million" },
			{ id: "o4", text: "50 million" },
		],
	},
	{
		id: "q2",
		question: "Which consensus mechanism does Ethereum currently use (post-Merge)?",
		difficulty: "easy",
		topic: "ethereum",
		options: [
			{ id: "o1", text: "Proof of Work" },
			{ id: "o2", text: "Delegated Proof of Stake" },
			{ id: "o3", text: "Proof of Stake", correct: true, explanation: "Since the Merge (Sep 2022) Ethereum uses Proof of Stake." },
			{ id: "o4", text: "Proof of Authority" },
		],
	},
	{
		id: "q3",
		question: "What does DeFi stand for?",
		difficulty: "easy",
		topic: "defi",
		options: [
			{ id: "o1", text: "Defined Finance" },
			{ id: "o2", text: "Decentralized Finance", correct: true, explanation: "DeFi = Decentralized Finance." },
			{ id: "o3", text: "Deferred Finance" },
			{ id: "o4", text: "Digital Fiat" },
		],
	},
	{
		id: "q4",
		question: "A smart contract is best described as?",
		difficulty: "medium",
		topic: "smart_contracts",
		options: [
			{ id: "o1", text: "An AI that trades for you" },
			{ id: "o2", text: "Self-executing code on a blockchain", correct: true, explanation: "Smart contracts are programs stored and executed on-chain." },
			{ id: "o3", text: "A digital signature" },
			{ id: "o4", text: "A government regulation" },
		],
	},
	{
		id: "q5",
		question: "What is gas in Ethereum?",
		difficulty: "medium",
		topic: "ethereum",
		options: [
			{ id: "o1", text: "Fuel for mining hardware" },
			{ id: "o2", text: "A token pegged to ETH" },
			{ id: "o3", text: "Unit measuring computational work", correct: true, explanation: "Gas measures the computational effort required for operations." },
			{ id: "o4", text: "The inflation rate" },
		],
	},
];

export const LearningProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
		const notify = useCallback((message: string, type: string = 'generic', refId?: string) => {
			try {
				const payload = { id: 'n'+Date.now()+Math.random().toString(36).slice(2,6), message, createdAt: new Date().toISOString(), type, refId } as any;
				const ch = new BroadcastChannel('cv_threads');
				ch.postMessage({ type: 'new_notification', payload });
				ch.close();
			} catch {}
		}, []);
	const { user } = useAuth();
	const { account } = useFlowWallet();
	const [dailyQuestions, setDailyQuestions] = useState<QuizQuestion[]>([]);
	const [currentIndex, setCurrentIndex] = useState(0);
	const [inProgress, setInProgress] = useState(false);
	const [answers, setAnswers] = useState<Record<string, QuizResultItem>>({});
	const [streak, setStreak] = useState(0);
	const [lastCompletedDate, setLastCompletedDate] = useState<string | null>(null);
		const [fireBurst, setFireBurst] = useState(0);
		const [activeCategory, setActiveCategory] = useState<string | null>(null);
	// points system
	const dailyPointsCap = 100;
	const pointsPerCorrect = 10;
	const [pointsToday, setPointsToday] = useState(0);
	const [pointsTotal, setPointsTotal] = useState(0);
	const [lastAwardedPoints, setLastAwardedPoints] = useState(0);
	const [pointsDate, setPointsDate] = useState<string | null>(null);
	// cumulative stats
	const [totalQuestionsAnswered, setTotalQuestionsAnswered] = useState(0);
	const [totalCorrectAnswers, setTotalCorrectAnswers] = useState(0);
	const [perDifficulty, setPerDifficulty] = useState<Record<string, { answered: number; correct: number }>>({});
	const [perTopic, setPerTopic] = useState<Record<string, { answered: number; correct: number }>>({});
	const [moduleTestResults, setModuleTestResults] = useState<Record<string, boolean>>({});
	const [moduleProgress, setModuleProgress] = useState<Record<string, { lessonsCompleted: number; totalLessons: number; quizCorrect?: number; quizTotal?: number; finalPassed?: boolean }>>({});
	const flowBadgeClaimedRef = useRef<Set<number>>(new Set());
	const flowBadgeClaimsStorageRef = useRef<Record<string, number[]>>({});
	const [flowBadgeClaimedStreaks, setFlowBadgeClaimedStreaks] = useState<number[]>([]);
	const flowLinkedAddress = useMemo(() => {
		const profileAddr = user?.flowAccount?.address ? String(user.flowAccount.address).toLowerCase() : null;
		const sessionAddr = account?.address ? String(account.address).toLowerCase() : null;
		return profileAddr || sessionAddr || null;
	}, [user?.flowAccount?.address, account?.address]);
	const normalizedFlowAddress = useMemo(() => flowLinkedAddress ? flowLinkedAddress.toLowerCase() : null, [flowLinkedAddress]);
	const {
		badges: syncedFlowBadges,
		isLoading: flowBadgesLoading,
		isFetching: flowBadgesFetching,
		error: flowBadgesError,
		refresh: refreshFlowBadges,
	} = useFlowBadges(flowLinkedAddress, Boolean(flowLinkedAddress));

	// Load streak persistence
	useEffect(() => {
		try {
			const s = localStorage.getItem(LS_KEYS.STREAK);
			const l = localStorage.getItem(LS_KEYS.LAST_COMPLETED);
			const pt = localStorage.getItem(LS_KEYS.POINTS_TOTAL);
			const pta = localStorage.getItem(LS_KEYS.POINTS_TODAY_AMOUNT);
			const ptd = localStorage.getItem(LS_KEYS.POINTS_TODAY_DATE);
			const ta = localStorage.getItem(LS_KEYS.STATS_TOTAL_ANSWERED);
			const tc = localStorage.getItem(LS_KEYS.STATS_TOTAL_CORRECT);
			const pd = localStorage.getItem(LS_KEYS.STATS_PER_DIFF);
			const ptc = localStorage.getItem(LS_KEYS.STATS_PER_TOPIC);
			const mtr = localStorage.getItem(LS_KEYS.MODULE_TEST_RESULTS);
			const mp = localStorage.getItem(LS_KEYS.MODULE_PROGRESS);
			const fbs = localStorage.getItem(LS_KEYS.FLOW_BADGE_STREAKS);
			if (s) setStreak(parseInt(s, 10) || 0);
			if (l) setLastCompletedDate(l);
			if (pt) setPointsTotal(parseInt(pt,10) || 0);
			if (pta && ptd) {
				if (ptd === new Date().toISOString().slice(0,10)) {
					setPointsToday(parseInt(pta,10) || 0);
					setPointsDate(ptd);
				}
			}
			if (ta) setTotalQuestionsAnswered(parseInt(ta,10) || 0);
			if (tc) setTotalCorrectAnswers(parseInt(tc,10) || 0);
			if (pd) {
				try { setPerDifficulty(JSON.parse(pd)); } catch {}
			}
			if (ptc) {
				try { setPerTopic(JSON.parse(ptc)); } catch {}
			}
			if (mtr) {
				try { setModuleTestResults(JSON.parse(mtr)); } catch {}
			}
			if (mp) {
				try { setModuleProgress(JSON.parse(mp)); } catch {}
			}
			if (fbs) {
				try {
					const parsed = JSON.parse(fbs);
					if (Array.isArray(parsed)) {
						const sanitized = parsed.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n));
						flowBadgeClaimsStorageRef.current = { [FLOW_BADGE_STORAGE_FALLBACK_KEY]: sanitized };
					} else if (parsed && typeof parsed === 'object') {
						const mapped: Record<string, number[]> = {};
						for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
							if (!Array.isArray(value)) continue;
							const sanitized = value.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n));
							if (sanitized.length > 0) {
								mapped[key.toLowerCase()] = sanitized;
							}
						}
						flowBadgeClaimsStorageRef.current = mapped;
					}
				} catch {}
			}
		} catch {}
	}, []);

	useEffect(() => {
		const storageKey = normalizedFlowAddress ?? FLOW_BADGE_STORAGE_GUEST_KEY;
		const storedMap = flowBadgeClaimsStorageRef.current;
		let entries = storedMap[storageKey];
		if ((!entries || entries.length === 0) && storedMap[FLOW_BADGE_STORAGE_FALLBACK_KEY]) {
			entries = storedMap[FLOW_BADGE_STORAGE_FALLBACK_KEY];
		}
		const sanitized = Array.isArray(entries)
			? entries.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n))
			: [];
		flowBadgeClaimedRef.current = new Set(sanitized);
		setFlowBadgeClaimedStreaks(sanitized.slice().sort((a, b) => a - b));
		if (storedMap[FLOW_BADGE_STORAGE_FALLBACK_KEY] && storageKey !== FLOW_BADGE_STORAGE_FALLBACK_KEY) {
			delete storedMap[FLOW_BADGE_STORAGE_FALLBACK_KEY];
		}
	}, [normalizedFlowAddress]);


	const persist = useCallback((newStreak: number, date: string) => {
		try {
			localStorage.setItem(LS_KEYS.STREAK, String(newStreak));
			localStorage.setItem(LS_KEYS.LAST_COMPLETED, date);
		} catch {}
	}, []);

	const persistPoints = useCallback((total: number, todayAmount: number, todayDate: string) => {
		try {
			localStorage.setItem(LS_KEYS.POINTS_TOTAL, String(total));
			localStorage.setItem(LS_KEYS.POINTS_TODAY_AMOUNT, String(todayAmount));
			localStorage.setItem(LS_KEYS.POINTS_TODAY_DATE, todayDate);
		} catch {}
	}, []);

	const persistFlowBadgeClaimsForCurrentAddress = useCallback(() => {
		const storageKey = normalizedFlowAddress ?? FLOW_BADGE_STORAGE_GUEST_KEY;
		const serialized = Array.from(flowBadgeClaimedRef.current).sort((a, b) => a - b);
		flowBadgeClaimsStorageRef.current[storageKey] = serialized;
		if (flowBadgeClaimsStorageRef.current[FLOW_BADGE_STORAGE_FALLBACK_KEY]) {
			delete flowBadgeClaimsStorageRef.current[FLOW_BADGE_STORAGE_FALLBACK_KEY];
		}
		try {
			localStorage.setItem(LS_KEYS.FLOW_BADGE_STREAKS, JSON.stringify(flowBadgeClaimsStorageRef.current));
		} catch {}
		setFlowBadgeClaimedStreaks(serialized);
	}, [normalizedFlowAddress]);

	const hasClaimedFlowBadge = useCallback((target: number) => flowBadgeClaimedRef.current.has(target), []);

	useEffect(() => {
		if (!syncedFlowBadges || syncedFlowBadges.length === 0) return;
		let changed = false;
		for (const badge of syncedFlowBadges) {
			const streakValue = typeof badge.streak === 'number' && Number.isFinite(badge.streak)
				? badge.streak
				: null;
			if (streakValue === null) continue;
			if (!flowBadgeClaimedRef.current.has(streakValue)) {
				flowBadgeClaimedRef.current.add(streakValue);
				changed = true;
			}
		}
		if (changed) {
			persistFlowBadgeClaimsForCurrentAddress();
		}
	}, [syncedFlowBadges, persistFlowBadgeClaimsForCurrentAddress]);

	const queueFlowBadgeMint = useCallback(async (streakValue: number, address: string) => {
		const normalizedAddress = address.startsWith("0x") ? address : `0x${address}`;
		try {
			const res = await fetch('/api/flow-action-intents', {
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					intent: 'mint_quiz_streak_badge',
					payload: {
						address: normalizedAddress,
						streak: streakValue,
						source: 'learning_autoclaim',
					},
					notes: `Auto-queued from learning streak ${streakValue}`,
					meta: {
						source: 'learning_autoclaim',
						category: 'learning',
					},
				}),
			});
			if (!res.ok) {
				throw new Error(`flow_action_intents_${res.status}`);
			}
			flowBadgeClaimedRef.current.add(streakValue);
			persistFlowBadgeClaimsForCurrentAddress();
			try {
				const lang = (localStorage.getItem('cv_lang') || 'id') as 'en' | 'id';
				const message = lang === 'en'
					? `🎖️ Flow badge queued for streak ${streakValue}.`
					: `🎖️ Badge Flow diantrikan untuk streak ${streakValue}.`;
				notify(message, 'flow', `streak_${streakValue}`);
			} catch {
				notify(`🎖️ Badge Flow diantrikan untuk streak ${streakValue}.`, 'flow', `streak_${streakValue}`);
			}
		} catch (error) {
			console.warn('flow badge queue failed', error);
		}
	}, [notify, persistFlowBadgeClaimsForCurrentAddress]);

	const maybeQueueFlowBadge = useCallback((streakValue: number) => {
		if (!flowLinkedAddress) return;
		if (!FLOW_BADGE_STREAK_THRESHOLDS.includes(streakValue)) return;
		if (flowBadgeClaimedRef.current.has(streakValue)) return;
		queueFlowBadgeMint(streakValue, flowLinkedAddress);
	}, [flowLinkedAddress, queueFlowBadgeMint]);

	const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

		const startDailyQuiz = useCallback((category?: string) => {
			let pool = baseQuestions.slice();
			if (category && category !== 'all') {
				// category matching by topic OR difficulty groups (e.g., beginner maps to easy topics)
				const lower = category.toLowerCase();
				if (["beginner","intermediate","advanced","expert"].includes(lower)) {
					const diffMap: Record<string,string[]> = {
						beginner: ["easy"],
						intermediate: ["easy","medium"],
						advanced: ["medium","hard"],
						expert: ["hard"],
					};
					const allowedDiffs = diffMap[lower] || [];
					pool = pool.filter(q => allowedDiffs.includes(q.difficulty));
				} else {
					pool = pool.filter(q => q.topic === lower);
				}
			}
			if (pool.length === 0) pool = baseQuestions.slice();
			// simple shuffle
			pool = [...pool].sort(() => Math.random() - 0.5);
			const selected = pool.slice(0, 5);
			setActiveCategory(category || null);
		setDailyQuestions(selected);
		setCurrentIndex(0);
		setAnswers({});
		setInProgress(true);
		}, []);

	const selectAnswer = useCallback((questionId: string, optionId: string) => {
		setAnswers(prev => {
			if (prev[questionId]) return prev; // immutable once answered
			const q = dailyQuestions.find(q => q.id === questionId);
			if (!q) return prev;
			const correctOpt = q.options.find(o => o.correct);
			const correct = correctOpt?.id === optionId;
			// update cumulative stats (first answer only)
			setTotalQuestionsAnswered(v => {
				const newVal = v + 1;
				try { localStorage.setItem(LS_KEYS.STATS_TOTAL_ANSWERED, String(newVal)); } catch {}
				return newVal;
			});
			if (correct) {
				setTotalCorrectAnswers(v => {
					const newVal = v + 1;
					try { localStorage.setItem(LS_KEYS.STATS_TOTAL_CORRECT, String(newVal)); } catch {}
					return newVal;
				});
			}
			setPerDifficulty(prevDiff => {
				const existing = prevDiff[q.difficulty] || { answered: 0, correct: 0 };
				const updated = {
					...prevDiff,
					[q.difficulty]: {
						answered: existing.answered + 1,
						correct: existing.correct + (correct ? 1 : 0),
					},
				};
				try { localStorage.setItem(LS_KEYS.STATS_PER_DIFF, JSON.stringify(updated)); } catch {}
				return updated;
			});
			setPerTopic(prevTopic => {
				const existing = prevTopic[q.topic] || { answered: 0, correct: 0 };
				const updated = {
					...prevTopic,
					[q.topic]: {
						answered: existing.answered + 1,
						correct: existing.correct + (correct ? 1 : 0),
					},
				};
				try { localStorage.setItem(LS_KEYS.STATS_PER_TOPIC, JSON.stringify(updated)); } catch {}
				return updated;
			});
			return {
				...prev,
				[questionId]: {
					questionId,
						correct,
						selectedOptionId: optionId,
						timestamp: Date.now(),
				},
			};
		});
	}, [dailyQuestions]);

	const nextQuestion = useCallback(() => {
		setCurrentIndex(i => Math.min(i + 1, dailyQuestions.length - 1));
	}, [dailyQuestions.length]);

	const resetQuiz = useCallback(() => {
		setInProgress(false);
		setDailyQuestions([]);
		setAnswers({});
		setCurrentIndex(0);
	}, []);

	const completed = useMemo(() => inProgress && dailyQuestions.length > 0 && Object.keys(answers).length === dailyQuestions.length, [answers, dailyQuestions.length, inProgress]);

	const correctCount = useMemo(() => Object.values(answers).filter(a => a.correct).length, [answers]);

	// When completed, update streak if not already done today
	const completionHandledRef = useRef(false);
	useEffect(() => {
		if (completed && !completionHandledRef.current) {
			completionHandledRef.current = true;
			// streak logic
			let newStreak = streak;
			if (lastCompletedDate === todayKey) {
				// already counted today
			} else {
				if (lastCompletedDate) {
					const yesterday = new Date();
					yesterday.setDate(yesterday.getDate() - 1);
					const yKey = yesterday.toISOString().slice(0, 10);
					if (lastCompletedDate === yKey) {
						newStreak = streak + 1;
					} else {
						newStreak = 1; // reset
					}
				} else {
					newStreak = 1;
				}
				setStreak(newStreak);
				setLastCompletedDate(todayKey);
				persist(newStreak, todayKey);
				maybeQueueFlowBadge(newStreak);
				// trigger fire animation
				setFireBurst(b => b + 1);
								// notify streak milestone (language-aware)
								try {
									const lang = (localStorage.getItem('cv_lang') || 'id') as 'en'|'id';
									const msg = lang === 'en'
										? `🔥 Streak day ${newStreak}! Keep it going.`
										: `🔥 Streak hari ke-${newStreak}! Teruskan.`;
									notify(msg, 'milestone');
								} catch { notify(`🔥 Streak hari ke-${newStreak}! Teruskan.`, 'milestone'); }
			}
			// points award logic (after streak calc so we are sure date variables are set)
			// reset daily points bucket if date changed
			const today = todayKey;
			if (pointsDate !== today) {
				setPointsToday(0);
				setPointsDate(today);
			}
			const potential = correctCount * pointsPerCorrect; // award only for correct answers
			const remaining = Math.max(0, dailyPointsCap - (pointsDate === today ? pointsToday : 0));
			const awarded = Math.min(remaining, potential);
						if (awarded > 0) {
				const newToday = (pointsDate === today ? pointsToday : 0) + awarded;
				const newTotal = pointsTotal + awarded;
				setPointsToday(newToday);
				setPointsTotal(newTotal);
				setLastAwardedPoints(awarded);
				setPointsDate(today);
				persistPoints(newTotal, newToday, today);
															try {
																const lang = (localStorage.getItem('cv_lang') || 'id') as 'en'|'id';
																const msg = lang === 'en'
																	? `✅ Quiz complete: +${awarded} pts (today ${newToday}/${dailyPointsCap}).`
																	: `✅ Kuis selesai: +${awarded} poin (hari ini ${newToday}/${dailyPointsCap}).`;
																notify(msg, 'quiz');
															} catch { notify(`✅ Kuis selesai: +${awarded} poin (hari ini ${newToday}/${dailyPointsCap}).`, 'quiz'); }
			} else {
				setLastAwardedPoints(0);
																						if ((pointsDate === today ? pointsToday : 0) >= dailyPointsCap) {
																							try {
																								const lang = (localStorage.getItem('cv_lang') || 'id') as 'en'|'id';
																								const msg = lang === 'en'
																									? `⚠️ Daily cap reached (${dailyPointsCap}). Practice still improves mastery.`
																									: `⚠️ Batas harian tercapai (${dailyPointsCap}). Latihan tetap meningkatkan penguasaan.`;
																								notify(msg, 'milestone');
																							} catch { notify(`⚠️ Batas harian tercapai (${dailyPointsCap}). Latihan tetap meningkatkan penguasaan.`, 'milestone'); }
																						}
			}
			// auto reset to category selection shortly after completion to avoid stale UI
			setTimeout(() => {
				resetQuiz();
			}, 400);
		}
		if (!completed) {
			completionHandledRef.current = false; // reset gate when not completed
		}
	}, [completed, lastCompletedDate, persist, streak, todayKey, correctCount, pointsToday, pointsTotal, pointsDate, dailyPointsCap, pointsPerCorrect, resetQuiz, persistPoints, maybeQueueFlowBadge]);

// resetQuiz defined earlier to satisfy effect dependency

	const progressPct = useMemo(() => {
		if (!inProgress || dailyQuestions.length === 0) return 0;
		return (Object.keys(answers).length / dailyQuestions.length) * 100;
	}, [answers, dailyQuestions.length, inProgress]);

	const value: LearningContextValue = {
		dailyQuestions,
		currentIndex,
		inProgress,
		answers,
		streak,
		lastCompletedDate,
		startDailyQuiz,
		selectAnswer,
		nextQuestion,
		resetQuiz,
		progressPct,
		completed,
		correctCount,
		fireBurst,
		activeCategory,
		setActiveCategory,
		pointsToday,
		pointsTotal,
		lastAwardedPoints,
		dailyPointsCap,
		pointsPerCorrect,
		totalQuestionsAnswered,
		totalCorrectAnswers,
		perDifficulty,
		perTopic,
		moduleTestResults,
		passModuleTest: (moduleId: string) => {
			setModuleTestResults(prev => {
				if (prev[moduleId]) return prev;
				const updated = { ...prev, [moduleId]: true };
				try { localStorage.setItem(LS_KEYS.MODULE_TEST_RESULTS, JSON.stringify(updated)); } catch {}
								try {
									const lang = (localStorage.getItem('cv_lang') || 'id') as 'en'|'id';
									const msg = lang === 'en'
										? `✅ Module ${moduleId.toUpperCase()} test passed. Next content unlocked.`
										: `✅ Tes modul ${moduleId.toUpperCase()} lulus. Konten berikutnya terbuka.`;
									notify(msg, 'learning', moduleId);
								} catch {}
				return updated;
			});
		},
		moduleProgress,
		markLessonComplete: (moduleId, lessonIndex, totalLessons) => {
			setModuleProgress(prev => {
				const existing = prev[moduleId] || { lessonsCompleted: 0, totalLessons };
				const newCount = Math.max(existing.lessonsCompleted, lessonIndex + 1);
				const updated = { ...prev, [moduleId]: { ...existing, lessonsCompleted: Math.min(newCount, totalLessons), totalLessons } };
				try { localStorage.setItem(LS_KEYS.MODULE_PROGRESS, JSON.stringify(updated)); } catch {}
				return updated;
			});
		},
		recordModuleQuiz: (moduleId, correct, total) => {
			setModuleProgress(prev => {
				const existing = prev[moduleId] || { lessonsCompleted: 0, totalLessons: total };
				const updated = { ...prev, [moduleId]: { ...existing, quizCorrect: correct, quizTotal: total, totalLessons: existing.totalLessons || existing.lessonsCompleted } };
				try { localStorage.setItem(LS_KEYS.MODULE_PROGRESS, JSON.stringify(updated)); } catch {}
				return updated;
			});
		},
		flowBadges: syncedFlowBadges,
		isLoadingFlowBadges: flowBadgesLoading,
		isFetchingFlowBadges: flowBadgesFetching,
		flowBadgesError,
		refreshFlowBadges,
		flowBadgeClaimedStreaks,
		hasClaimedFlowBadge,
	};

	return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
};

export const useLearning = () => {
	const ctx = useContext(LearningContext);
	if (!ctx) throw new Error("useLearning must be used within LearningProvider");
	return ctx;
};

