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

const money = (m: number) => (m / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
            <div key={p.id} style={{ fontSize: 12, padding: '6px 8px', borderRadius: 6, border: '1px solid rgba(148,163,184,0.2)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <span><strong>{p.player_name}</strong> · {money(p.amount_minor)} · {p.method} · <code>{p.reference}</code></span>
              <strong>{p.status}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
