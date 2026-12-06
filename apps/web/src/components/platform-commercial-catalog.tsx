'use client';

import { useState } from 'react';
import { Button, Input, Select } from './ui/controls';

type Kind = 'plan' | 'addon';
type Unit = 'programs' | 'storage_gb' | 'flat';
type Status = 'draft' | 'published' | 'retired';
type CatalogItem = {
  id: string; revision: number; kind: Kind; family: string; name: string; price: number;
  programLimit: number; storageBytes: number; unit: Unit; eligibleFrom: number; effectiveOn: string;
  status: Status; version: number | null; playerLimit?: number | null; branchLimit?: number | null; staffLimit?: number | null;
  paymobPlanId?: number | null; whopPlanId?: string | null;
};
export type CatalogSnapshot = { items: CatalogItem[]; total: number };
type Translation = (en: string, ar: string) => string;
type Draft = {
  id?: string; revision?: number; kind: Kind; family: string; name: string; price: string;
  programLimit: string; storageGb: string; unit: Unit; eligibleFrom: string; effectiveOn: string;
  playerLimit: string; branchLimit: string; staffLimit: string;
};

function draftFor(kind: Kind, item?: CatalogItem): Draft {
  return {
    ...(item?.status === 'draft' ? { id: item.id, revision: item.revision } : {}),
    kind, family: item?.family ?? '', name: item?.name ?? '', price: item ? (item.price / 100).toFixed(2) : '',
    programLimit: kind === 'plan' ? String(item?.programLimit ?? '') : '1',
    storageGb: kind === 'plan' ? String(item ? item.storageBytes / 1000000000 : '') : '1',
    playerLimit: kind === 'plan' && item?.playerLimit ? String(item.playerLimit) : '',
    branchLimit: kind === 'plan' && item?.branchLimit ? String(item.branchLimit) : '',
    staffLimit: kind === 'plan' && item?.staffLimit ? String(item.staffLimit) : '',
    unit: item?.unit ?? 'flat', eligibleFrom: String(item?.eligibleFrom ?? 1),
    effectiveOn: item?.status === 'draft' ? item.effectiveOn : '',
  };
}

export default function PlatformCommercialCatalog({ data, allowed, t, run }: {
  data: CatalogSnapshot; allowed: boolean; t: Translation;
  run: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmation, setConfirmation] = useState<CatalogItem | null>(null);
  const fields = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 13rem), 1fr))', gap: '0.75rem' };
  const labels = {
    plan: t('Plan', 'خطة'), addon: t('Add-on', 'إضافة'),
    draft: t('Draft', 'مسودة'), published: t('Published', 'منشور'), retired: t('Retired', 'متوقف'),
    programs: t('Per program', 'لكل برنامج'), storage_gb: t('Per GB', 'لكل غيغابايت'), flat: t('Flat rate', 'سعر ثابت'),
  };
  function update<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    setDraft(current => current && { ...current, [key]: value });
  }
  return <section id="commercial-catalog" aria-labelledby="commercial-catalog-heading" className="apex-planning-card">
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
      <div className="apex-studio-title">
        <span className="apex-role-badge">{t('Commercial catalog', 'الكتالوج التجاري')}</span>
        <h2 id="commercial-catalog-heading" style={{ margin: 0 }}>{t('Product catalog', 'كتالوج المنتجات')}</h2>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Button disabled={!allowed} onClick={() => { setConfirmation(null); setDraft(draftFor('plan')); }}>{t('New plan draft', 'مسودة خطة جديدة')}</Button>
        <Button disabled={!allowed} onClick={() => { setConfirmation(null); setDraft(draftFor('addon')); }}>{t('New add-on draft', 'مسودة إضافة جديدة')}</Button>
      </div>
    </div>
    {draft && <form className="apex-focus-card" aria-label={t('Catalog draft', 'مسودة الكتالوج')} onSubmit={async event => {
      event.preventDefault();
      if (!allowed) return;
      const { storageGb, price, playerLimit, branchLimit, staffLimit, ...values } = draft;
      if (await run('catalog_save', {
        ...values, price: Math.round(Number(price) * 100),
        programLimit: Number(draft.programLimit), storageBytes: Math.round(Number(storageGb) * 1000000000),
        eligibleFrom: Number(draft.eligibleFrom),
        ...(playerLimit ? { playerLimit: Number(playerLimit) } : {}),
        ...(branchLimit ? { branchLimit: Number(branchLimit) } : {}),
        ...(staffLimit ? { staffLimit: Number(staffLimit) } : {}),
      })) setDraft(null);
    }} style={{ width: '100%', marginBlock: '0.5rem' }}>
      <h3 style={{ margin: 0 }}>{draft.kind === 'plan' ? t('Plan draft', 'مسودة الخطة') : t('Add-on draft', 'مسودة الإضافة')}</h3>
      <div className="apex-commercial-grid" style={{ ...fields, width: '100%' }}>
        <label>{t('Catalog key', 'مفتاح الكتالوج')} <Input value={draft.family} required readOnly={Boolean(draft.id)}
          pattern="[a-z][a-z0-9_]{0,39}" maxLength={40} onChange={event => update('family', event.target.value)} /></label>
        <label>{t('Name', 'الاسم')} <Input value={draft.name} required maxLength={120} onChange={event => update('name', event.target.value)} /></label>
        <label>{t('Monthly price', 'السعر الشهري')} <Input type="number" min="0.01" max="10000000" step="0.01"
          required value={draft.price} onChange={event => update('price', event.target.value)} /></label>
        <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" min="2020-01-01" max="9998-12-31"
          required value={draft.effectiveOn} onChange={event => update('effectiveOn', event.target.value)} /></label>
        {draft.kind === 'plan' ? <>
          <label>{t('Program limit', 'حد البرامج')} <Input type="number" min="1" max="1000000"
            required value={draft.programLimit} onChange={event => update('programLimit', event.target.value)} /></label>
          <label>{t('Storage limit (GB)', 'حد التخزين (غيغابايت)')} <Input type="number" min="0.000001" max="1000" step="any"
            required value={draft.storageGb} onChange={event => update('storageGb', event.target.value)} /></label>
          <label>{t('Player limit', 'حد اللاعبين')} <Input type="number" min="1" max="1000000"
            value={draft.playerLimit} placeholder={t('No player cap yet', 'بلا حد لاعبين بعد')}
            onChange={event => update('playerLimit', event.target.value)} /></label>
          <label>{t('Branch limit', 'حد الفروع')} <Input type="number" min="1" max="1000000"
            value={draft.branchLimit} placeholder={t('No branch cap yet', 'بلا حد فروع بعد')}
            onChange={event => update('branchLimit', event.target.value)} /></label>
          <label>{t('Staff limit', 'حد الموظفين')} <Input type="number" min="1" max="1000000"
            value={draft.staffLimit} placeholder={t('No staff cap yet', 'بلا حد موظفين بعد')}
            onChange={event => update('staffLimit', event.target.value)} /></label>
          <p style={{ margin: 0, gridColumn: '1 / -1', color: 'var(--muted)' }}>{t('Leave a limit empty to keep the current behavior with no cap.', 'اترك الحد فارغاً لتبقى السلوكية الحالية بلا حد.')}</p>
        </> : <>
          <label>{t('Pricing unit', 'وحدة التسعير')} <Select value={draft.unit} onChange={event => update('unit', event.target.value as Unit)}>
            <option value="programs">{labels.programs}</option>
            <option value="storage_gb">{labels.storage_gb}</option>
            <option value="flat">{labels.flat}</option>
          </Select></label>
          <label>{t('Minimum eligible plan version', 'أدنى إصدار خطة مؤهل')} <Input type="number" min="1" max="1000000"
            required value={draft.eligibleFrom} onChange={event => update('eligibleFrom', event.target.value)} /></label>
        </>}
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <Button type="submit" disabled={!allowed}>{t('Save draft', 'حفظ المسودة')}</Button>
        <Button onClick={() => setDraft(null)}>{t('Close editor', 'إغلاق المحرر')}</Button>
      </div>
    </form>}
    {data.items.length === 0 && <p>{t('No catalog versions yet.', 'لا توجد إصدارات في الكتالوج بعد.')}</p>}
    {data.total > data.items.length && <p>{t(`Showing ${data.items.length} of ${data.total} catalog versions.`,
      `عرض ${data.items.length} من ${data.total} إصداراً في الكتالوج.`)}</p>}
    <ul className="apex-commercial-grid" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.75rem' }}>
      {data.items.map(item => <li key={item.id} className="apex-plan-card" style={{ padding: '1rem', borderRadius: '14px', border: '1px solid var(--line)', background: 'var(--paper)', display: 'grid', gap: '0.5rem', overflowWrap: 'anywhere' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span><strong><bdi>{item.name}</bdi></strong> · {labels[item.kind]} · {labels[item.status]}
          {item.version !== null && <> · {t('Version', 'الإصدار')} <bdi>{item.version}</bdi></>}</span>
        </div>
        <p style={{ margin: 0 }}><bdi>{(item.price / 100).toFixed(2)}</bdi> · <bdi>{item.effectiveOn}</bdi>
          {item.kind === 'plan' ? <> · <bdi>{item.programLimit}</bdi> {t('programs', 'برامج')} · <bdi>{item.storageBytes / 1000000000}</bdi> {t('GB', 'غيغابايت')}
            {item.playerLimit != null && <> · <bdi>{item.playerLimit}</bdi> {t('players', 'لاعبين')}</>}
            {item.branchLimit != null && <> · <bdi>{item.branchLimit}</bdi> {t('branches', 'فروع')}</>}
            {item.staffLimit != null && <> · <bdi>{item.staffLimit}</bdi> {t('staff', 'موظفين')}</>}
            {item.playerLimit == null && item.branchLimit == null && item.staffLimit == null &&
              <> · {t('No player, branch or staff cap', 'بلا حد لاعبين أو فروع أو موظفين')}</>}
          </>
            : <> · {labels[item.unit]} · {t('Minimum version', 'أدنى إصدار')} <bdi>{item.eligibleFrom}</bdi></>}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <Button disabled={!allowed} onClick={() => { setConfirmation(null); setDraft(draftFor(item.kind, item)); }}>
            {item.status === 'draft' ? t('Edit draft', 'تعديل المسودة') : t('Draft a new version', 'إعداد إصدار جديد')}
          </Button>
          {item.status !== 'retired' && <Button disabled={!allowed} onClick={() => { setDraft(null); setConfirmation(item); }}>
            {item.status === 'draft' ? t('Publish version', 'نشر الإصدار') : t('Retire version', 'إيقاف الإصدار')}
          </Button>}
        </div>
        {item.kind === 'plan' && item.status === 'published' && (
          <CatalogProviderIdsForm item={item} allowed={allowed} t={t} run={run} />
        )}
        {confirmation?.id === item.id && <div role="group" className="apex-recovery-panel" aria-label={t('Confirm version change', 'تأكيد تغيير الإصدار')}>
          <p style={{ margin: 0 }}>{item.status === 'draft'
            ? t('The version becomes available from its effective date.', 'يتاح الإصدار بدءاً من تاريخ سريانه.')
            : t('New purchases stop. Existing agreements retain this version.', 'تتوقف عمليات الشراء الجديدة. تحتفظ الاتفاقيات الحالية بهذا الإصدار.')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <Button disabled={!allowed} onClick={async () => {
              const action = item.status === 'draft' ? 'catalog_publish' : 'catalog_retire';
              if (await run(action, { id: item.id, revision: confirmation.revision })) setConfirmation(null);
            }}>{t('Confirm', 'تأكيد')}</Button>
            <Button onClick={() => setConfirmation(null)}>{t('Cancel', 'إلغاء')}</Button>
          </div>
        </div>}
      </li>)}
    </ul>
  </section>;
}

function CatalogProviderIdsForm({ item, allowed, t, run }: {
  item: CatalogItem;
  allowed: boolean;
  t: Translation;
  run: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
}) {
  const [paymobPlanId, setPaymobPlanId] = useState(item.paymobPlanId ? String(item.paymobPlanId) : '');
  const [whopPlanId, setWhopPlanId] = useState(item.whopPlanId ?? '');
  const [saving, setSaving] = useState(false);

  const trimmedPaymob = paymobPlanId.trim();
  const parsedPaymob = trimmedPaymob === '' ? null : Number(trimmedPaymob);
  const paymobValid = parsedPaymob === null || (Number.isSafeInteger(parsedPaymob) && parsedPaymob >= 1 && parsedPaymob <= 2_147_483_647);
  const trimmedWhop = whopPlanId.trim();
  const normalizedWhop = trimmedWhop === '' ? null : trimmedWhop;
  const whopValid = normalizedWhop === null || (normalizedWhop.length >= 3 && normalizedWhop.length <= 120);

  return <details style={{ marginBlockStart: '0.5rem' }}>
    <summary>{t('Link Paymob / Whop plan IDs', 'ربط معرفات Paymob / Whop')}</summary>
    <form onSubmit={async event => {
      event.preventDefault();
      if (!allowed || saving || !paymobValid || !whopValid) return;
      setSaving(true);
      try {
        await run('catalog_set_provider_ids', {
          catalogId: item.id,
          paymobPlanId: parsedPaymob,
          whopPlanId: normalizedWhop,
        });
      } finally { setSaving(false); }
    }} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'end', marginBlockStart: '0.5rem' }}>
      <label>{t('Paymob plan ID', 'معرّف خطة Paymob')} <Input type="number" name="paymobPlanId" min="1" max="2147483647" step="1"
        inputMode="numeric" value={paymobPlanId} disabled={!allowed || saving} placeholder="12345"
        onChange={event => setPaymobPlanId(event.target.value)} /></label>
      <label>{t('Whop plan ID', 'معرّف خطة Whop')} <Input type="text" name="whopPlanId" minLength={3} maxLength={120}
        value={whopPlanId} disabled={!allowed || saving} placeholder="plan_..."
        onChange={event => setWhopPlanId(event.target.value)} /></label>
      <Button type="submit" disabled={!allowed || saving || !paymobValid || !whopValid}>
        {saving ? t('Saving…', 'جارٍ الحفظ…') : t('Save provider IDs', 'حفظ معرفات المزودين')}
      </Button>
    </form>
  </details>;
}
