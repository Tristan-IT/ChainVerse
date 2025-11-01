import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, User, Lock, Eye, EyeOff, Loader2, ShieldPlus, Check, AlertCircle, Globe, Github, ArrowRight, LogIn, TrendingUp, Compass } from 'lucide-react';
import { useI18n } from '@/context/i18n-context';
import AuthWalletPrompt from '@/components/ui/auth-wallet-prompt';

const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);
  const [touched, setTouched] = useState<{[k:string]:boolean}>({});
  const [accept, setAccept] = useState(false);
  const firstRef = useRef<HTMLInputElement|null>(null);
  const [capsLock, setCapsLock] = useState(false);

  useEffect(()=>{ firstRef.current?.focus(); },[]);

  const emailValid = useMemo(()=> /[^@\s]+@[^@\s]+\.[^@\s]+/.test(email), [email]);
  const usernameValid = useMemo(()=> /^[a-zA-Z0-9_]{3,16}$/.test(username), [username]);
  const passwordScore = useMemo(()=>{
    let score = 0; if(password.length >= 8) score++; if(/[A-Z]/.test(password)) score++; if(/[a-z]/.test(password)) score++; if(/[0-9]/.test(password)) score++; if(/[^A-Za-z0-9]/.test(password)) score++; return score; },[password]);
  const passwordValid = passwordScore >= 3; // basic bar
  const passwordsMatch = confirm === password && password.length>0;
  const formValid = emailValid && usernameValid && passwordValid && passwordsMatch && accept;
  const registerQuickLinks = useMemo(() => [
    {
      title: t('auth.quickLink.loginTitle'),
      description: t('auth.quickLink.loginDesc'),
      href: '/login',
      icon: LogIn,
    },
    {
      title: t('auth.quickLink.trendsTitle'),
      description: t('auth.quickLink.trendsDesc'),
      href: '/trends',
      icon: TrendingUp,
    },
    {
      title: t('auth.quickLink.guestTitle'),
      description: t('auth.quickLink.guestDesc'),
      href: '/',
      icon: Compass,
    },
  ], [t]);
  const passwordStrengthLabel = [0,1,2,3,4,5].map(i=>t(`auth.strength.${i}`))[passwordScore] || t('auth.strength.0');
  const passwordStrengthColor = ['bg-red-500','bg-orange-500','bg-amber-500','bg-yellow-500','bg-emerald-500','bg-primary'][passwordScore] || 'bg-red-500';

  const startOAuth = useCallback((provider: 'google' | 'github') => {
    window.location.href = `/.netlify/functions/oauth-${provider}`;
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setTouched({email:true,username:true,password:true,confirm:true,accept:true});
  if(!formValid){ setError(t('auth.invalidFields')); return; }
    setError(''); setLoading(true);
    try {
      const result = await register(email, username, password);
      if (result?.needsVerification) {
        const target = `/verify-email?status=pending&email=${encodeURIComponent(email)}`;
        navigate(target);
        return;
      }
      navigate('/verify-email');
  } catch (err: any) {
    const code = err?.code || 'register_failed';
    if (code === 'email_in_use') {
      setError(t('auth.emailInUse'));
    } else if (code === 'email_domain_invalid') {
      setError(t('auth.emailDomainInvalid'));
    } else if (code === 'email_send_failed') {
      setError(t('auth.emailSendFailed'));
    } else {
      setError(t('auth.registrationFailed'));
    }
  } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/40">
      <Navbar />
      <div className="flex-1 px-4 pb-16 pt-24 md:pt-28">
        <div className="mx-auto grid max-w-5xl gap-8 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] xl:items-stretch">
          <div className="relative">
            <div className="absolute -inset-1 rounded-[2.75rem] bg-gradient-to-br from-primary/35 via-secondary/25 to-accent/25 blur-2xl opacity-40" />
            <div className="relative flex h-full flex-col overflow-hidden rounded-[2.25rem] border border-border/45 bg-card/80 shadow-[0_24px_70px_-26px_hsl(var(--primary)/0.55)] backdrop-blur-xl">
              <div className="pointer-events-none absolute -bottom-36 right-6 h-72 w-72 rotate-12 rounded-full bg-primary/15 blur-3xl" />
              <div className="pointer-events-none absolute -top-24 -left-24 h-60 w-60 -rotate-12 rounded-full bg-secondary/20 blur-3xl" />
              <div className="relative z-[1] p-8 md:p-10">
                <div className="mb-2 flex items-center gap-3">
                  <ShieldPlus className="h-6 w-6 text-primary" />
                  <h1 className="text-2xl font-bold">{t('auth.createAccount')}</h1>
                </div>
                <p className="mb-6 text-sm text-muted-foreground">{t('auth.createSubtitle')}</p>
                {error && <div className="mb-4 flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500 sm:text-sm"><AlertCircle className="mt-0.5 h-4 w-4" /><span>{error}</span></div>}
                <form onSubmit={submit} className="space-y-5" noValidate>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wide uppercase text-foreground/70">{t('auth.email')}</label>
                <div className="relative group">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition" />
                  <input ref={firstRef} type="email" value={email} onChange={e=>setEmail(e.target.value)} onBlur={()=>setTouched(t=>({...t,email:true}))} placeholder={t('auth.enterEmailPlaceholder')} autoComplete="email" className={`w-full pl-10 pr-3 py-2.5 rounded-lg bg-background/50 border text-sm transition focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground/50 ${(touched.email && !emailValid)?'border-red-500/60':'border-border/40 focus:border-primary/60'}`} aria-invalid={touched.email && !emailValid || undefined} aria-describedby={touched.email && !emailValid ? 'reg-email-error':undefined} />
                </div>
                {touched.email && !emailValid && <p id="reg-email-error" className="text-[11px] text-red-500">{t('auth.enterValidEmail')}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wide uppercase text-foreground/70">{t('auth.username')}</label>
                <div className="relative group">
                  <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition" />
                  <input value={username} onChange={e=>setUsername(e.target.value)} onBlur={()=>setTouched(t=>({...t,username:true}))} placeholder={t('auth.usernamePlaceholder')} autoComplete="username" className={`w-full pl-10 pr-3 py-2.5 rounded-lg bg-background/50 border text-sm transition focus:outline-none focus:ring-2 focus:ring-primary/40 ${(touched.username && !usernameValid)?'border-red-500/60':'border-border/40 focus:border-primary/60'}`} aria-invalid={touched.username && !usernameValid || undefined} aria-describedby={touched.username && !usernameValid ? 'reg-username-error':undefined} />
                </div>
                {touched.username && !usernameValid && <p id="reg-username-error" className="text-[11px] text-red-500">{t('auth.usernameRules')}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wide uppercase text-foreground/70">{t('auth.password')}</label>
                <div className="relative group">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition" />
                  <input type={showPw? 'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} onBlur={()=>setTouched(t=>({...t,password:true}))} onKeyUp={(e)=> setCapsLock(e.getModifierState && e.getModifierState('CapsLock'))} placeholder={t('auth.passwordMinHint')} autoComplete="new-password" className={`w-full pl-10 pr-10 py-2.5 rounded-lg bg-background/50 border text-sm transition focus:outline-none focus:ring-2 focus:ring-primary/40 ${(touched.password && !passwordValid)?'border-red-500/60':'border-border/40 focus:border-primary/60'}`} aria-invalid={touched.password && !passwordValid || undefined} aria-describedby={touched.password && !passwordValid ? 'reg-password-error':undefined} />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary" onClick={()=>setShowPw(s=>!s)} aria-label={showPw? t('generic.cancel'):t('generic.save')}>{showPw? <EyeOff className="w-4 h-4" />:<Eye className="w-4 h-4" />}</button>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-border/50 overflow-hidden">
                    <div className={`h-full transition-all ${passwordStrengthColor}`} style={{width: `${(passwordScore/5)*100}%`}} />
                  </div>
                  <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{passwordStrengthLabel}</span>
                </div>
                {touched.password && !passwordValid && <p id="reg-password-error" className="text-[11px] text-red-500">{t('auth.useMix')}</p>}
                {capsLock && <p className="text-[11px] text-amber-500">{t('auth.capsLockOn')}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wide uppercase text-foreground/70">{t('auth.confirmPassword')}</label>
                <div className="relative group">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition" />
                  <input type={showPw2? 'text':'password'} value={confirm} onChange={e=>setConfirm(e.target.value)} onBlur={()=>setTouched(t=>({...t,confirm:true}))} placeholder={t('auth.passwordRepeatPlaceholder')} autoComplete="new-password" className={`w-full pl-10 pr-10 py-2.5 rounded-lg bg-background/50 border text-sm transition focus:outline-none focus:ring-2 focus:ring-primary/40 ${(touched.confirm && !passwordsMatch)?'border-red-500/60':'border-border/40 focus:border-primary/60'}`} aria-invalid={touched.confirm && !passwordsMatch || undefined} aria-describedby={touched.confirm && !passwordsMatch ? 'reg-confirm-error':undefined} />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary" onClick={()=>setShowPw2(s=>!s)} aria-label={showPw2? t('generic.cancel'):t('generic.save')}>{showPw2? <EyeOff className="w-4 h-4" />:<Eye className="w-4 h-4" />}</button>
                </div>
                {touched.confirm && !passwordsMatch && <p id="reg-confirm-error" className="text-[11px] text-red-500">{t('auth.passwordsNoMatch')}</p>}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <input id="terms" type="checkbox" checked={accept} onChange={e=>setAccept(e.target.checked)} onBlur={()=>setTouched(t=>({...t,accept:true}))} className="accent-primary size-4" />
                <label htmlFor="terms" className="select-none">{t('auth.termsAgree')} <button type="button" onClick={()=>alert('Show Terms & Conditions modal later')} className="text-primary hover:underline font-medium">{t('auth.terms')}</button>.</label>
              </div>
              {touched.accept && !accept && <p className="text-[11px] text-red-500">{t('auth.mustAccept')}</p>}
              <Button disabled={loading || !formValid} className="w-full btn-primary relative disabled:opacity-60 group">
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {!loading && <ShieldPlus className="w-4 h-4 mr-2 group-hover:rotate-6 transition" />}
                {loading ? t('auth.creatingAcc') : t('auth.createAccount')}
              </Button>
              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border/40" /></div>
                <div className="relative flex justify-center"><span className="bg-card/70 px-2 text-[10px] uppercase tracking-wide text-muted-foreground">{t('auth.or')}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button type="button" variant="outline" className="w-full" onClick={()=>startOAuth('google')}><Globe className="w-4 h-4" /> {t('auth.google')}</Button>
                <Button type="button" variant="outline" className="w-full" onClick={()=>startOAuth('github')}><Github className="w-4 h-4" /> {t('auth.github')}</Button>
              </div>
              {formValid && !error && <p className="flex items-center gap-1 text-[11px] text-emerald-500"><Check className="w-3 h-3" /> {t('auth.readyReg')}</p>}
                </form>
                <p className="mt-6 text-xs text-muted-foreground">{t('auth.haveAccount')} <Link to="/login" className="font-medium text-primary hover:underline">{t('auth.signIn')}</Link></p>
              </div>
              <div className="relative z-[1] space-y-4 border-t border-border/40 bg-background/40 p-6 text-xs text-muted-foreground/90">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-foreground/85">{t('auth.quickLinksTitle')}</p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground/90">{t('auth.quickLinksDesc')}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {registerQuickLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <a
                        key={item.title}
                        href={item.href}
                        className="group flex flex-col gap-2 rounded-xl border border-border/50 bg-background/60 p-4 transition hover:border-primary/35 hover:bg-primary/10"
                      >
                        <div className="flex items-center gap-2 text-primary">
                          <Icon className="h-4 w-4" />
                          <span className="text-xs font-semibold text-foreground/85 group-hover:text-foreground">{item.title}</span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-muted-foreground/85">{item.description}</p>
                        <span className="mt-auto inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary group-hover:translate-x-1 group-hover:bg-primary/20 group-hover:text-foreground">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          <AuthWalletPrompt className="h-full" />
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default RegisterPage;
