import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLearning } from "@/context/learning-context";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, CheckCircle2, Flame, XCircle } from "lucide-react";
import StreakFire from "./streak-fire";
import React from "react";

interface QuizModalProps {
	open: boolean;
	onOpenChange: (v: boolean) => void;
}

const QuizModal: React.FC<QuizModalProps> = ({ open, onOpenChange }) => {
	const { inProgress, startDailyQuiz, dailyQuestions, currentIndex, answers, selectAnswer, nextQuestion, progressPct, completed, correctCount, streak, fireBurst } = useLearning();
	const current = dailyQuestions[currentIndex];
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-2xl">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-3 text-xl">
						Daily Quiz <span className="text-sm font-medium text-muted-foreground">Keep your streak alive</span>
						<div className="relative ml-auto">
							<div className="flex items-center gap-1 text-xs px-3 py-1 rounded-full bg-accent/10 border border-accent/30">
								<Flame className="w-3 h-3 text-accent" /> {streak}
							</div>
							<StreakFire burstKey={fireBurst} size={60} />
						</div>
					</DialogTitle>
					<DialogDescription className="sr-only">Answer questions to maintain streak</DialogDescription>
				</DialogHeader>
				{!inProgress && !completed && (
					<div className="py-8 text-center space-y-6">
						<p className="text-muted-foreground">Answer 5 quick questions for today.</p>
						<Button onClick={startDailyQuiz} className="btn-primary">Start Now</Button>
					</div>
				)}
				{inProgress && current && (
					<div className="space-y-6">
						<div className="w-full bg-muted/40 rounded-full h-2 overflow-hidden">
							<motion.div initial={{width:0}} animate={{width:`${progressPct}%`}} className="h-full bg-gradient-to-r from-primary via-secondary to-accent" />
						</div>
						<AnimatePresence mode="wait">
							<motion.div key={current.id} initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-10}} transition={{duration:0.35}} className="space-y-5">
								<h3 className="font-semibold text-lg leading-snug">{current.question}</h3>
								<div className="space-y-2">
									{current.options.map(opt => {
										const answered = answers[current.id];
										const isSelected = answered?.selectedOptionId === opt.id;
										const isCorrect = opt.correct;
										return (
											<button key={opt.id} disabled={!!answered} onClick={()=>selectAnswer(current.id,opt.id)} className={`w-full text-left p-3 rounded-lg border text-sm transition-all ${answered ? isCorrect ? 'border-green-500/60 bg-green-500/10' : isSelected ? 'border-red-500/60 bg-red-500/10' : 'border-border/30 bg-card/40' : 'border-border/40 hover:border-primary/70 hover:bg-primary/10'}`}> 
												<span className="flex items-center justify-between gap-4">
													<span className="flex-1">{opt.text}</span>
													{answered && isCorrect && <CheckCircle2 className="w-4 h-4 text-green-500" />}
													{answered && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-red-500" />}
													{!answered && <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100" />}
												</span>
												{answered && isCorrect && opt.explanation && <p className="mt-2 text-xs text-green-600 dark:text-green-400">{opt.explanation}</p>}
												{answered && isSelected && !isCorrect && opt.explanation && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{opt.explanation}</p>}
											</button>
										);
									})}
								</div>
								<div className="flex items-center justify-between pt-2">
									<span className="text-xs text-muted-foreground">Correct: <span className="font-medium text-primary">{Object.values(answers).filter(a=>a.correct).length}</span></span>
									{answers[current.id] && currentIndex < dailyQuestions.length-1 && (
										<Button size="sm" variant="secondary" onClick={nextQuestion}>Next</Button>
									)}
									{answers[current.id] && currentIndex === dailyQuestions.length-1 && (
										<Button size="sm" onClick={nextQuestion} className="btn-primary">Finish</Button>
									)}
								</div>
							</motion.div>
						</AnimatePresence>
					</div>
				)}
				{completed && (
					<div className="py-8 text-center space-y-4">
						<h3 className="text-xl font-semibold">Great Job! 🔥</h3>
						<p className="text-sm text-muted-foreground">You answered <span className="text-primary font-semibold">{correctCount}</span> correctly.</p>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
};

export default QuizModal;
