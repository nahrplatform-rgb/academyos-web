"use client";
import { useEffect, useRef, type ReactNode } from "react";
import WorkspacePanes from "./workspace-panes";
import { Button, Input } from "./ui/controls";

export type Academy = { id: string; name: string; setup_complete: boolean; invitation_id: string; generation: number; expires_at: string; revoked: boolean; redeemed_at: string | null; delivery: string; attempts: number };
export type AdmissionView = { selectedId: string | null; search: string; filter: 'all' | 'pending' | 'accepted' | 'delivery' };
type Props = {
  heading: ReactNode; toolbar: ReactNode; footer: ReactNode; creation: ReactNode; changeReview: ReactNode; recovery: ReactNode; creating: boolean; reviewing: boolean; onCancelReview: () => void; feedback: ReactNode; onCreate: () => void; onClose: () => void;
  items: Academy[];
  arabic: boolean;
  disabled: boolean;
  hasError: boolean;
  hasMore: boolean;
  view: AdmissionView;
  onViewChange: (patch: Partial<AdmissionView>) => void;
  onReview: (body: Record<string, unknown>) => void;
  onRetry: (body: Record<string, unknown>) => void;
};

/** Inspection uses only the current authorized page; it never fetches or grants. */
export default function AdmissionDirectory({ items, arabic, disabled, hasError, hasMore, view, onViewChange, onReview, onRetry, creation, changeReview, recovery, creating, reviewing, onCancelReview, feedback, onCreate, onClose, heading, toolbar, footer }: Props) {
  const t = (en: string, ar: string) => arabic ? ar : en;
  const { selectedId, search, filter } = view;
  const setSelectedId = (selectedId: string | null) => onViewChange({ selectedId });
  const selected = items.find(item => item.id === selectedId);
  const confirmation = useRef<HTMLDialogElement>(null);
  const reviewOpener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const dialog = confirmation.current;
    if (!reviewing || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('h2')?.focus();
    return () => { dialog.close(); requestAnimationFrame(() => reviewOpener.current?.isConnected && reviewOpener.current.focus()); };
  }, [reviewing]);
  function reviewChange(body: Record<string, unknown>) {
    reviewOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    onReview(body);
  }
  const opener = useRef<HTMLButtonElement | null>(null);
  const creationOpener = useRef<HTMLButtonElement | null>(null);
  const ownerStatus = (item: Academy) => item.redeemed_at ? t('Owner accepted', 'قبل المالك الدعوة') : item.revoked ? t('Invitation revoked', 'أُلغيت الدعوة') : t('Owner acceptance pending', 'بانتظار قبول المالك');
  const setupStatus = (item: Academy) => item.setup_complete ? t('Initial setup complete; operational activation pending', 'اكتمل الإعداد الأولي؛ بانتظار التفعيل التشغيلي') : t('Initial setup incomplete', 'الإعداد الأولي غير مكتمل');
  const deliveryStatus = (item: Academy) => ({
    queued: t('Queued; dispatch may need retry', 'في الانتظار؛ قد يلزم إعادة الإرسال'),
    sending: t('Sending', 'جارٍ الإرسال'),
    accepted: t('Provider accepted; inbox unverified', 'قبل المزود الرسالة؛ الوصول غير مؤكد'),
    failed: t('Failed', 'تعذر الإرسال'),
    unknown: t('Unknown; review before replacement', 'غير مؤكدة؛ راجعها قبل الاستبدال'),
    blocked: t('Blocked by staging recipient/configuration boundary', 'محظور بقيود المستلم أو الإعداد التجريبي'),
  } as Record<string, string>)[item.delivery] ?? item.delivery;
  const deliveryLabel = (item: Academy) => ({
    queued: t('Queued', 'في الانتظار'), sending: t('Sending', 'جارٍ الإرسال'),
    accepted: t('Provider accepted', 'قبل المزود الرسالة'), failed: t('Failed', 'تعذر الإرسال'),
    unknown: t('Unconfirmed', 'غير مؤكدة'), blocked: t('Blocked', 'محظور'),
  } as Record<string, string>)[item.delivery] ?? t('Unavailable', 'غير متاحة');
  const deliveryTone = (item: Academy) => item.delivery === 'accepted' ? 'neutral' : ['failed', 'blocked'].includes(item.delivery) ? 'error' : 'warning';
  const needsDeliveryReview = (item: Academy) => !item.redeemed_at && !item.revoked && item.delivery !== 'accepted';
  const academyInitials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'AC';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };
  const pendingCount = items.filter(item => !item.redeemed_at && !item.revoked).length;
  const acceptedCount = items.filter(item => Boolean(item.redeemed_at)).length;
  const deliveryReviewCount = items.filter(needsDeliveryReview).length;
  const setupSavedCount = items.filter(item => item.setup_complete).length;
  const matching = items.filter(item => item.name.toLocaleLowerCase(arabic ? 'ar' : 'en').includes(search.trim().toLocaleLowerCase(arabic ? 'ar' : 'en')) &&
    (filter === 'all' || (filter === 'pending' && !item.redeemed_at && !item.revoked) || (filter === 'accepted' && Boolean(item.redeemed_at)) || (filter === 'delivery' && needsDeliveryReview(item))));
  const filters = [
    { id: 'all', label: t('All', 'الكل'), count: items.length },
    { id: 'pending', label: t('Awaiting acceptance', 'بانتظار القبول'), count: pendingCount },
    { id: 'accepted', label: t('Owner accepted', 'قبل المالك الدعوة'), count: acceptedCount },
    { id: 'delivery', label: t('Delivery to review', 'إرسال يحتاج إلى مراجعة'), count: deliveryReviewCount },
  ] as const;
  function changeFilter(filter: AdmissionView['filter']) { onViewChange({ filter, selectedId: null }); }
  function closeDetails() {
    const returnId = creating ? 'admission-create-action' : `admission-academy-${selectedId}`;
    setSelectedId(null); onClose();
    requestAnimationFrame(() => {const prior = creating ? creationOpener.current : opener.current; (prior?.isConnected ? prior : document.getElementById(returnId))?.focus();});
  }
  const inspector = <><div className="read-toolbar inspector-read admission-mobile-refresh">{toolbar}</div>{creating ? <>{creation}{recovery}</> : <>    {selected && <aside id="admission-details" className="admission-detail apex-directory-card" aria-labelledby="admission-detail-heading">
      <div className="apex-profile-hero">
        <span className="apex-role-badge">{t('Invitation and initial setup', 'الدعوة والإعداد الأولي')}</span>
        <h2 id="admission-detail-heading" tabIndex={-1}>{selected.name}</h2>
      </div>
      <dl className="admission-properties">
        <div><dt>{t('Owner invitation', 'دعوة المالك')}</dt><dd>{ownerStatus(selected)}</dd></div>
        <div><dt>{t('Email delivery', 'حالة البريد')}</dt><dd><span className="admission-status" data-tone={deliveryTone(selected)}>{deliveryLabel(selected)}</span><p className="admission-status-detail">{deliveryStatus(selected)}</p></dd></div>
        <div><dt>{t('Invitation expiry', 'انتهاء الدعوة')}</dt><dd><bdi>{new Intl.DateTimeFormat(arabic ? 'ar' : 'en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(selected.expires_at))} UTC</bdi></dd></div>
        <div><dt>{t('Setup', 'الإعداد')}</dt><dd>{setupStatus(selected)}</dd></div>
      </dl>
      <p className="admission-scope-note">{t('The Academy Owner completes setup in their workspace. Platform access does not open private academy records.', 'يُكمل مالك الأكاديمية الإعداد في مساحته. صلاحية المنصة لا تتيح فتح سجلات الأكاديمية الخاصة.')}</p>
      <div className="journey-actions">
        <a className="btn" href={`/${arabic ? 'ar' : 'en'}/platform/commerce?academy=${encodeURIComponent(selected.id)}&from=admission#academy-billing`}>
          {t('Open commercial billing', 'فتح الفوترة التجارية')}
        </a>
      </div>
      {!selected.redeemed_at && <section className="admission-invitation-actions apex-settlement-card" aria-label={t('Invitation actions', 'إجراءات الدعوة')}><h3>{t('Invitation actions', 'إجراءات الدعوة')}</h3><div className="journey-actions">
        {!selected.revoked && <Button disabled={disabled} onClick={() => reviewChange({ action: 'revoke', invitation: selected.invitation_id, generation: selected.generation, name: selected.name })}>{t('Review withdrawal', 'مراجعة إلغاء الدعوة')}</Button>}
        <Button disabled={disabled} onClick={() => reviewChange({ action: 'reissue', invitation: selected.invitation_id, generation: selected.generation, name: selected.name })}>{t('Review new invitation', 'مراجعة دعوة جديدة')}</Button>
        {!selected.revoked && ['queued', 'failed', 'blocked', 'sending'].includes(selected.delivery) && <Button disabled={disabled} onClick={() => onRetry({ action: 'retry', invitation: selected.invitation_id, generation: selected.generation })}>{t('Retry pending delivery', 'إعادة محاولة الإرسال المعلق')}</Button>}
      </div></section>}
    </aside>}{selected && recovery}{!selected && <div className="inspector-empty apex-focus-card" style={{ width: '100%' }}><h3>{t('Select an academy','اختر أكاديمية')}</h3><p>{t('Open a row to view the owner invitation, delivery and setup. To admit another academy, choose Create a synthetic academy.','افتح صفاً لعرض دعوة المالك وحالة البريد والإعداد. لإضافة أكاديمية، اختر إنشاء أكاديمية اختبار.')}</p></div>}</>}</>;
  return <><WorkspacePanes task={creating} focusTargetId={selected && !creating ? "admission-detail-heading" : undefined} arabic={arabic} title={creating ? t("New academy", "أكاديمية جديدة") : t("Academy details", "تفاصيل الأكاديمية")} inspector={creating ? <>{creation}{recovery}</> : inspector} selected={Boolean(selected || creating)} selectionKey={selectedId ?? (creating ? 'create' : '')} backLabel={t('Back to list','العودة للقائمة')} onBack={closeDetails} blocked={disabled}><header className="task-header admission-page-header"><div><span className="eyebrow">{t('Platform workspace', 'مساحة المنصة')}</span>{heading}<p className="admission-header-sub">{t('Invite Academy Owners, monitor email delivery, and track initial setup.', 'ادعُ ملاك الأكاديميات، وتابع حالة البريد والإعداد الأولي.')}</p></div><div className="read-toolbar">{!creating && <Button id="admission-create-action" ref={creationOpener} variant="primary" disabled={disabled} onClick={() => {setSelectedId(null);onCreate();}}>{t('Create a synthetic academy','إنشاء أكاديمية اختبار')}</Button>}{toolbar}</div></header>{!creating && <section aria-label={t('Admitted academies', 'الأكاديميات المقبولة')} className="admission-layout">
    {!hasError && items.length > 0 && <dl className="apex-kpi-strip admission-kpi-strip">
      <div className="admission-kpi-hero">
        <dt>{t('Loaded academies', 'الأكاديميات المحمّلة')}</dt>
        <dd><bdi>{items.length.toLocaleString(arabic ? 'ar' : 'en')}</bdi></dd>
        <small>{hasMore ? t('Additional pages available', 'تتوفر صفحات إضافية') : t('Full current directory', 'الدليل الحالي بالكامل')}</small>
      </div>
      <div>
        <dt>{t('Owner accepted', 'قبل المالك الدعوة')}</dt>
        <dd><bdi>{acceptedCount.toLocaleString(arabic ? 'ar' : 'en')}</bdi></dd>
        <small><bdi>{setupSavedCount.toLocaleString(arabic ? 'ar' : 'en')}</bdi> {t('setup saved', 'اكتمل إعدادها')}</small>
      </div>
      <div>
        <dt>{t('Awaiting acceptance', 'بانتظار القبول')}</dt>
        <dd><bdi>{pendingCount.toLocaleString(arabic ? 'ar' : 'en')}</bdi></dd>
        <small>{t('Open invitations', 'دعوات مفتوحة')}</small>
      </div>
      <div>
        <dt>{t('Delivery to review', 'إرسال يحتاج مراجعة')}</dt>
        <dd><bdi>{deliveryReviewCount.toLocaleString(arabic ? 'ar' : 'en')}</bdi></dd>
        <small>{deliveryReviewCount > 0 ? t('Needs follow-up', 'يتطلب متابعة') : t('All clear', 'لا توجد مشكلات')}</small>
      </div>
    </dl>}
    <div className="admission-directory apex-directory-card">
      <div className="section-heading">
        <div>
          <h2>{t('Admitted academies', 'الأكاديميات المقبولة')}</h2>
          <p className="admission-result-count" role="status">{hasError ? t('Admission records are unavailable. Retry the current read.', 'سجلات القبول غير متاحة. أعد محاولة القراءة الحالية.') : t(`${matching.length} of ${items.length} loaded academies shown`, `عرض ${matching.length.toLocaleString('ar')} من ${items.length.toLocaleString('ar')} أكاديمية محملة`)}</p>
        </div>
      </div>
      <div className="admission-tools">
      <div className="admission-filters" role="group" aria-label={t('Filter loaded academies', 'تصفية الأكاديميات المحملة')}>{filters.map(option => <Button key={option.id} disabled={disabled} aria-pressed={filter === option.id} onClick={() => changeFilter(option.id)}><span>{option.label}</span>{!hasError && <strong className="admission-filter-count">{option.count.toLocaleString(arabic ? 'ar' : 'en')}</strong>}</Button>)}</div>
      <div className="admission-search"><label htmlFor="admission-search" className="visually-hidden">{t('Search loaded academies', 'البحث في الأكاديميات المحملة')}</label><Input id="admission-search" type="search" value={search} disabled={disabled} placeholder={t('Search academies…', 'بحث في الأكاديميات…')} aria-describedby="admission-search-scope" onChange={event => onViewChange({search:event.target.value,selectedId:null})} /></div>
      </div>
      <p id="admission-search-scope" className={hasMore ? 'admission-coverage' : 'visually-hidden'}>{t(hasMore ? 'More academies are available. Search and counts cover loaded records only.' : 'Search and counts cover the records returned by this read.', hasMore ? 'توجد أكاديميات أخرى. يشمل البحث والأعداد السجلات المحملة فقط.' : 'يشمل البحث والأعداد السجلات التي أعادتها هذه القراءة.')}</p>
      {items.length === 0 && !hasError && <div className="po-empty-state"><p>{t('No academies on this page.', 'لا توجد أكاديميات في هذه الصفحة.')}</p></div>}
      {items.length > 0 && matching.length === 0 && <div className="admission-filtered-empty apex-focus-card" style={{ width: '100%' }}><h3>{t('No loaded academies match', 'لا توجد أكاديميات محملة مطابقة')}</h3><p>{t('Change the search or status filter. No academy has been removed.', 'غيّر البحث أو مرشح الحالة. لم تُحذف أي أكاديمية.')}</p><Button disabled={disabled} onClick={() => onViewChange({search:'',filter:'all',selectedId:null})}>{t('Clear filters', 'مسح المرشحات')}</Button></div>}
      {matching.length > 0 && <div className="admission-table-wrap"><table className="admission-table">
        <caption className="visually-hidden">{t('Loaded academy admission records', 'سجلات قبول الأكاديميات المحملة')}</caption>
        <thead><tr><th scope="col">{t('Academy', 'الأكاديمية')}</th><th scope="col">{t('Owner invitation', 'دعوة المالك')}</th><th scope="col" className="admission-desktop">{t('Email delivery', 'حالة البريد')}</th><th scope="col" className="admission-wide">{t('Setup', 'الإعداد')}</th></tr></thead>
        <tbody>{matching.map(item => <tr key={item.id} className={selectedId === item.id ? 'inspected' : undefined}>
          <th scope="row">
            <div className="admission-academy-cell">
              <span className="portfolio-avatar" aria-hidden="true">{academyInitials(item.name)}</span>
              <div className="admission-academy-meta">
                <Button id={`admission-academy-${item.id}`} className="admission-open" aria-expanded={selectedId === item.id} aria-controls={selectedId === item.id ? 'admission-details' : undefined}
                  onClick={event => { opener.current = event.currentTarget; setSelectedId(item.id); }}>
                  {item.name}<span className="visually-hidden">{t(' — view details', ' — عرض التفاصيل')}</span>
                </Button>
                <span className="admission-phone-delivery">{t('Email delivery', 'حالة البريد')}: <span className="admission-status" data-tone={deliveryTone(item)}>{deliveryLabel(item)}</span></span>
              </div>
            </div>
          </th>
          <td><span className="admission-status" data-tone={item.redeemed_at ? 'success' : item.revoked ? 'neutral' : 'warning'}>{ownerStatus(item)}</span></td>
          <td className="admission-desktop"><span className="admission-status" data-tone={deliveryTone(item)}>{deliveryLabel(item)}</span></td>
          <td className="admission-wide"><span className="admission-status" data-tone={item.setup_complete ? 'info' : 'warning'}>{t(item.setup_complete ? 'Initial setup saved' : 'Incomplete', item.setup_complete ? 'حُفظ الإعداد الأولي' : 'غير مكتمل')}</span></td>
        </tr>)}</tbody>
      </table></div>}
    </div>

  </section>}{!creating && footer}</WorkspacePanes>
    <dialog ref={confirmation} className="register-dialog admission-confirmation" aria-label={t('Invitation change review', 'مراجعة تغيير الدعوة')} onCancel={event => { event.preventDefault(); if (!disabled) onCancelReview(); }}>
      <div className="apex-planning-card">{changeReview}{feedback}</div>
    </dialog>
  </>;
}
