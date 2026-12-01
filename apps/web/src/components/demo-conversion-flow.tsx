'use client';

import { useCallback, useState } from 'react';
import { Button, Input } from './ui/controls';

type Locale = 'en' | 'ar';

type Props = {
  locale: Locale;
  demoAcademyId: string;
  onConverted: (newAcademyId: string) => void;
};

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export default function DemoConversionFlow({ locale, demoAcademyId, onConverted }: Props) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const [step, setStep] = useState<'request' | 'confirm' | 'details' | 'converting' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [verifiedHash, setVerifiedHash] = useState('');
  const [academyName, setAcademyName] = useState('');
  const [language, setLanguage] = useState<Locale>(locale);
  const [sport, setSport] = useState('football');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const requestVerification = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/platform-commerce/demo-verification', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({
          academy: demoAcademyId,
          operation: crypto.randomUUID(),
          email: email.trim(),
          locale,
          purpose: 'demo_convert',
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.data) throw new Error(result.error ?? 'unavailable');
      setStep('confirm');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'unavailable');
    } finally { setBusy(false); }
  }, [demoAcademyId, email, locale]);

  const confirmCode = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const tokenHash = await sha256Hex(code);
      const response = await fetch('/api/platform-commerce', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({
          action: 'demo_confirm_verification',
          academy: demoAcademyId,
          operation: crypto.randomUUID(),
          tokenHash,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.data?.verified) throw new Error(result.error ?? 'invalid');
      setVerifiedHash(tokenHash);
      setStep('details');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'invalid');
    } finally { setBusy(false); }
  }, [code, demoAcademyId]);

  const convert = useCallback(async () => {
    setBusy(true); setError(''); setStep('converting');
    try {
      const response = await fetch('/api/platform-commerce', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({
          action: 'convert_demo',
          academy: demoAcademyId,
          operation: crypto.randomUUID(),
          tokenHash: verifiedHash,
          academyName: academyName.trim() || 'New Academy',
          language,
          sport,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.data?.newAcademyId) throw new Error(result.error ?? 'unavailable');
      setStep('done');
      onConverted(result.data.newAcademyId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'unavailable');
      setStep('details');
    } finally { setBusy(false); }
  }, [demoAcademyId, verifiedHash, academyName, language, sport, onConverted]);

  return (
    <div style={{ maxWidth: '32rem', margin: '0 auto', padding: '1.5rem' }}>
      <h2>{t('Convert demo to real academy', 'تحويل العرض التجريبي إلى أكاديمية حقيقية')}</h2>

      {step === 'request' && <>
        <p>{t('Verify your email to create a clean real academy from this demo.', 'تحقق من بريدك الإلكتروني لإنشاء أكاديمية حقيقية نظيفة من هذا العرض.')}</p>
        <label>{t('Email', 'البريد الإلكتروني')} <Input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <Button disabled={busy || !email.trim()} onClick={() => void requestVerification()}>
          {t('Send verification code', 'إرسال رمز التحقق')}
        </Button>
        {error && <p role="alert">{error}</p>}
      </>}

      {step === 'confirm' && <>
        <p>{t('Enter the single-use verification code sent to your email.', 'أدخل رمز التحقق أحادي الاستخدام المرسل إلى بريدك الإلكتروني.')}</p>
        <label>{t('Verification code', 'رمز التحقق')} <Input value={code} onChange={e => setCode(e.target.value)} /></label>
        <Button disabled={busy || !code.trim()} onClick={() => void confirmCode()}>
          {t('Confirm code', 'تأكيد الرمز')}
        </Button>
        {error && <p role="alert">{error}</p>}
      </>}

      {step === 'details' && <>
        <p>{t('Your email is verified. Set up your clean academy.', 'تم التحقق من بريدك الإلكتروني. أعد أكاديميتك الجديدة.')}</p>
        <label>{t('Academy name', 'اسم الأكاديمية')} <Input value={academyName} onChange={e => setAcademyName(e.target.value)} placeholder={t('My Academy', 'أكاديميتي')} /></label>
        <label>{t('Language', 'اللغة')} <select value={language} onChange={e => setLanguage(e.target.value as Locale)}>
          <option value="en">{t('English', 'الإنجليزية')}</option>
          <option value="ar">{t('Arabic', 'العربية')}</option>
        </select></label>
        <label>{t('Sport', 'الرياضة')} <select value={sport} onChange={e => setSport(e.target.value)}>
          <option value="football">{t('Football', 'كرة القدم')}</option>
          <option value="swimming">{t('Swimming', 'السباحة')}</option>
        </select></label>
        <p style={{ fontSize: '0.875rem', opacity: 0.8 }}>
          {t('No fictional demo data will be copied. You will start fresh with real data.', 'لن يتم نسخ أي بيانات تجريبية. ستبدأ من جديد ببيانات حقيقية.')}
        </p>
        <Button disabled={busy} onClick={() => void convert()}>
          {t('Create real academy', 'إنشاء أكاديمية حقيقية')}
        </Button>
        {error && <p role="alert">{error}</p>}
      </>}

      {step === 'converting' && <p role="status">{t('Creating your academy…', 'جارٍ إنشاء أكاديميتك…')}</p>}
      {step === 'done' && <p role="status">{t('Your academy has been created.', 'تم إنشاء أكاديميتك.')}</p>}
    </div>
  );
}
