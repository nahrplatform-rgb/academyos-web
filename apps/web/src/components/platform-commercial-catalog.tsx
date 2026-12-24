'use client';

import { useEffect, useRef, useState } from 'react';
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

export default function PlatformCommercialCatalog({ data, allowed, t, run, initialKind, onKindChange }: {
  data: CatalogSnapshot; allowed: boolean; t: Translation; initialKind?: Kind; onKindChange: (kind: Kind) => void;
  run: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmation, setConfirmation] = useState<CatalogItem | null>(null);
  const defaultKind = () => data.items.some(item => item.kind === 'plan') ? 'plan' : 'addon';
  const [catalogKind, setCatalogKind] = useState<Kind>(() => initialKind ?? defaultKind());
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogStatus, setCatalogStatus] = useState<'all' | Status>('all');
  const draftDialog = useRef<HTMLDialogElement>(null);
  const confirmationDialog = useRef<HTMLDialogElement>(null);
  const draftOpener = useRef<HTMLElement | null>(null);
  const confirmationOpener = useRef<HTMLElement | null>(null);
  const confirmationReturnId = useRef<string | null>(null);
  const statusFilter = useRef<HTMLSelectElement>(null);
  const draftOpen = Boolean(draft);
  const confirmationOpen = Boolean(confirmation);
  const previousVersion = confirmation?.status === 'draft'
    ? data.items
      .filter(item => item.kind === confirmation.kind && item.family === confirmation.family
        && item.status !== 'draft' && item.id !== confirmation.id
        && (confirmation.kind === 'plan' || item.effectiveOn <= confirmation.effectiveOn))
      .sort((a, b) => {
        const versionOrder = (b.version ?? 0) - (a.version ?? 0);
        return versionOrder || b.effectiveOn.localeCompare(a.effectiveOn) || b.id.localeCompare(a.id);
      })[0] ?? null
    : null;
  const kindItems = data.items.filter(item => item.kind === catalogKind);
  const normalizedCatalogQuery = catalogSearch.trim().toLowerCase();
  const visibleItems = kindItems.filter(item =>
    (catalogStatus === 'all' || item.status === catalogStatus) &&
    (!normalizedCatalogQuery || item.name.toLowerCase().includes(normalizedCatalogQuery) || item.family.toLowerCase().includes(normalizedCatalogQuery)),
  );

  useEffect(() => {
    const syncFromHistory = () => {
      const selected = new URL(window.location.href).searchParams.get('catalogKind');
      setCatalogKind(selected === 'plan' || selected === 'addon' ? selected : defaultKind());
    };
    window.addEventListener('popstate', syncFromHistory);
    return () => window.removeEventListener('popstate', syncFromHistory);
  }, [data.items]);
  const fields = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 13rem), 1fr))', gap: '0.75rem' };
  const labels = {
    plan: t('Plan', 'خطة'), addon: t('Add-on', 'إضافة'),
    draft: t('Draft', 'مسودة'), published: t('Published', 'منشور'), retired: t('Retired', 'متوقف'),
    programs: t('Per program', 'لكل برنامج'), storage_gb: t('Per GB', 'لكل غيغابايت'), flat: t('Flat rate', 'سعر ثابت'),
  };
  function update<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    setDraft(current => current && { ...current, [key]: value });
  }

  useEffect(() => {
    const dialog = draftDialog.current;
    if (!dialog) return;
    if (draftOpen) {
      if (!dialog.open) dialog.showModal();
      const frame = window.requestAnimationFrame(() => dialog.querySelector<HTMLElement>('input:not([readonly])')?.focus({ preventScroll: true }));
      return () => window.cancelAnimationFrame(frame);
    }
    if (dialog.open) dialog.close();
    const opener = draftOpener.current;
    draftOpener.current = null;
    if (opener?.isConnected) window.requestAnimationFrame(() => opener.focus({ preventScroll: true }));
  }, [draftOpen]);

  useEffect(() => {
    const dialog = confirmationDialog.current;
    if (!dialog) return;
    if (confirmationOpen) {
      if (!dialog.open) dialog.showModal();
      const frame = window.requestAnimationFrame(() => dialog.querySelector<HTMLElement>('[data-catalog-modal-cancel]')?.focus({ preventScroll: true }));
      return () => window.cancelAnimationFrame(frame);
    }
    if (dialog.open) dialog.close();
    const opener = confirmationOpener.current;
    confirmationOpener.current = null;
    if (opener?.isConnected) {
      window.requestAnimationFrame(() => opener.focus({ preventScroll: true }));
      return;
    }
    const rowId = confirmationReturnId.current;
    confirmationReturnId.current = null;
    if (!rowId) return;
    const row = [...document.querySelectorAll<HTMLElement>('[data-catalog-row-id]')]
      .find(candidate => candidate.dataset.catalogRowId === rowId);
    const target = row?.querySelector<HTMLElement>('button:not(:disabled)') ?? statusFilter.current;
    if (target) window.requestAnimationFrame(() => target.focus({ preventScroll: true }));
  }, [confirmationOpen]);

  function openDraft(kind: Kind, item: CatalogItem | undefined, opener: HTMLElement) {
    draftOpener.current = opener;
    setDraft(draftFor(kind, item));
  }

  function openConfirmation(item: CatalogItem, opener: HTMLElement) {
    confirmationOpener.current = opener;
    confirmationReturnId.current = item.id;
    setConfirmation(item);
  }

  function itemTerms(item: CatalogItem) {
    if (item.kind === 'addon') return <>
      <span>{labels[item.unit]}</span>
      <span>{t('Minimum plan version', 'أدنى إصدار خطة')} <bdi>{item.eligibleFrom}</bdi></span>
    </>;
    return <>
      <span><bdi>{item.programLimit}</bdi> {t('programs', 'برامج')} · <bdi>{item.storageBytes / 1000000000}</bdi> {t('GB', 'غيغابايت')}</span>
      {item.playerLimit != null && <span><bdi>{item.playerLimit}</bdi> {t('players', 'لاعبين')}</span>}
      {item.branchLimit != null && <span><bdi>{item.branchLimit}</bdi> {t('branches', 'فروع')}</span>}
      {item.staffLimit != null && <span><bdi>{item.staffLimit}</bdi> {t('staff', 'موظفين')}</span>}
      {item.playerLimit == null && item.branchLimit == null && item.staffLimit == null &&
        <span>{t('No player, branch or staff cap', 'بلا حد لاعبين أو فروع أو موظفين')}</span>}
    </>;
  }
  function itemTermsText(item: CatalogItem) {
    if (item.kind === 'addon') return `${labels[item.unit]} · ${t('Minimum plan version', 'أدنى إصدار خطة')} ${item.eligibleFrom}`;
    const terms = [
      `${item.programLimit} ${t('programs', 'برامج')} · ${item.storageBytes / 1000000000} ${t('GB', 'غيغابايت')}`,
      ...(item.playerLimit == null ? [] : [`${item.playerLimit} ${t('players', 'لاعبين')}`]),
      ...(item.branchLimit == null ? [] : [`${item.branchLimit} ${t('branches', 'فروع')}`]),
      ...(item.staffLimit == null ? [] : [`${item.staffLimit} ${t('staff', 'موظفين')}`]),
    ];
    if (item.playerLimit == null && item.branchLimit == null && item.staffLimit == null) {
      terms.push(t('No player, branch or staff cap', 'بلا حد لاعبين أو فروع أو موظفين'));
    }
    return terms.join(' · ');
  }
  return <section id="commercial-catalog" aria-label={t('Product catalog', 'كتالوج المنتجات')} className="apex-planning-card">
      <div className="catalog-toolbar">
        <div className="catalog-intro">
          <h2>{t('Offer versions', 'إصدارات العروض')}</h2>
          <p>{t('Versioned offers. Publish new terms without rewriting accepted agreements.', 'عروض بإصدارات. انشر شروطاً جديدة دون تغيير الاتفاقيات المقبولة.')}</p>
        </div>
        <div className="catalog-header-actions">
          <div className="apex-tabs catalog-kind-switch" role="group" aria-label={t('Catalog type', 'نوع الكتالوج')}>
            <Button type="button" variant={catalogKind === 'plan' ? 'primary' : 'default'} disabled={Boolean(draft) || Boolean(confirmation)}
              aria-pressed={catalogKind === 'plan'} onClick={() => { setCatalogKind('plan'); onKindChange('plan'); setConfirmation(null); }}>
              {t('Plans', 'الخطط')}
            </Button>
            <Button type="button" variant={catalogKind === 'addon' ? 'primary' : 'default'} disabled={Boolean(draft) || Boolean(confirmation)}
              aria-pressed={catalogKind === 'addon'} onClick={() => { setCatalogKind('addon'); onKindChange('addon'); setConfirmation(null); }}>
              {t('Add-ons', 'الإضافات')}
            </Button>
          </div>
          <Button variant="primary" disabled={!allowed || Boolean(draft) || Boolean(confirmation)} onClick={event => {
            setConfirmation(null);
            openDraft(catalogKind, undefined, event.currentTarget);
          }}>{catalogKind === 'plan' ? t('New plan draft', 'مسودة خطة جديدة') : t('New add-on draft', 'مسودة إضافة جديدة')}</Button>
        </div>
      </div>
    <dialog ref={draftDialog} className="apex-catalog-dialog" aria-labelledby="catalog-draft-title" dir={t('ltr', 'rtl')}
      onCancel={event => { event.preventDefault(); setDraft(null); }}>
    {draft && <form className="catalog-draft-form" aria-label={t('Catalog draft', 'مسودة الكتالوج')} onSubmit={async event => {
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
    }}>
      <header className="catalog-dialog-heading">
        <div><span className="eyebrow">{t('Commercial catalog', 'الكتالوج التجاري')}</span>
          <h2 id="catalog-draft-title">{draft.kind === 'plan' ? t('Plan draft', 'مسودة الخطة') : t('Add-on draft', 'مسودة الإضافة')}</h2>
        </div>
        <Button type="button" aria-label={t('Close dialog', 'إغلاق النافذة')} onClick={() => setDraft(null)}>×</Button>
      </header>
      <p role="status" className="catalog-dialog-note">{t('Save or close this draft to switch catalog type.', 'احفظ هذه المسودة أو أغلقها لتغيير نوع الكتالوج.')}</p>
      <div className="catalog-draft-fields" style={fields}>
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
      <div className="catalog-dialog-actions">
        <Button type="button" onClick={() => setDraft(null)}>{t('Close editor', 'إغلاق المحرر')}</Button>
        <Button type="submit" variant="primary" disabled={!allowed}>{t('Save draft', 'حفظ المسودة')}</Button>
      </div>
    </form>}
    </dialog>
    {data.items.length === 0 && <div className="po-empty-state catalog-empty-state">
      <strong>{t('No catalog versions yet', 'لا توجد إصدارات في الكتالوج بعد')}</strong>
      <p>{t('No catalog versions yet.', 'لا توجد إصدارات في الكتالوج بعد.')}</p>
    </div>}
    {kindItems.length > 0 && <div className="portfolio-overview-tools" style={{ marginBlockStart: '0.75rem' }}>
      <label className="portfolio-overview-search">
        <span className="visually-hidden">{t('Search catalog versions', 'البحث في إصدارات الكتالوج')}</span>
        <Input type="search" placeholder={t('Search catalog…', 'بحث في الكتالوج…')}
          value={catalogSearch} onChange={event => setCatalogSearch(event.target.value)} />
      </label>
      <label className="portfolio-overview-filter">
        <span className="visually-hidden">{t('Filter catalog by lifecycle', 'تصفية الكتالوج حسب الحالة')}</span>
        <Select ref={statusFilter} value={catalogStatus} onChange={event => setCatalogStatus(event.target.value as 'all' | Status)}>
          <option value="all">{t('All statuses', 'كل الحالات')}</option>
          <option value="draft">{labels.draft}</option>
          <option value="published">{labels.published}</option>
          <option value="retired">{labels.retired}</option>
        </Select>
      </label>
    </div>}
    {data.items.length > 0 && kindItems.length === 0 && <div className="po-empty-state catalog-empty-state">
      <strong>{catalogKind === 'plan' ? t('No plan versions loaded', 'لا توجد إصدارات خطط محمّلة') : t('No add-on versions loaded', 'لا توجد إصدارات إضافات محمّلة')}</strong>
      <p>{t(
        `No ${catalogKind === 'plan' ? 'plan' : 'add-on'} versions are present in the loaded catalog results.`,
        `لا توجد إصدارات ${catalogKind === 'plan' ? 'للخطط' : 'للإضافات'} ضمن نتائج الكتالوج المحمّلة.`,
      )}</p>
    </div>}
    {kindItems.length > 0 && visibleItems.length === 0 && <p><Button type="button" onClick={() => { setCatalogSearch(''); setCatalogStatus('all'); }}>{t('No matches · Clear filters', 'لا توجد نتائج · مسح التصفية')}</Button></p>}
    {data.total > data.items.length && <p>{t(`Showing ${data.items.length} of ${data.total} catalog versions.`,
      `عرض ${data.items.length} من ${data.total} إصداراً في الكتالوج.`)}</p>}
    {kindItems.length > 0 && <div className="catalog-lifecycle-summary" aria-label={t('Lifecycle in loaded results', 'دورة الحياة ضمن النتائج المحمّلة')}>
      <span className="eyebrow">{t('Lifecycle in loaded results', 'دورة الحياة ضمن النتائج المحمّلة')}</span>
      <div>
        {(['published', 'draft', 'retired'] as const).map(status => <span className="catalog-lifecycle-count" key={status}>
          <bdi>{kindItems.filter(item => item.status === status).length}</bdi>
          <span>{labels[status]}</span>
        </span>)}
      </div>
    </div>}
    {visibleItems.length > 0 && <div className="platform-catalog-table-scroll" tabIndex={0} aria-label={t('Catalog comparison', 'مقارنة الكتالوج')}>
      <table className="platform-catalog-table" role="table">
        <thead role="rowgroup"><tr role="row">
          <th scope="col" role="columnheader">{t('Offer', 'العرض')}</th>
          <th scope="col" role="columnheader">{t('Monthly price', 'السعر الشهري')}</th>
          <th scope="col" role="columnheader">{t('Terms', 'الشروط')}</th>
          <th scope="col" role="columnheader">{t('Status', 'الحالة')}</th>
          <th scope="col" role="columnheader">{t('Actions', 'الإجراءات')}</th>
        </tr></thead>
        <tbody role="rowgroup">{visibleItems.map(item => <tr role="row" key={item.id} data-catalog-kind={item.kind} data-catalog-row-id={item.id}>
          <th scope="row" role="rowheader" data-label={t('Offer', 'العرض')}>
            <strong><bdi>{item.name}</bdi></strong>
            <small>{item.version !== null ? <>{t('Version', 'الإصدار')} <bdi>{item.version}</bdi></>
              : item.status === 'draft' ? (item.kind === 'plan' ? t('Plan draft', 'مسودة خطة') : t('Add-on draft', 'مسودة إضافة')) : labels[item.kind]}</small>
          </th>
          <td role="cell" data-label={t('Monthly price', 'السعر الشهري')}>
            <strong><bdi>{(item.price / 100).toFixed(2)}</bdi> {t('fictional units', 'وحدة افتراضية')}</strong>
            <small><bdi>{item.effectiveOn}</bdi></small>
          </td>
          <td role="cell" data-label={t('Terms', 'الشروط')}><div className="catalog-item-terms">{itemTerms(item)}</div></td>
          <td role="cell" data-label={t('Status', 'الحالة')}><span className="catalog-status" data-status={item.status}>{labels[item.status]}</span></td>
          <td role="cell" data-label={t('Actions', 'الإجراءات')} className="catalog-row-actions">
            <div className="catalog-row-buttons">
              <Button disabled={!allowed || Boolean(draft) || Boolean(confirmation)} onClick={event => openDraft(item.kind, item, event.currentTarget)}>
                {item.status === 'draft' ? t('Edit draft', 'تعديل المسودة') : t('Draft a new version', 'إعداد إصدار جديد')}
              </Button>
              {item.status !== 'retired' && <Button disabled={!allowed || Boolean(draft) || Boolean(confirmation)} onClick={event => openConfirmation(item, event.currentTarget)}>
                {item.status === 'draft' ? t('Publish version', 'نشر الإصدار') : t('Retire version', 'إيقاف الإصدار')}
              </Button>}
            </div>
            {item.kind === 'plan' && item.status === 'published' && <details className="catalog-provider-details">
              <summary>{t('Provider IDs', 'معرّفات المزوّد')}</summary>
              <CatalogProviderIdsForm item={item} allowed={allowed} t={t} run={run} />
            </details>}
          </td>
        </tr>)}</tbody>
      </table>
    </div>}
    <dialog ref={confirmationDialog} className="apex-catalog-dialog catalog-confirmation-dialog" aria-labelledby="catalog-confirmation-title" dir={t('ltr', 'rtl')}
      onCancel={event => { event.preventDefault(); setConfirmation(null); }}>
      {confirmation && <>
        <header className="catalog-dialog-heading">
          <div><span className="eyebrow">{t('Commercial catalog', 'الكتالوج التجاري')}</span>
            <h2 id="catalog-confirmation-title">{confirmation.status === 'draft' ? t('Publish version', 'نشر الإصدار') : t('Retire version', 'إيقاف الإصدار')} · <bdi>{confirmation.name}</bdi></h2>
          </div>
          <Button type="button" aria-label={t('Close dialog', 'إغلاق النافذة')} onClick={() => setConfirmation(null)}>×</Button>
        </header>
        {confirmation.status === 'draft' && <section className="catalog-version-comparison" aria-label={t('Version comparison', 'مقارنة الإصدارات')}>
          <h3>{t('Version comparison', 'مقارنة الإصدارات')}</h3>
          {previousVersion ? <div className="catalog-version-comparison-grid">
            <div className="catalog-version-comparison-heading" role="row">
              <span role="columnheader">{t('Change', 'التغيير')}</span>
              <strong role="columnheader">{t('Previous version', 'الإصدار السابق')}</strong>
              <strong role="columnheader">{t('Proposed version', 'الإصدار المقترح')}</strong>
            </div>
            {[
              { label: t('Offer', 'العرض'), previous: previousVersion.name, proposed: confirmation.name },
              { label: t('Monthly price', 'السعر الشهري'), previous: `${(previousVersion.price / 100).toFixed(2)} ${t('fictional units', 'وحدة افتراضية')}`, proposed: `${(confirmation.price / 100).toFixed(2)} ${t('fictional units', 'وحدة افتراضية')}` },
              { label: t('Effective date', 'تاريخ السريان'), previous: previousVersion.effectiveOn, proposed: confirmation.effectiveOn },
              { label: t('Terms', 'الشروط'), previous: itemTermsText(previousVersion), proposed: itemTermsText(confirmation) },
            ].map(row => <div className="catalog-version-comparison-row" role="row" key={row.label}>
              <strong role="rowheader">{row.label}</strong>
              <span role="cell"><bdi>{row.previous}</bdi></span>
              <span role="cell"><bdi>{row.proposed}</bdi></span>
            </div>)}
          </div> : <p>{t('No earlier matching version is present in the loaded catalog results.', 'لا يوجد إصدار سابق مطابق ضمن نتائج الكتالوج المحمّلة.')}</p>}
          {data.total > data.items.length && <p className="catalog-dialog-note">{t(
            'The comparison uses loaded catalog results only; the complete version history is not loaded here.',
            'تعتمد المقارنة على نتائج الكتالوج المحمّلة فقط؛ سجل الإصدارات الكامل غير محمّل هنا.',
          )}</p>}
        </section>}
        <div className="catalog-impact-summary">
          <span><strong>{t('Existing agreements', 'الاتفاقيات الحالية')}:</strong> {t('Unchanged', 'دون تغيير')}</span>
          <span><strong>{t('Availability', 'الإتاحة')}:</strong> {confirmation.status === 'draft'
            ? t('Available from the effective date', 'متاح من تاريخ السريان')
            : t('New selections stop', 'تتوقف الاختيارات الجديدة')}</span>
        </div>
        <p className="catalog-dialog-note">{confirmation.status === 'draft'
          ? t('Publishing makes this version available under its effective date. Existing agreements keep their accepted terms.', 'يتيح النشر هذا الإصدار وفق تاريخ سريانه. وتحتفظ الاتفاقيات الحالية بشروطها المقبولة.')
          : t('Retiring stops new selections. Existing agreements and invoice history keep their accepted version.', 'يوقف التقاعد الاختيارات الجديدة. وتحتفظ الاتفاقيات والفواتير الحالية بالإصدار المقبول.')}</p>
        <div className="catalog-dialog-actions">
          <Button type="button" data-catalog-modal-cancel onClick={() => setConfirmation(null)}>{t('Cancel', 'إلغاء')}</Button>
          <Button type="button" variant="primary" disabled={!allowed} onClick={async () => {
            const action = confirmation.status === 'draft' ? 'catalog_publish' : 'catalog_retire';
            if (await run(action, { id: confirmation.id, revision: confirmation.revision })) setConfirmation(null);
          }}>{t('Confirm', 'تأكيد')}</Button>
        </div>
      </>}
    </dialog>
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

  return <form className="catalog-provider-form" onSubmit={async event => {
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
    }}>
      <label>{t('Paymob plan ID', 'معرّف خطة Paymob')} <Input type="number" name="paymobPlanId" min="1" max="2147483647" step="1"
        inputMode="numeric" value={paymobPlanId} disabled={!allowed || saving} placeholder="12345"
        onChange={event => setPaymobPlanId(event.target.value)} /></label>
      <label>{t('Whop plan ID', 'معرّف خطة Whop')} <Input type="text" name="whopPlanId" minLength={3} maxLength={120}
        value={whopPlanId} disabled={!allowed || saving} placeholder="plan_..."
        onChange={event => setWhopPlanId(event.target.value)} /></label>
      <Button type="submit" disabled={!allowed || saving || !paymobValid || !whopValid}>
        {saving ? t('Saving…', 'جارٍ الحفظ…') : t('Save provider IDs', 'حفظ معرفات المزودين')}
      </Button>
    </form>;
}
