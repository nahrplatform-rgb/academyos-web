'use client';

import { useState, type FormEvent } from 'react';
import type { CatalogSnapshot } from '../platform-commercial-catalog';
import PlatformDrawer from './PlatformDrawer';
import { formatMoney } from './types';

type Kind = 'plan' | 'addon';
type Unit = 'programs' | 'storage_gb' | 'flat';
type CatalogItem = CatalogSnapshot['items'][number];

type Draft = {
  id?: string;
  revision?: number;
  kind: Kind;
  family: string;
  name: string;
  price: string;
  programLimit: string;
  storageGb: string;
  unit: Unit;
  eligibleFrom: string;
  effectiveOn: string;
  playerLimit: string;
  branchLimit: string;
  staffLimit: string;
};

function makeDraft(kind: Kind, item?: CatalogItem): Draft {
  return {
    ...(item?.status === 'draft' ? { id: item.id, revision: item.revision } : {}),
    kind,
    family: item?.family ?? '',
    name: item?.name ?? '',
    price: item ? (item.price / 100).toFixed(2) : '',
    programLimit: kind === 'plan' ? String(item?.programLimit ?? '') : '1',
    storageGb: kind === 'plan' ? String(item ? item.storageBytes / 1000000000 : '') : '1',
    playerLimit: kind === 'plan' && item?.playerLimit ? String(item.playerLimit) : '',
    branchLimit: kind === 'plan' && item?.branchLimit ? String(item.branchLimit) : '',
    staffLimit: kind === 'plan' && item?.staffLimit ? String(item.staffLimit) : '',
    unit: item?.unit ?? 'flat',
    eligibleFrom: String(item?.eligibleFrom ?? 1),
    effectiveOn: item?.status === 'draft' ? item.effectiveOn : '',
  };
}

type CatalogViewProps = {
  ar: boolean;
  t: (en: string, ar: string) => string;
  data: CatalogSnapshot;
  allowed: boolean;
  initialKind?: Kind;
  onRun: (action: string, body: Record<string, unknown>) => Promise<boolean>;
};

export default function CatalogView({ ar, t, data, allowed, initialKind = 'plan', onRun }: CatalogViewProps) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmItem, setConfirmItem] = useState<CatalogItem | null>(null);
  const [providerItem, setProviderItem] = useState<CatalogItem | null>(null);
  const [paymobId, setPaymobId] = useState('');
  const [whopId, setWhopId] = useState('');
  const unit = t('fictional units', 'وحدة افتراضية');

  const items = data.items.filter(i => i.kind === kind);
  const publishedCount = items.filter(i => i.status === 'published').length;
  const draftCount = items.filter(i => i.status === 'draft').length;
  const retiredCount = items.filter(i => i.status === 'retired').length;

  const previousPublished = confirmItem
    ? items.find(i => i.family === confirmItem.family && i.status === 'published' && i.id !== confirmItem.id) ?? null
    : null;

  const termsText = (item: CatalogItem) =>
    item.kind === 'plan'
      ? `${item.programLimit} ${t('programs', 'برنامج')} · ${(item.storageBytes / 1000000000).toFixed(1)} GB${item.playerLimit ? ` · ${item.playerLimit} ${t('players', 'لاعب')}` : ''}${item.branchLimit ? ` · ${item.branchLimit} ${t('branches', 'فرع')}` : ''}`
      : `${item.unit} · ${t('Min plan v', 'أدنى خطة v')}${item.eligibleFrom}`;

  const saveDraft = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft || !allowed) return;
    const { storageGb, price, playerLimit, branchLimit, staffLimit, ...rest } = draft;
    const ok = await onRun('catalog_save', {
      ...rest,
      price: Math.round(Number(price) * 100),
      programLimit: Number(draft.programLimit),
      storageBytes: Math.round(Number(storageGb) * 1000000000),
      eligibleFrom: Number(draft.eligibleFrom),
      ...(playerLimit ? { playerLimit: Number(playerLimit) } : {}),
      ...(branchLimit ? { branchLimit: Number(branchLimit) } : {}),
      ...(staffLimit ? { staffLimit: Number(staffLimit) } : {}),
    });
    if (ok) setDraft(null);
  };

  const confirmLifecycle = async () => {
    if (!confirmItem || !allowed) return;
    const action = confirmItem.status === 'draft' ? 'catalog_publish' : 'catalog_retire';
    const ok = await onRun(action, { id: confirmItem.id, revision: confirmItem.revision });
    if (ok) setConfirmItem(null);
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="po-header">
        <div className="po-header-copy">
          <h1 className="po-title">{t('Product catalog', 'كتالوج المنتجات')}</h1>
          <p className="po-subtitle">
            {t('Publish new plan and add-on terms without rewriting accepted academy agreements.', 'انشر شروط الخطط والإضافات الجديدة دون تعديل الاتفاقيات المعتمدة.')}
          </p>
        </div>
        <div className="po-header-actions">
          <div className="po-tabs" role="tablist" aria-label={t('Catalog type', 'نوع الكتالوج')}>
            <button type="button" role="tab" className="po-tab" aria-selected={kind === 'plan'} onClick={() => setKind('plan')}>
              {t('Plans', 'الخطط')}
            </button>
            <button type="button" role="tab" className="po-tab" aria-selected={kind === 'addon'} onClick={() => setKind('addon')}>
              {t('Add-ons', 'الإضافات')}
            </button>
          </div>
          <button
            type="button"
            className="po-btn po-btn--primary"
            disabled={!allowed}
            onClick={() => setDraft(makeDraft(kind))}
          >
            {kind === 'plan' ? t('+ New plan draft', '+ مسودة خطة جديدة') : t('+ New add-on draft', '+ مسودة إضافة جديدة')}
          </button>
        </div>
      </header>

      <section className="po-panel">
        <div className="po-panel-head">
          <h2>{kind === 'plan' ? t('Plan versions', 'إصدارات الخطط') : t('Add-on versions', 'إصدارات الإضافات')}</h2>
          <div className="po-filter-pills">
        <span className="po-status-pill po-status-pill--ok">{publishedCount} {t('Published', 'منشور')}</span>
        <span className="po-status-pill po-status-pill--warn">{draftCount} {t('Draft', 'مسودة')}</span>
        <span className="po-status-pill po-status-pill--neutral">{retiredCount} {t('Retired', 'متوقف')}</span>
          </div>
        </div>
        {items.length === 0 ? (
          <div className="po-empty">{t('No catalog offers in this category yet.', 'لا توجد عروض في هذه الفئة بعد.')}</div>
        ) : (
          <div className="po-table-scroll" tabIndex={0} role="region" aria-label={kind === 'plan' ? t('Plan versions', 'إصدارات الخطط') : t('Add-on versions', 'إصدارات الإضافات')}>
            <table className="po-table">
              <thead>
                <tr>
                  <th>{t('Offer', 'العرض')}</th>
                  <th>{t('Version', 'الإصدار')}</th>
                  <th>{t('Monthly price', 'السعر الشهري')}</th>
                  <th>{t('Terms & limits', 'الشروط والحدود')}</th>
                  <th>{t('Effective', 'السريان')}</th>
                  <th>{t('Status', 'الحالة')}</th>
                  <th>{t('Actions', 'إجراءات')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div className="po-row-title"><bdi>{item.name}</bdi></div>
                      <div className="po-row-sub"><bdi>{item.family}</bdi></div>
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{item.version !== null ? `v${item.version}` : t('Draft', 'مسودة')}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}><bdi>{formatMoney(item.price)}</bdi> {unit}</td>
                    <td>{termsText(item)}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}><bdi>{item.effectiveOn}</bdi></td>
                    <td>
                      <span className={`po-status-pill po-status-pill--${item.status === 'published' ? 'ok' : item.status === 'draft' ? 'warn' : 'neutral'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => setDraft(makeDraft(item.kind, item))}>
                          {item.status === 'draft' ? t('Edit draft', 'تعديل') : t('New version', 'إصدار جديد')}
                        </button>
                        {item.status !== 'retired' && (
                          <button
                            type="button"
                            className={item.status === 'draft' ? 'po-btn po-btn--primary po-btn--sm' : 'po-btn po-btn--sm'}
                            disabled={!allowed}
                            onClick={() => setConfirmItem(item)}
                          >
                            {item.status === 'draft' ? t('Publish', 'نشر') : t('Retire', 'إيقاف')}
                          </button>
                        )}
                        {item.kind === 'plan' && item.status === 'published' && (
                          <button
                            type="button"
                            className="po-btn po-btn--ghost po-btn--sm"
                            disabled={!allowed}
                            onClick={() => {
                              setProviderItem(item);
                              setPaymobId(item.paymobPlanId ? String(item.paymobPlanId) : '');
                              setWhopId(item.whopPlanId ?? '');
                            }}
                          >
                            {t('Provider IDs', 'معرّفات المزوّد')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* RIGHT DRAWER: DRAFT EDITOR */}
      <PlatformDrawer
        open={Boolean(draft)}
        onClose={() => setDraft(null)}
        eyebrow={t('Commercial catalog', 'الكتالوج التجاري')}
        title={draft?.kind === 'addon' ? t('Add-on draft', 'مسودة الإضافة') : t('Plan draft', 'مسودة الخطة')}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close editor', 'إغلاق المحرر')}
        footer={
          <>
            <button type="button" className="po-btn" onClick={() => setDraft(null)}>{t('Cancel', 'إلغاء')}</button>
            <button type="submit" form="po-catalog-draft-form" className="po-btn po-btn--primary" disabled={!allowed}>
              {t('Save draft', 'حفظ المسودة')}
            </button>
          </>
        }
      >
        {draft && (
          <form id="po-catalog-draft-form" onSubmit={e => void saveDraft(e)} style={{ display: 'grid', gap: 12 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Catalog key', 'مفتاح الكتالوج')}
              <input className="po-input" required readOnly={Boolean(draft.id)} pattern="[a-z][a-z0-9_]{0,39}" value={draft.family} onChange={e => setDraft({ ...draft, family: e.target.value })} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Offer name', 'اسم العرض')}
              <input className="po-input" required maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <div className="po-kv-grid">
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                {t('Monthly price', 'السعر الشهري')}
                <input className="po-input" type="number" min="0.01" step="0.01" required value={draft.price} onChange={e => setDraft({ ...draft, price: e.target.value })} />
              </label>
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                {t('Effective date', 'تاريخ السريان')}
                <input className="po-input" type="date" required value={draft.effectiveOn} onChange={e => setDraft({ ...draft, effectiveOn: e.target.value })} />
              </label>
            </div>

            {draft.kind === 'plan' ? (
              <div className="po-kv-grid">
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                  {t('Program limit', 'حد البرامج')}
                  <input className="po-input" type="number" min="1" required value={draft.programLimit} onChange={e => setDraft({ ...draft, programLimit: e.target.value })} />
                </label>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                  {t('Storage (GB)', 'التخزين (غيغابايت)')}
                  <input className="po-input" type="number" min="0.01" step="any" required value={draft.storageGb} onChange={e => setDraft({ ...draft, storageGb: e.target.value })} />
                </label>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                  {t('Player limit', 'حد اللاعبين')}
                  <input className="po-input" type="number" min="1" placeholder={t('No cap', 'بلا حد')} value={draft.playerLimit} onChange={e => setDraft({ ...draft, playerLimit: e.target.value })} />
                </label>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                  {t('Branch limit', 'حد الفروع')}
                  <input className="po-input" type="number" min="1" placeholder={t('No cap', 'بلا حد')} value={draft.branchLimit} onChange={e => setDraft({ ...draft, branchLimit: e.target.value })} />
                </label>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                  {t('Staff limit', 'حد الموظفين')}
                  <input className="po-input" type="number" min="1" placeholder={t('No cap', 'بلا حد')} value={draft.staffLimit} onChange={e => setDraft({ ...draft, staffLimit: e.target.value })} />
                </label>
              </div>
            ) : (
              <div className="po-kv-grid">
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                  {t('Pricing unit', 'وحدة التسعير')}
                  <select className="po-select" value={draft.unit} onChange={e => setDraft({ ...draft, unit: e.target.value as Unit })}>
                    <option value="flat">{t('Flat', 'ثابت')}</option>
                    <option value="programs">{t('Per program', 'لكل برنامج')}</option>
                    <option value="storage_gb">{t('Per GB', 'لكل غيغابايت')}</option>
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                  {t('Min plan version', 'أدنى إصدار خطة')}
                  <input className="po-input" type="number" min="1" required value={draft.eligibleFrom} onChange={e => setDraft({ ...draft, eligibleFrom: e.target.value })} />
                </label>
              </div>
            )}
          </form>
        )}
      </PlatformDrawer>

      {/* RIGHT DRAWER: PUBLISH / RETIRE WITH VERSION COMPARISON */}
      <PlatformDrawer
        open={Boolean(confirmItem)}
        onClose={() => setConfirmItem(null)}
        eyebrow={t('Version comparison', 'مقارنة الإصدارات')}
        title={confirmItem ? `${confirmItem.status === 'draft' ? t('Publish', 'نشر') : t('Retire', 'إيقاف')} · ${confirmItem.name}` : ''}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={
          <>
            <button type="button" className="po-btn" onClick={() => setConfirmItem(null)}>{t('Cancel', 'إلغاء')}</button>
            <button
              type="button"
              className={confirmItem?.status === 'draft' ? 'po-btn po-btn--primary' : 'po-btn po-btn--danger'}
              disabled={!allowed}
              onClick={() => void confirmLifecycle()}
            >
              {confirmItem?.status === 'draft' ? t('Confirm publish', 'تأكيد النشر') : t('Confirm retire', 'تأكيد الإيقاف')}
            </button>
          </>
        }
      >
        {confirmItem && (
          <>
            {confirmItem.status === 'draft' && (
              <div className="po-kv-grid">
                <div className="po-kv">
                  <div className="po-kv-label">{t('Current published', 'المنشور حالياً')}</div>
                  {previousPublished ? (
                    <div style={{ display: 'grid', gap: 4, marginTop: 6, fontSize: 12.5 }}>
                      <strong>{previousPublished.name}</strong>
                      <span><bdi>{formatMoney(previousPublished.price)}</bdi> {unit}</span>
                      <span>{termsText(previousPublished)}</span>
                    </div>
                  ) : (
                    <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--po-muted)' }}>{t('First published version', 'أول إصدار منشور')}</div>
                  )}
                </div>
                <div className="po-kv" style={{ borderColor: 'rgba(16, 185, 129, 0.45)' }}>
                  <div className="po-kv-label">{t('Proposed version', 'الإصدار المقترح')}</div>
                  <div style={{ display: 'grid', gap: 4, marginTop: 6, fontSize: 12.5 }}>
                    <strong>{confirmItem.name}</strong>
                    <span><bdi>{formatMoney(confirmItem.price)}</bdi> {unit}</span>
                    <span>{termsText(confirmItem)}</span>
                  </div>
                </div>
              </div>
            )}
            <div className="po-kv" style={{ fontSize: 12.5, color: 'var(--po-muted)' }}>
              {t('Existing academy agreements remain unchanged on their contracted version until an approved migration or renewal.', 'تبقى اتفاقيات الأكاديميات الحالية دون تغيير على إصدارها المتعاقد عليه حتى ترقية معتمدة أو تجديد.')}
            </div>
          </>
        )}
      </PlatformDrawer>

      {/* RIGHT DRAWER: PROVIDER PLAN IDS */}
      <PlatformDrawer
        open={Boolean(providerItem)}
        onClose={() => setProviderItem(null)}
        eyebrow={t('Online billing providers', 'مزودو الدفع الإلكتروني')}
        title={providerItem ? `${t('Provider IDs', 'معرّفات المزوّد')} · ${providerItem.name}` : ''}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={
          <>
            <button type="button" className="po-btn" onClick={() => setProviderItem(null)}>{t('Cancel', 'إلغاء')}</button>
            <button
              type="button"
              className="po-btn po-btn--primary"
              disabled={!allowed || !providerItem}
              onClick={async () => {
                if (!providerItem) return;
                const parsedPaymob = paymobId.trim() ? Number(paymobId.trim()) : null;
                const ok = await onRun('catalog_set_provider_ids', {
                  catalogId: providerItem.id,
                  paymobPlanId: Number.isFinite(parsedPaymob) ? parsedPaymob : null,
                  whopPlanId: whopId.trim() || null,
                });
                if (ok) setProviderItem(null);
              }}
            >
              {t('Save provider IDs', 'حفظ معرّفات المزوّد')}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: 14 }}>
          <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
            {t('Paymob plan ID (integer)', 'معرّف خطة Paymob')}
            <input className="po-input" type="number" value={paymobId} onChange={e => setPaymobId(e.target.value)} placeholder="12345" />
          </label>
          <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
            {t('Whop plan ID', 'معرّف خطة Whop')}
            <input className="po-input" value={whopId} onChange={e => setWhopId(e.target.value)} placeholder="plan_..." />
          </label>
        </div>
      </PlatformDrawer>
    </div>
  );
}
