import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/auth-context';
import { useI18n } from '@/context/i18n-context';
import { MailCheck, RefreshCcw, Clock, XCircle, ShieldCheck } from 'lucide-react';

const VerifyEmailPage: React.FC = () => {
  const { user, resendVerification, refresh } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [resendState, setResendState] = useState<'idle'|'sending'|'sent'>('idle');
  const [error, setError] = useState('');
  const [debugLink, setDebugLink] = useState<string | null>(null);
  const statusParam = (searchParams.get('status') || '').toLowerCase();
  const emailParam = searchParams.get('email') || '';
  const email = emailParam || user?.email || '';

  const status = useMemo<'pending'|'success'|'expired'|'invalid'>(() => {
    if (statusParam === 'success') return 'success';
    if (statusParam === 'expired') return 'expired';
    if (statusParam === 'invalid') return 'invalid';
    return 'pending';
  }, [statusParam]);

  useEffect(() => {
    if (statusParam === 'success') {
      refresh().catch(() => {});
    }
  }, [statusParam, refresh]);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('cv_debugVerifyLink');
      if (stored) {
        setDebugLink(stored);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (status === 'success') {
      try { sessionStorage.removeItem('cv_debugVerifyLink'); } catch {}
      setDebugLink(null);
    }
  }, [status]);

  const statusCopy = useMemo(() => {
    switch (status) {
      case 'success':
        return {
          title: t('auth.verify.success'),
          desc: t('auth.verify.successDesc'),
          icon: <MailCheck className="w-6 h-6 text-emerald-500" />,
        };
      case 'expired':
        return {
          title: t('auth.verify.expired'),
          desc: t('auth.verify.expiredDesc'),
          icon: <Clock className="w-6 h-6 text-amber-500" />,
        };
      case 'invalid':
        return {
          title: t('auth.verify.invalid'),
          desc: t('auth.verify.invalidDesc'),
          icon: <XCircle className="w-6 h-6 text-red-500" />,
        };
      default:
        return {
          title: t('auth.verify.pending', { email: email || t('auth.email') }),
          desc: t('auth.verify.pendingDesc'),
          icon: <ShieldCheck className="w-6 h-6 text-blue-500" />,
        };
    }
  }, [status, t, email]);

  const handleResend = async () => {
    setError('');
    setResendState('sending');
    try {
      const result = await resendVerification();
      setResendState('sent');
      if (result?.debugVerificationLink) {
        setDebugLink(result.debugVerificationLink);
        console.info('[auth] Open verification link in dev:', result.debugVerificationLink);
      }
    } catch (err: any) {
      const code = err?.code || (typeof err?.message === 'string' ? err.message.split(':')[0] : 'resend_failed');
      const detail = err?.detail || (typeof err?.message === 'string' && err.message.includes(':') ? err.message.split(':').slice(1).join(':') : null);
      if (code === 'already_verified') {
        setResendState('sent');
        refresh().catch(() => {});
        setError('');
      } else if (code === 'email_send_failed') {
        setResendState('idle');
        setError(detail ? `${t('auth.emailSendFailed')} (${detail})` : t('auth.emailSendFailed'));
      } else {
        setResendState('idle');
        setError(detail ? `${t('auth.resendFailed')} (${detail})` : t('auth.resendFailed'));
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/40">
      <Navbar />
      <div className="flex-1 pt-24 md:pt-28 pb-16 px-4">
        <div className="max-w-xl mx-auto relative">
          <div className="absolute -inset-0.5 rounded-[2rem] bg-gradient-to-br from-primary/40 via-secondary/30 to-accent/30 blur-xl opacity-40" />
          <div className="relative bg-card/70 backdrop-blur-xl p-8 md:p-10 rounded-[2rem] border border-border/50 shadow-[0_10px_40px_-10px_hsl(var(--primary)/0.4)]">
            <div className="flex items-center gap-3 mb-2">
              {statusCopy.icon}
              <div>
                <h1 className="text-2xl font-bold">{t('auth.verify.title')}</h1>
                <p className="text-sm text-muted-foreground">{t('auth.verify.subtitle')}</p>
              </div>
            </div>
            <div className="bg-background/60 border border-border/50 rounded-xl p-4 mt-6 space-y-2">
              <h2 className="text-lg font-semibold text-foreground">{statusCopy.title}</h2>
              <p className="text-sm text-muted-foreground whitespace-pre-line">{statusCopy.desc}</p>
            </div>
            {status !== 'success' && (
              <div className="mt-6">
                <Button
                  onClick={handleResend}
                  disabled={resendState === 'sending' || resendState === 'sent'}
                  className="w-full flex items-center justify-center gap-2"
                  variant="outline"
                >
                  <RefreshCcw className={`w-4 h-4 ${resendState === 'sending' ? 'animate-spin' : ''}`} />
                  {t('auth.resendVerification')}
                </Button>
                {email && <p className="text-xs text-muted-foreground mt-2">{t('auth.verify.sentTo', { email })}</p>}
                {resendState === 'sent' && <p className="text-xs text-emerald-500 mt-2">{t('auth.emailVerificationResent')}</p>}
                {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
              </div>
            )}
            {debugLink && status !== 'success' && (
              <div className="mt-4 text-xs bg-muted/40 border border-border/40 rounded-lg p-3 space-y-2">
                <p className="font-semibold">{t('auth.verify.debugTitle')}</p>
                <p className="text-muted-foreground">{t('auth.verify.debugDesc')}</p>
                <a href={debugLink} target="_blank" rel="noreferrer" className="text-primary underline break-all">
                  {debugLink}
                </a>
              </div>
            )}
            {status === 'success' && (
              <div className="mt-6 flex flex-col gap-3">
                <Button onClick={()=>navigate('/profile')} className="w-full">
                  {t('auth.verify.goToProfile')}
                </Button>
                <Button onClick={()=>navigate('/')} variant="secondary" className="w-full">
                  {t('auth.verify.backHome')}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default VerifyEmailPage;
