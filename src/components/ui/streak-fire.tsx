import { motion, AnimatePresence } from 'framer-motion';
import React from 'react';

interface StreakFireProps {
  burstKey: number; 
  size?: number;
}


const StreakFire: React.FC<StreakFireProps> = ({ burstKey, size = 80 }) => {
  return (
    <div className="absolute -top-10 -right-6 pointer-events-none select-none">
      <AnimatePresence mode="popLayout">
        <motion.div
          key={burstKey}
          initial={{ scale: 0.3, opacity: 0, rotate: -15 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.4, opacity: 0, rotate: 15 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          style={{ width: size, height: size }}
          className="relative"
        >
          {[0,1,2].map(i => (
            <motion.span
              key={i}
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: 1 + i*0.15, opacity: 0.35 - i*0.08 }}
              transition={{ duration: 1.3, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full"
              style={{
                background: i === 0
                  ? 'radial-gradient(circle at 50% 65%, rgba(255,140,0,0.9), rgba(255,69,0,0.2), transparent 70%)'
                  : i === 1
                    ? 'radial-gradient(circle at 50% 60%, rgba(255,200,0,0.5), rgba(255,120,0,0.15), transparent 60%)'
                    : 'radial-gradient(circle at 50% 55%, rgba(255,255,255,0.35), rgba(255,160,0,0.05), transparent 55%)',
                filter: 'blur(4px)'
              }}
            />
          ))}
          <div className="absolute inset-0">
            {[...Array(6)].map((_,i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, scale: 0, x:0, y:0 }}
                animate={{ opacity: [0,1,0], scale: [0,1,0.2], x: (Math.random()-0.5)*50, y: -40 - Math.random()*30 }}
                transition={{ duration: 1 + Math.random()*0.4, delay: 0.1 + i*0.07 }}
                className="absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-gradient-to-r from-yellow-300 to-orange-500 shadow [box-shadow:0_0_10px_rgba(255,160,0,0.6)]"
              />
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default StreakFire;
