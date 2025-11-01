import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Loader2, ShieldCheck, LogIn, UserPlus, ArrowRight, Check, AlertCircle, Globe, Github, Sparkles, Compass } from 'lucide-react';
import { useI18n } from '@/context/i18n-context';
import AuthWalletPrompt from '@/components/ui/auth-wallet-prompt';

const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [touched, setTouched] = useState<{[k:string]:boolean}>({});
  const firstFieldRef = useRef<HTMLInputElement|null>(null);
  const [capsLock, setCapsLock] = useState(false);

  useEffect(()=>{ firstFieldRef.current?.focus(); },[]);

  // Prefill remembered email
  useEffect(()=>{
    try { const saved = localStorage.getItem('cv_login_email'); if(saved) setEmail(saved); } catch {}
  },[]);

  const emailValid = useMemo(()=> /[^@\s]+@[^@\s]+\.[^@\s]+/.test(email), [email]);
  const passwordValid = useMemo(()=> password.length >= 6, [password]);
  const formValid = emailValid && passwordValid;
  const loginQuickLinks = useMemo(() => [
    {
      title: t('auth.quickLink.registerTitle'),
      description: t('auth.quickLink.registerDesc'),
      href: '/register',
      icon: UserPlus,
    },
    {
      title: t('auth.quickLink.learnTitle'),
      description: t('auth.quickLink.learnDesc'),
      href: '/learn',
      icon: Sparkles,
    },
    {
      title: t('auth.quickLink.guestTitle'),
      description: t('auth.quickLink.guestDesc'),
      href: '/',
      icon: Compass,
    },
  ], [t]);

  const startOAuth = useCallback((provider: 'google' | 'github') => {
    window.location.href = `/.netlify/functions/oauth-${provider}`;
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setTouched({email:true,password:true});
  if(!formValid){ setError(t('auth.invalidInput')); return; }
    setError('');
    setPendingVerificationEmail('');
    setLoading(true);
    try {
      await login(email, password);
      if(remember){ try { localStorage.setItem('cv_login_email', email); } catch {} } else { try { localStorage.removeItem('cv_login_email'); } catch {} }
      const pending = sessionStorage.getItem('pendingAfterLogin');
      if(pending){ sessionStorage.removeItem('pendingAfterLogin'); navigate(pending); } else { navigate('/profile'); }
    } catch (err: any) {
  const code = err?.code || 'login_failed';
  if (code === 'email_unverified') {
    setPendingVerificationEmail(email);
    setError(t('auth.emailNotVerified'));
  } else if (code === 'invalid_credentials') {
    setError(t('auth.invalidCredentials'));
  } else if (code === 'email_not_verified') {
    setPendingVerificationEmail(email);
    setError(t('auth.emailNotVerified'));
  } else {
    setError(t('auth.loginFailed'));
  }
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/30">
      <Navbar />
      <div className="flex-1 px-4 pt-28 pb-16">
        <div className="mx-auto grid max-w-5xl gap-8 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] xl:items-stretch">
          <div className="relative">
            <div className="absolute -inset-1 rounded-[2.5rem] bg-gradient-to-br from-primary/35 via-secondary/25 to-accent/25 blur-2xl opacity-40" />
            <div className="relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-border/45 bg-card/80 shadow-[0_20px_60px_-25px_hsl(var(--primary)/0.5)] backdrop-blur-xl">
              <div className="pointer-events-none absolute -bottom-32 right-4 h-64 w-64 rotate-12 rounded-full bg-primary/15 blur-3xl" />
              <div className="pointer-events-none absolute -top-24 -left-20 h-56 w-56 -rotate-12 rounded-full bg-secondary/20 blur-3xl" />
              <div className="relative z-[1] p-8 lg:p-10">
                <div className="mb-2 flex items-center gap-3">
                  <ShieldCheck className="h-6 w-6 text-primary" />
                  <h1 className="text-2xl font-bold">{t('auth.signIn')}</h1>
                </div>
                <p className="mb-6 text-sm text-muted-foreground">{t('auth.accessSubtitle')}</p>
                {error && (
                  <div className="mb-4 flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500 sm:text-sm">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="space-y-2">
                      <p>{error}</p>
                      {pendingVerificationEmail && (
                        <button
                          type="button"
                          onClick={() => navigate(`/verify-email?status=pending&email=${encodeURIComponent(pendingVerificationEmail)}`)}
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {t('auth.verify.title')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <form onSubmit={submit} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wide uppercase text-foreground/70">{t('auth.email')}</label>
                <div className={`relative group`}> 
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition" />
                  <input
                    type="email"
                    value={email}
                    onChange={e=>setEmail(e.target.value)}
                    onBlur={()=>setTouched(t=>({...t,email:true}))}
                    ref={firstFieldRef}
                    className={`w-full pl-10 pr-3 py-2.5 rounded-lg bg-background/50 border text-sm transition focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground/50 ${(!emailValid && touched.email)?'border-red-500/60':'border-border/40 focus:border-primary/60'}`}
                    placeholder={t('auth.enterEmailPlaceholder')}
                    autoComplete="email"
                    aria-invalid={(!emailValid && touched.email) || undefined}
                    aria-describedby={!emailValid && touched.email ? 'login-email-error':undefined}
                  />
                </div>
                {!emailValid && touched.email && <p id="login-email-error" className="text-[11px] text-red-500">{t('auth.enterValidEmail')}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wide uppercase text-foreground/70">{t('auth.password')}</label>
                <div className="relative group">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition" />
                  <input
                    type={showPassword? 'text':'password'}
                    value={password}
                    onChange={e=>setPassword(e.target.value)}
                    onBlur={()=>setTouched(t=>({...t,password:true}))}
                    onKeyUp={(e)=> setCapsLock(e.getModifierState && e.getModifierState('CapsLock'))}
                    className={`w-full pl-10 pr-10 py-2.5 rounded-lg bg-background/50 border text-sm transition focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground/50 ${(touched.password && !passwordValid)?'border-red-500/60':'border-border/40 focus:border-primary/60'}`}
                    placeholder={t('auth.passwordPlaceholder')}
                    autoComplete="current-password"
                    aria-invalid={(touched.password && !passwordValid) || undefined}
                    aria-describedby={touched.password && !passwordValid ? 'login-password-error':undefined}
                  />
                  <button type="button" onClick={()=>setShowPassword(s=>!s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition" aria-label={showPassword? t('generic.cancel'):t('generic.save')}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {touched.password && !passwordValid && <p id="login-password-error" className="text-[11px] text-red-500">{t('auth.minPassword')}</p>}
                {capsLock && <p className="text-[11px] text-amber-500">{t('auth.capsLockOn')}</p>}
              </div>
              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 select-none cursor-pointer">
                  <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} className="accent-primary" />
                  <span>{t('auth.remember')}</span>
                </label>
                <button type="button" className="text-primary/80 hover:text-primary transition" onClick={()=>alert('Feature coming soon!')}>{t('auth.forgot')}</button>
              </div>
              <Button disabled={loading || !formValid} className="w-full btn-primary relative disabled:opacity-60 group">
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {!loading && <LogIn className="w-4 h-4 mr-2 group-hover:translate-x-0.5 transition" />}
                {loading ? t('auth.signing') : t('auth.signIn')}
              </Button>
              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border/40" /></div>
                <div className="relative flex justify-center"><span className="bg-card/70 px-2 text-[10px] uppercase tracking-wide text-muted-foreground">{t('auth.or')}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button type="button" variant="outline" className="w-full" onClick={()=>startOAuth('google')}><Globe className="w-4 h-4" /> {t('auth.google')}</Button>
                <Button type="button" variant="outline" className="w-full" onClick={()=>startOAuth('github')}><Github className="w-4 h-4" /> {t('auth.github')}</Button>
              </div>
              {formValid && !error && (
                <p className="flex items-center gap-1 text-[11px] text-emerald-500"><Check className="w-3 h-3" /> {t('auth.ready')}</p>
              )}
                </form>
                <p className="mt-6 text-xs text-muted-foreground">{t('auth.noAccount')} <Link to="/register" className="font-medium text-primary hover:underline">{t('auth.registerCta')}</Link></p>
              </div>
              <div className="relative z-[1] space-y-4 border-t border-border/40 bg-background/40 p-6 text-xs text-muted-foreground/90">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-foreground/85">{t('auth.quickLinksTitle')}</p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground/90">{t('auth.quickLinksDesc')}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {loginQuickLinks.map((item) => {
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

export default LoginPage;
