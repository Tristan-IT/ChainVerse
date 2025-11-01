import { BookOpen, TrendingUp, GamepadIcon, Globe } from "lucide-react";
import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { useI18n } from '@/context/i18n-context';

const ValueProposition = () => {
  const ref = useRef(null);
  const { t } = useI18n();
  const isInView = useInView(ref, { once: true, amount: 0.2 });
  const features = [
    { icon: BookOpen, title: t('value.feature1.title'), description: t('value.feature1.desc'), gradient: 'gradient-primary' },
    { icon: TrendingUp, title: t('value.feature2.title'), description: t('value.feature2.desc'), gradient: 'gradient-secondary' },
    { icon: GamepadIcon, title: t('value.feature3.title'), description: t('value.feature3.desc'), gradient: 'gradient-accent' },
    { icon: Globe, title: t('value.feature4.title'), description: t('value.feature4.desc'), gradient: 'gradient-crypto' }
  ];

  return (
    <section ref={ref} className="py-24 px-6 bg-gradient-to-b from-background to-card/20">
      <div className="max-w-7xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 50 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            {t('value.why')} <span className="text-gradient-primary">ChainVerse</span>{t('value.questionMark')}
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            {t('value.subtitle')}
          </p>
        </motion.div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, index) => (
            <motion.div 
              key={index} 
              initial={{ opacity: 0, y: 50 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: index * 0.2 }}
              className="crypto-card relative"
            >
              <div 
                className={`w-16 h-16 rounded-xl ${feature.gradient} flex items-center justify-center mb-6 glow-primary`}
              >
                <feature.icon className="h-8 w-8 text-white" />
              </div>
              
              <h3 className="text-xl font-semibold mb-4">
                {feature.title}
              </h3>
              
              <p className="text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
              
              {/* Removed hover overlay for non-clickable cards */}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ValueProposition;