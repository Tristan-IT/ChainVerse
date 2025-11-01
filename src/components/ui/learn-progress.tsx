import React, { useMemo } from 'react';
import { useLearning } from '@/context/learning-context';

const LearnProgressBar: React.FC<{ className?: string; label?: string }> = ({ className = '', label = 'Progress Belajar' }) => {
  const { moduleProgress } = useLearning();
  const overall = useMemo(() => {
    const vals = Object.values(moduleProgress || {});
    if (!vals.length) return 0;
    const sum = vals.reduce((s, m) => s + (m.totalLessons ? (m.lessonsCompleted / m.totalLessons) * 100 : 0), 0);
    return Math.round(sum / vals.length);
  }, [moduleProgress]);
  return (
    <div className={`space-y-1 ${className}`}>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{label}</span>
        <span>{overall}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-gradient-to-r from-primary via-secondary to-accent" style={{ width: overall + '%' }} />
      </div>
    </div>
  );
};

export default LearnProgressBar;
