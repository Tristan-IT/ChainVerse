import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/context/auth-context';
import { useI18n } from '@/context/i18n-context';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ShieldCheck } from 'lucide-react';

const DOCUMENT_OPTIONS = [
  { value: 'passport', i18nKey: 'kyc.docType.passport' },
  { value: 'national_id', i18nKey: 'kyc.docType.national_id' },
  { value: 'drivers_license', i18nKey: 'kyc.docType.drivers_license' },
];

const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'outline',
  submitted: 'secondary',
  verified: 'default',
  rejected: 'destructive',
};

const fetchTradingKyc = async () => {
  const res = await fetch('/api/trading-kyc', { credentials: 'include' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || 'kyc_fetch_failed');
  }
  return json;
};

const submitTradingKyc = async (payload: {
  legalName: string;
  country: string;
  documentType: string;
  documentId: string;
  dateOfBirth: string;
  note: string;
}) => {
  const res = await fetch('/api/trading-kyc', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'submit', profile: payload }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || 'kyc_submit_failed');
  }
  return json;
};

const TradingKycPage: React.FC = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const { toast } = useToast();
  const prefilledRef = useRef(false);

  const [form, setForm] = useState({
    legalName: '',
    country: '',
    documentType: DOCUMENT_OPTIONS[0]?.value ?? 'passport',
    documentId: '',
    dateOfBirth: '',
    note: '',
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login');
    }
  }, [loading, user, navigate]);

  const tradingQuery = useQuery({
    queryKey: ['trading-kyc'],
    queryFn: fetchTradingKyc,
    enabled: !!user,
  });

  const tradingData = tradingQuery.data?.data;
  const kycStatus = tradingData?.kycStatus ?? 'pending';
  const manualReviewRequired = Boolean(tradingData?.manualReviewRequired);
  const kycProfile = tradingData?.kycProfile;

  useEffect(() => {
    if (!prefilledRef.current && kycProfile) {
      setForm((prev) => ({
        legalName: kycProfile.legalName ?? prev.legalName,
        country: kycProfile.country ?? prev.country,
        documentType: kycProfile.documentType ?? prev.documentType,
        documentId: '',
        dateOfBirth: kycProfile.dateOfBirth ?? prev.dateOfBirth,
        note: '',
      }));
      prefilledRef.current = true;
    }
  }, [kycProfile]);

  const mutation = useMutation({
    mutationFn: submitTradingKyc,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trading-kyc'] });
      toast({
        title: t('kyc.toast.submittedTitle'),
        description: t('kyc.toast.submittedDesc'),
      });
    },
    onError: (error: any) => {
      const message = typeof error?.message === 'string' ? error.message : 'kyc_submit_failed';
      const i18nKey = `kyc.errors.${message}`;
      const translated = t(i18nKey as any);
      const description = translated === i18nKey ? t('kyc.toast.errorFallback') : translated;
      toast({
        variant: 'destructive',
        title: t('kyc.toast.errorTitle'),
        description,
      });
    },
  });

  const formDisabled = kycStatus === 'submitted' || kycStatus === 'verified';
  const submitLabel = kycStatus === 'rejected' ? t('kyc.submitAgain') : t('kyc.submit');

  const statusLabel = useMemo(() => t(`kyc.status.${kycStatus}` as any), [kycStatus, t]);
  const statusVariant = STATUS_BADGE_VARIANT[kycStatus] ?? 'outline';

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (formDisabled || mutation.isLoading) return;
    mutation.mutate({
      legalName: form.legalName,
      country: form.country.toUpperCase(),
      documentType: form.documentType,
      documentId: form.documentId,
      dateOfBirth: form.dateOfBirth,
      note: form.note,
    });
  };

  const handleChange = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  return (
  <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <Navbar />
      <main className="flex-1">
        <section className="mx-auto w-full max-w-4xl px-6 py-16">
          <div className="mb-10 space-y-4 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1 text-xs uppercase tracking-[0.3em] text-amber-200">
              <ShieldCheck className="h-3.5 w-3.5" /> {t('kyc.badge')}
            </div>
            <h1 className="text-4xl font-semibold sm:text-5xl">{t('kyc.title')}</h1>
            <p className="mx-auto max-w-2xl text-sm text-slate-300 sm:text-base">{t('kyc.subtitle')}</p>
            <div className="flex items-center justify-center gap-2">
              <Badge variant={statusVariant}>{statusLabel}</Badge>
              {manualReviewRequired ? (
                <Badge variant="destructive">{t('kyc.status.manualReview')}</Badge>
              ) : null}
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-8 shadow-2xl backdrop-blur">
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="legalName">{t('kyc.form.legalName')}</Label>
                  <Input
                    id="legalName"
                    value={form.legalName}
                    onChange={handleChange('legalName')}
                    placeholder={t('kyc.form.legalNamePlaceholder')}
                    disabled={formDisabled}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="country">{t('kyc.form.country')}</Label>
                    <Input
                      id="country"
                      value={form.country}
                      onChange={handleChange('country')}
                      placeholder={t('kyc.form.countryPlaceholder')}
                      disabled={formDisabled}
                      required
                      maxLength={2}
                    />
                    <p className="text-xs text-muted-foreground">{t('kyc.form.countryHint')}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>{t('kyc.form.documentType')}</Label>
                    <Select
                      value={form.documentType}
                      onValueChange={(docType) => setForm((prev) => ({ ...prev, documentType: docType }))}
                      disabled={formDisabled}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t('kyc.form.documentType')} />
                      </SelectTrigger>
                      <SelectContent>
                        {DOCUMENT_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {t(option.i18nKey as any)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="documentId">{t('kyc.form.documentId')}</Label>
                  <Input
                    id="documentId"
                    value={form.documentId}
                    onChange={handleChange('documentId')}
                    placeholder={t('kyc.form.documentIdPlaceholder')}
                    disabled={formDisabled}
                    required
                  />
                  <p className="text-xs text-muted-foreground">{t('kyc.form.documentIdHint')}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">{t('kyc.form.dob')}</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={handleChange('dateOfBirth')}
                    disabled={formDisabled}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="note">{t('kyc.form.note')}</Label>
                  <Textarea
                    id="note"
                    value={form.note}
                    onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                    placeholder={t('kyc.form.notePlaceholder')}
                    disabled={formDisabled}
                    rows={4}
                  />
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                  <Button type="button" variant="ghost" onClick={() => navigate('/trading')}>
                    {t('kyc.back')}
                  </Button>
                  <Button type="submit" className="min-w-[200px]" disabled={formDisabled || mutation.isLoading}>
                    {mutation.isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {submitLabel}
                  </Button>
                </div>
                {formDisabled ? (
                  <p className="text-xs text-muted-foreground">
                    {kycStatus === 'submitted'
                      ? t('kyc.form.lockedSubmitted')
                      : t('kyc.form.lockedVerified')}
                  </p>
                ) : null}
              </form>
            </div>

            <aside className="space-y-6">
              <div className="rounded-3xl border border-white/10 bg-slate-950/60 p-6 shadow-xl backdrop-blur">
                <h2 className="text-lg font-semibold text-white">{t('kyc.sidebar.statusTitle')}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{t('kyc.sidebar.statusDesc')}</p>
                <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center justify-between">
                    <span>{t('kyc.sidebar.status')}</span>
                    <Badge variant={statusVariant}>{statusLabel}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t('kyc.sidebar.review')}</span>
                    <span>{manualReviewRequired ? t('kyc.sidebar.reviewManual') : t('kyc.sidebar.reviewAuto')}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t('kyc.sidebar.updated')}</span>
                    <span>{tradingData?.lastUpdatedAt ? new Date(tradingData.lastUpdatedAt).toLocaleString() : '—'}</span>
                  </div>
                </div>
                {kycProfile ? (
                  <div className="mt-6 space-y-2 text-sm text-muted-foreground">
                    <h3 className="text-sm font-semibold text-white/90">{t('kyc.sidebar.submission')}</h3>
                    <p>{kycProfile.legalName || '—'}</p>
                    <p>{[kycProfile.country, kycProfile.documentType ? t(`kyc.docType.${kycProfile.documentType}` as any) : null].filter(Boolean).join(' · ') || '—'}</p>
                    <p>{kycProfile.documentLastFour ? t('kyc.sidebar.documentMasked', { lastFour: kycProfile.documentLastFour }) : '—'}</p>
                    <p>{kycProfile.submittedAt ? new Date(kycProfile.submittedAt).toLocaleString() : '—'}</p>
                  </div>
                ) : null}
              </div>

              <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-6 shadow-xl backdrop-blur">
                <h2 className="text-lg font-semibold text-white">{t('kyc.logs.title')}</h2>
                <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                  {tradingData?.complianceLog?.length ? (
                    tradingData.complianceLog.map((entry: any, index: number) => (
                      <li key={`${entry.event}-${index}`} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                        <div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-300">
                          <span>{t(`kyc.logs.event.${entry.event}` as any, { defaultValue: entry.event })}</span>
                          <span>{entry.at ? new Date(entry.at).toLocaleString() : '—'}</span>
                        </div>
                        {entry.note ? <p className="mt-2 text-xs text-slate-400">{entry.note}</p> : null}
                      </li>
                    ))
                  ) : (
                    <li className="rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center text-xs text-slate-400">
                      {tradingQuery.isLoading ? (
                        <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{t('kyc.logs.loading')}</span>
                      ) : (
                        t('kyc.logs.empty')
                      )}
                    </li>
                  )}
                </ul>
              </div>
            </aside>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default TradingKycPage;
