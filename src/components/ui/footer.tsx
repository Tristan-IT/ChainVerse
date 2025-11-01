import { BookOpen, TrendingUp, Users, Mail, Twitter, Github, MessageCircle } from "lucide-react";
import LogoImg from '@/assets/ChainVerse-logo.png';
import { useI18n } from '@/context/i18n-context';

const Footer = () => {
  const { t, lang } = useI18n();

  const footerLinks = {
    Learn: [
      { name: t('footer.learn.beginner'), href: '#' },
      { name: t('footer.learn.tradingStrategies'), href: '#' },
      { name: t('footer.learn.defiGuide'), href: '#' },
      { name: t('footer.learn.nftBasics'), href: '#' }
    ],
    Tools: [
  // Portfolio Tracker -> Interactive Learning (portfolio) on landing
  { name: t('footer.tools.portfolioTracker'), href: '/#interactive' },
  // Live Trading -> dedicated Flow trading launch page
  { name: t('footer.tools.tradingSimulator'), href: '/trading' },
  // Market Analysis -> Market section on landing
  { name: t('footer.tools.marketAnalysis'), href: '/#market' },
  // Price Alerts -> Market section on landing
  { name: t('footer.tools.priceAlerts'), href: '/#market' }
    ],
    Community: [
      { name: t('footer.community.discord'), href: '#' },
      { name: t('footer.community.telegram'), href: '#' },
      { name: t('footer.community.forum'), href: '#' },
      { name: t('footer.community.events'), href: '#' }
    ],
  } as const;

  const socialLinks = [
    { icon: Twitter, href: "#", label: "Twitter" },
    { icon: MessageCircle, href: "#", label: "Discord" },
    { icon: Github, href: "#", label: "GitHub" },
    { icon: Mail, href: "#", label: "Email" }
  ];

  return (
    <footer className="relative bg-card/20 border-t border-border/30 overflow-hidden">
      {/* Background elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="crypto-float absolute top-10 left-10 w-6 h-6 rounded-full gradient-primary opacity-20" />
        <div className="crypto-float absolute top-20 right-20 w-4 h-4 rounded-full gradient-secondary opacity-30" style={{ animationDelay: '1s' }} />
        <div className="crypto-float absolute bottom-20 left-1/3 w-5 h-5 rounded-full gradient-accent opacity-25" style={{ animationDelay: '2s' }} />
      </div>
      
  <div className="max-w-7xl mx-auto px-4 xs:px-5 sm:px-6 py-12 sm:py-16 relative z-10">
        {/* Main Footer Content */}
  <div className="grid grid-cols-1 xs:grid-cols-2 tab:grid-cols-5 gap-8 sm:gap-10 md:gap-12 mb-12">
          {/* Brand Section */}
          <div className="tab:col-span-2 lg:col-span-2">
            <div className="flex items-center gap-3 mb-6">
              <img src={LogoImg} alt="ChainVerse Logo" className="h-12 w-auto object-contain drop-shadow" loading="lazy" decoding="async" />
              <h3 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">ChainVerse</h3>
            </div>
            
            <p className="text-muted-foreground mb-6 leading-relaxed">
              {t('footer.tagline')}
            </p>
            
    <div className="flex items-center gap-3 flex-wrap">
              {socialLinks.map((social, index) => (
                <a 
                  key={index}
                  href={social.href}
                  aria-label={social.label}
      className="w-10 h-10 rounded-lg bg-card/50 hover:bg-primary/20 border border-border/30 hover:border-primary/30 flex items-center justify-center transition-all duration-300 group"
                >
                  <social.icon className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </a>
              ))}
            </div>
          </div>
          
          {/* Links Sections */}
      {Object.entries(footerLinks).map(([category, links]) => (
      <div key={category}>
    <h4 className="font-semibold mb-4 text-foreground">{t(`footer.${category.toLowerCase()}`)}</h4>
              <ul className="space-y-3">
                {links.map((link, index) => (
                  <li key={index}>
                    <a 
            href={link.href}
            className="text-muted-foreground hover:text-primary transition-colors duration-300 break-words"
                    >
                      {link.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        
        {/* Newsletter Section */}
  <div className="crypto-card bg-gradient-to-r from-primary/10 to-secondary/10 border-primary/20 mb-12 p-6 sm:p-8">
          <div className="text-center">
            <h3 className="text-lg xs:text-xl tab:text-2xl font-bold mb-3">
              {t('footer.stayUpdated',{ brand:'ChainVerse'})}
            </h3>
            <p className="text-muted-foreground mb-6 text-sm xs:text-[15px] tab:text-base">
              {t('footer.newsletterSubtitle')}
            </p>
            
            <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto w-full">
              <input 
                type="email" 
                placeholder={t('footer.placeholderEmail')}
                className="flex-1 px-4 py-3 rounded-lg bg-card/50 border border-border/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
              <button className="btn-primary px-6 py-3 whitespace-nowrap">
                {t('footer.subscribe')}
              </button>
            </div>
          </div>
        </div>
        
        {/* Bottom Bar */}
        <div className="border-t border-border/30 pt-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-muted-foreground text-sm">
              {t('footer.copyright',{ year: new Date().getFullYear() })}
            </div>
            
            <div className="flex items-center gap-6 text-sm">
              <a href="#" className="text-muted-foreground hover:text-primary transition-colors">
                {t('footer.privacy')}
              </a>
              <a href="#" className="text-muted-foreground hover:text-primary transition-colors">
                {t('footer.terms')}
              </a>
              <a href="#" className="text-muted-foreground hover:text-primary transition-colors">
                {t('footer.cookie')}
              </a>
            </div>
            
            <div className="text-sm text-muted-foreground italic">
              {t('footer.quote')}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;