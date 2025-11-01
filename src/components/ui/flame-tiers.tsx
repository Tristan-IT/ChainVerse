import React from 'react';
import FlameStreak from '@/components/ui/flame-streak';

type Props = { size?: number; animated?: boolean; className?: string };

const BaseIcon: React.FC<Props & { days: number }> = ({ days, size = 24, animated = false, className }) => (
  <div className={className} style={{ lineHeight: 0 }}>
    {/* pointer-events disabled to keep icons non-interactive */}
    <div className="pointer-events-none inline-block" style={{ width: size, height: size }}>
      <FlameStreak size={size} days={days as any} animate={animated} hover={false} />
    </div>
  </div>
);

export const FlameTier1Icon: React.FC<Props> = (p) => <BaseIcon {...p} days={1} />;
export const FlameTier10Icon: React.FC<Props> = (p) => <BaseIcon {...p} days={10} />;
export const FlameTier30Icon: React.FC<Props> = (p) => <BaseIcon {...p} days={30} />;
export const FlameTier100Icon: React.FC<Props> = (p) => <BaseIcon {...p} days={100} />;
export const FlameTier200Icon: React.FC<Props> = (p) => <BaseIcon {...p} days={200} />;

export default {
  FlameTier1Icon,
  FlameTier10Icon,
  FlameTier30Icon,
  FlameTier100Icon,
  FlameTier200Icon,
};
