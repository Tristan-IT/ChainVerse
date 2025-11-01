import React from 'react';
import { useLearning } from '@/context/learning-context';
import { Trophy, Flame } from 'lucide-react';


export const PointsIndicator: React.FC<{ expanded?: boolean } > = ({ expanded = false }) => {
	const { pointsTotal, pointsToday, dailyPointsCap, streak } = useLearning();
	const pct = Math.min(100, (pointsToday / dailyPointsCap) * 100 || 0);
	return (
		<div className={`flex items-center gap-2 ${expanded ? 'px-3 py-2 rounded-xl bg-card/60 border border-border/40 shadow-sm' : ''}`}>      
			<div className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 text-[11px] font-medium text-primary">
				<Trophy className="w-3.5 h-3.5" /> {pointsTotal} pts
			</div>
			<div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-full bg-accent/10 border border-accent/30 text-[11px] text-accent font-medium">
				{pointsToday}/{dailyPointsCap} today
			</div>
			<div className="flex items-center gap-1 px-2 py-1 rounded-full bg-orange-500/10 border border-orange-400/30 text-[11px] text-orange-400 font-medium">
				<Flame className="w-3.5 h-3.5" /> {streak}
			</div>
			{expanded && (
				<div className="w-28 h-1.5 rounded-full bg-muted overflow-hidden">
					<div className="h-full bg-gradient-to-r from-primary via-secondary to-accent" style={{ width: pct + '%' }} />
				</div>
			)}
		</div>
	);
};

export default PointsIndicator;
