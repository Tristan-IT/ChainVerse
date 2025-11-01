import { Users, MessageCircle, Heart, Globe, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from '@/context/i18n-context';

const CommunitySection = () => {
  const { t } = useI18n();
  const communityStats = [
    { icon: Users, label: t('community.stat.activeMembers'), value: '100K+', gradient: 'gradient-primary' },
    { icon: MessageCircle, label: t('community.stat.dailyDiscussions'), value: '5.2K', gradient: 'gradient-secondary' },
    { icon: Heart, label: t('community.stat.successStories'), value: '2.8K', gradient: 'gradient-accent' },
    { icon: Globe, label: t('community.stat.countries'), value: '180+', gradient: 'gradient-crypto' }
  ];

  return (
  <section className="py-20 md:py-24 px-4 sm:px-6 bg-card/10 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="crypto-float absolute top-20 left-20 w-16 h-16 rounded-full gradient-primary opacity-20" />
        <div className="crypto-float absolute top-40 right-32 w-12 h-12 rounded-full gradient-secondary opacity-30" style={{ animationDelay: '1s' }} />
        <div className="crypto-float absolute bottom-40 left-40 w-20 h-20 rounded-full gradient-accent opacity-15" style={{ animationDelay: '2s' }} />
        <div className="crypto-float absolute bottom-32 right-20 w-14 h-14 rounded-full gradient-crypto opacity-25" style={{ animationDelay: '3s' }} />
        
        {/* Connection lines */}
        <div className="absolute top-1/2 left-1/4 w-32 h-1 bg-gradient-to-r from-primary/20 to-secondary/20 rounded-full transform -rotate-45" />
        <div className="absolute top-1/3 right-1/4 w-24 h-1 bg-gradient-to-r from-secondary/20 to-accent/20 rounded-full transform rotate-45" />
      </div>
      
      <div className="max-w-7xl mx-auto relative z-10">
  <div className="text-center mb-12 md:mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            {t('community.joinHeading',{ brand:'ChainVerse' }).split(':brand').join('ChainVerse')}
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            {t('community.joinTagline')}
          </p>
        </div>

        {/* Community Stats */}
  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6 mb-12 md:mb-16">
          {communityStats.map((stat, index) => (
            <div 
              key={index}
              className="crypto-card text-center group"
            >
              <div className={`w-16 h-16 ${stat.gradient} rounded-xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300`}>
                <stat.icon className="h-8 w-8 text-white" />
              </div>
              <div className="text-2xl md:text-3xl font-bold text-gradient-primary mb-2">
                {stat.value}
              </div>
              <div className="text-muted-foreground">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Main Community Card */}
  <div className="crypto-card relative overflow-hidden mt-4">
          <div className="absolute inset-0 gradient-hero opacity-20" />
          
          <div className="relative z-10 text-center">
            <div className="w-24 h-24 gradient-crypto rounded-full flex items-center justify-center mx-auto mb-8 crypto-glow">
              <Globe className="h-12 w-12 text-white" />
            </div>
            
            <h3 className="text-2xl md:text-3xl font-bold mb-6">
              {t('community.educating',{ oneBlock: t('community.oneBlock') })}
            </h3>
            
            <p className="text-base md:text-lg text-muted-foreground mb-8 max-w-3xl mx-auto">
              {t('community.mission')}
            </p>
            
            {/* Community Platforms */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-8 max-w-2xl mx-auto">
              <div className="crypto-card bg-card/30 hover:bg-card/50 cursor-pointer group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg gradient-primary flex items-center justify-center">
                    <MessageCircle className="h-6 w-6 text-white" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-semibold group-hover:text-primary transition-colors">
                      {t('community.discord')}
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {t('community.discordDesc')}
                    </p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
                </div>
              </div>
              
              <div className="crypto-card bg-card/30 hover:bg-card/50 cursor-pointer group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg gradient-secondary flex items-center justify-center">
                    <Users className="h-6 w-6 text-white" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-semibold group-hover:text-secondary transition-colors">
                      {t('community.telegram')}
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {t('community.telegramDesc')}
                    </p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-secondary transition-colors ml-auto" />
                </div>
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button className="btn-primary text-lg px-8 py-4">
                <Users className="mr-2 h-5 w-5" />
                {t('community.joinDiscord')}
              </Button>
              <Button className="btn-secondary text-lg px-8 py-4">
                <MessageCircle className="mr-2 h-5 w-5" />
                {t('community.joinTelegram')}
              </Button>
            </div>
          </div>
        </div>

        {/* Success Stories Preview */}
        <div className="mt-16 text-center">
          <h3 className="text-2xl font-bold mb-8">
            {t('community.testimonialsHeading',{ community: t('footer.community') })}
          </h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
            {[
              {
                name: 'Sarah K.',
                role: t('community.role.defiEnthusiast'),
                quote: 'ChainVerse transformed my understanding of crypto. From zero knowledge to managing my own DeFi portfolio!',
                gradient: "gradient-primary"
              },
              {
                name: 'Mike R.',
                role: t('community.role.dayTrader'),
                quote: 'The interactive simulations helped me practice strategies risk-free before investing real money.',
                gradient: "gradient-secondary"
              },
              {
                name: 'Anna L.',
                role: t('community.role.blockchainDev'),
                quote: 'The roadmap guided me from basics to building my first DApp. Amazing learning experience!',
                gradient: "gradient-accent"
              }
            ].map((testimonial, index) => (
              <div key={index} className="crypto-card">
                <div className={`w-12 h-12 rounded-full ${testimonial.gradient} flex items-center justify-center mx-auto mb-4`}>
                  <span className="text-white font-bold text-lg">
                    {testimonial.name.charAt(0)}
                  </span>
                </div>
                <p className="text-muted-foreground mb-4 italic">
                  "{testimonial.quote}"
                </p>
                <div className="font-semibold">{testimonial.name}</div>
                <div className="text-sm text-muted-foreground">{testimonial.role}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default CommunitySection;