'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToast } from './ui/toast';

type GuardianProof = {
  id: string;
  player_id: string;
  player_name: string;
  method: string;
  amount_minor: number;
  reference: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string;
  created_at: string;
};

type GuardianSub = {
  id: string;
  player_id: string;
  player_name: string;
  plan_name: string;
  plan_kind: string;
  status: string;
  starts_on: string;
  frozen_from: string | null;
  frozen_to: string | null;
  sessions_total: number | null;
  sessions_used: number;
  amount_minor: number;
};

type GuardianPaymentSettings = {
  instapay_handle: string;
  vodafone_cash: string;
  bank_iban: string;
  payment_instructions: string;
};

const money = (m: number) => (m / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const escHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function printGuardianReceipt(ar: boolean, p: GuardianProof) {
  const win = window.open('', '_blank', 'width=640,height=720');
  if (!win) return;
  win.document.open();
  win.document.write(`<!doctype html>
<html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8" /><title>${ar ? 'إيصال سداد' : 'Payment Receipt'}</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:32px;color:#0f172a}.box{max-width:520px;margin:0 auto;border:1px solid #cbd5e1;border-radius:14px;padding:24px}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}td{padding:8px 0;border-bottom:1px solid #e2e8f0}td:last-child{text-align:end;font-weight:600}@media print{.no-print{display:none}}</style></head>
<body><div class="box">
<h2 style="margin:0 0 6px;">${ar ? 'إيصال سداد معتمد' : 'Approved Payment Receipt'}</h2>
<div style="color:#64748b;font-size:12px;">${escHtml(p.created_at.slice(0, 16).replace('T', ' '))}</div>
<table>
<tr><td>${ar ? 'اللاعب' : 'Player'}</td><td>${escHtml(p.player_name)}</td></tr>
<tr><td>${ar ? 'طريقة الدفع' : 'Method'}</td><td>${escHtml(p.method)}</td></tr>
<tr><td>${ar ? 'رقم المرجع' : 'Reference #'}</td><td>${escHtml(p.reference)}</td></tr>
<tr><td><strong>${ar ? 'المبلغ' : 'Amount'}</strong></td><td><strong>${escHtml(money(p.amount_minor))}</strong></td></tr>
</table>
<div class="no-print" style="margin-top:18px;text-align:end;"><button onclick="window.print()" style="padding:8px 14px;border-radius:8px;cursor:pointer;">${ar ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</button></div>
</div></body></html>`);
  win.document.close();
}

export default function GuardianPaymentProofPanel({
  locale,
  academy,
  playerId,
  linkId,
}: {
  locale: string;
  academy: string;
  playerId?: string;
  linkId?: string;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();

  const [proofs, setProofs] = useState<GuardianProof[]>([]);
  const [subs, setSubs] = useState<GuardianSub[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<GuardianPaymentSettings | null>(null);
  const [method, setMethod] = useState<'instapay' | 'vodafone_cash' | 'cash' | 'bank_transfer'>('instapay');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/billing-desk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ action: 'guardian_proofs', academy }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.data) {
        setProofs(Array.isArray(json.data.proofs) ? json.data.proofs : []);
        setSubs(Array.isArray(json.data.subscriptions) ? json.data.subscriptions : []);
        if (json.data.paymentSettings) setPaymentSettings(json.data.paymentSettings);
      }
    } catch {
      // Ignore transient error.
    }
  }, [academy]);

  useEffect(() => {
    let active = true;
    fetch('/api/billing-desk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'guardian_proofs', academy }),
    })
      .then(r => r.json().catch(() => null))
      .then(json => {
        if (!active || !json?.data) return;
        setProofs(Array.isArray(json.data.proofs) ? json.data.proofs : []);
        setSubs(Array.isArray(json.data.subscriptions) ? json.data.subscriptions : []);
        if (json.data.paymentSettings) setPaymentSettings(json.data.paymentSettings);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [academy]);

  const submit = async () => {
    const amt = Math.round(Number(amount) * 100);
    if (!playerId || !linkId || !reference.trim() || !Number.isFinite(amt) || amt < 1) return;
    setBusy(true);
    try {
      const res = await fetch('/api/billing-desk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          action: 'submit_proof',
          academy,
          op: crypto.randomUUID(),
          player: playerId,
          link: linkId,
          method,
          amount: amt,
          reference: reference.trim(),
          note: note.trim(),
          proof_url: '',
        }),
      });
      if (!res.ok) throw new Error('failed');
      setAmount('');
      setReference('');
      setNote('');
      await load();
      showToast(t('Payment proof sent to academy for approval.', 'تم إرسال إثبات الدفع إلى الأكاديمية للمراجعة.'), 'success');
    } catch {
      showToast(t('Could not submit payment proof.', 'تعذر إرسال إثبات الدفع.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section style={{ marginTop: 16, padding: 14, borderRadius: 10, border: '1px solid var(--border, rgba(148,163,184,0.28))' }} dir={ar ? 'rtl' : 'ltr'}>
      <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 8px' }}>
        {t('Submit InstaPay / Cash Payment Proof', 'إرسال إثبات دفع (إنستاباي / كاش)')}
      </h3>

      {paymentSettings &&
        (paymentSettings.instapay_handle ||
          paymentSettings.vodafone_cash ||
          paymentSettings.bank_iban ||
          paymentSettings.payment_instructions) && (
          <div style={{ marginBottom: 12, padding: '10px 12px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', fontSize: 12.5, display: 'grid', gap: 4 }}>
            <strong>{t('Where to Pay', 'بيانات التحويل للأكاديمية')}</strong>
            {paymentSettings.instapay_handle && <div>InstaPay: <strong>{paymentSettings.instapay_handle}</strong></div>}
            {paymentSettings.vodafone_cash && <div>Vodafone Cash: <strong>{paymentSettings.vodafone_cash}</strong></div>}
            {paymentSettings.bank_iban && <div>{t('Bank IBAN', 'الحساب البنكي')}: <strong>{paymentSettings.bank_iban}</strong></div>}
            {paymentSettings.payment_instructions && <div style={{ opacity: 0.85 }}>{paymentSettings.payment_instructions}</div>}
          </div>
        )}

      {subs.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          {subs.map(s => (
            <div key={s.id} style={{ fontSize: 12, padding: '6px 10px', borderRadius: 8, background: 'rgba(148,163,184,0.1)' }}>
              <strong>{s.player_name}</strong> · {s.plan_name} ({money(s.amount_minor)}) · {s.status}
              {s.sessions_total ? ` · ${s.sessions_used}/${s.sessions_total}` : ''}
            </div>
          ))}
        </div>
      )}

      {playerId && linkId && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end', marginBottom: 12 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>{t('Method', 'الطريقة')}</span>
            <select value={method} onChange={e => setMethod(e.target.value as 'instapay' | 'vodafone_cash' | 'cash' | 'bank_transfer')} style={{ padding: 6, borderRadius: 6 }}>
              <option value="instapay">InstaPay</option>
              <option value="vodafone_cash">Vodafone Cash</option>
              <option value="cash">{t('Cash', 'كاش')}</option>
              <option value="bank_transfer">{t('Bank transfer', 'تحويل بنكي')}</option>
            </select>
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>{t('Amount', 'المبلغ')}</span>
            <input type="number" step="0.01" placeholder="600.00" value={amount} onChange={e => setAmount(e.target.value)} style={{ padding: 6, borderRadius: 6, width: 110 }} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>{t('Reference #', 'رقم المرجع')}</span>
            <input placeholder="IPN-123456" value={reference} onChange={e => setReference(e.target.value)} style={{ padding: 6, borderRadius: 6, width: 150 }} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>{t('Note (optional)', 'ملاحظة (اختياري)')}</span>
            <input value={note} onChange={e => setNote(e.target.value)} style={{ padding: 6, borderRadius: 6, width: 160 }} />
          </label>
          <button type="button" disabled={busy || !amount || !reference.trim()} onClick={() => void submit()} style={{ padding: '7px 14px', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>
            {busy ? t('Sending…', 'جارٍ الإرسال…') : t('Submit proof', 'إرسال الإثبات')}
          </button>
        </div>
      )}

      {proofs.length > 0 && (
        <div style={{ display: 'grid', gap: 6 }}>
          {proofs.map(p => (
            <div key={p.id} style={{ fontSize: 12, padding: '6px 8px', borderRadius: 6, border: '1px solid rgba(148,163,184,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <span><strong>{p.player_name}</strong> · {money(p.amount_minor)} · {p.method} · <code>{p.reference}</code></span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <strong>{p.status}</strong>
                {p.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => printGuardianReceipt(ar, p)}
                    style={{ padding: '2px 8px', borderRadius: 5, fontSize: 11, cursor: 'pointer' }}
                  >
                    {t('Receipt', 'إيصال')}
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
