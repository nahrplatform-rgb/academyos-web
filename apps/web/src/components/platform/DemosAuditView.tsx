'use client';

import { useState } from 'react';
import DemoConversionFlow from '../demo-conversion-flow';
import { commercialAuditLabels } from '../platform-owner-commercial-overview';
import PlatformDrawer from './PlatformDrawer';
import { platformApi, type DemoItem, type PlatformOverviewData } from './types';

type DemoPreviewPayload = {
  academyName?: string;
  branch?: { en: string; ar: string };
  players?: { id: number; en: string; ar: string; status: string }[];
  classes?: { id: number; en: string; ar: string; startTime: string }[];
  sessions?: { id: number; date: string; startTime: string }[];
  staff?: { id: number; en: string; ar: string; role: string }[];
  invoices?: { id: number; date: string; amount: number; state: string }[];
  reports?: { roster: number; present: number; absent: number; late: number };
};

type DemosAuditViewProps = {
  ar: boolean;
  t: (en: string, ar: string) => string;
  demos: DemoItem[];
  audit: PlatformOverviewData['audit'];
  allowed: boolean;
  canReactivate: boolean;
  onCommand: (action: string, extra?: Record<string, unknown>, scope?: string, operation?: string, demo?: boolean) => Promise<boolean>;
  onConverted: (newAcademyId: string) => void;
};

export default function DemosAuditView({
  ar,
  t,
  demos,
  audit,
  allowed,
  canReactivate,
  onCommand,
  onConverted,
}: DemosAuditViewProps) {
  const [demoName, setDemoName] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoPhone, setDemoPhone] = useState('');
  const [convertingDemoId, setConvertingDemoId] = useState<string | null>(null);
  const [auditFilter, setAuditFilter] = useState('all');
  const [previewDemo, setPreviewDemo] = useState<DemoItem | null>(null);
  const [previewState, setPreviewState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [previewData, setPreviewData] = useState<DemoPreviewPayload | null>(null);
  const auditLabels = commercialAuditLabels(t);

  const openDemoPreview = async (demo: DemoItem) => {
    setPreviewDemo(demo);
    setPreviewState('loading');
    setPreviewData(null);
    try {
      const data = await platformApi<DemoPreviewPayload>({ action: 'demo_preview', academy: demo.academyId });
      setPreviewData(data);
      setPreviewState('ready');
    } catch {
      setPreviewState('error');
    }
  };

  const eventTypes = Array.from(new Set(audit.map(e => e.event)));
  const filteredAudit = auditFilter === 'all' ? audit : audit.filter(e => e.event === auditFilter);

  return (
    <>
      <header className="po-header">
        <div className="po-header-copy">
          <span className="po-eyebrow">{t('Governance & demos', 'الحوكمة والعروض')}</span>
          <h1 className="po-title">{t('Demos & commercial audit', 'العروض التجريبية وسجل التدقيق')}</h1>
          <p className="po-subtitle">
            {t('Operate isolated synthetic demo academies and inspect commercial events.', 'إدارة الأكاديميات التجريبية الافتراضية ومراجعة سجل الأحداث التجارية.')}
          </p>
        </div>
      </header>

      <div className="po-split-main">
        <section className="po-panel">
          <div className="po-panel-head">
            <div>
              <h2>{t('Synthetic demo management', 'إدارة العروض التجريبية الافتراضية')}</h2>
              <p>{t('Delivery is synthetic. No real email is sent.', 'التسليم افتراضي. لا يتم إرسال بريد حقيقي.')}</p>
            </div>
            <span className="po-status-pill po-status-pill--info"><bdi>{demos.length}</bdi></span>
          </div>

          <div className="po-panel-body">
            <div className="po-form-grid">
              <label>
                {t('Prospect name', 'اسم المهتم')}
                <input className="po-input" value={demoName} maxLength={120} disabled={!allowed} onChange={e => setDemoName(e.target.value)} />
              </label>
              <label>
                {t('Prospect email', 'بريد المهتم')}
                <input className="po-input" type="email" value={demoEmail} maxLength={200} disabled={!allowed} onChange={e => setDemoEmail(e.target.value)} />
              </label>
              <label>
                {t('Prospect phone', 'هاتف المهتم')}
                <input className="po-input" value={demoPhone} maxLength={40} disabled={!allowed} onChange={e => setDemoPhone(e.target.value)} />
              </label>
              <button
                type="button"
                className="po-btn po-btn--primary"
                disabled={!allowed || !demoName.trim()}
                onClick={async () => {
                  const ok = await onCommand('create_demo', {
                    name: demoName.trim(),
                    email: demoEmail.trim() || undefined,
                    phone: demoPhone.trim() || undefined,
                  }, '');
                  if (ok) { setDemoName(''); setDemoEmail(''); setDemoPhone(''); }
                }}
              >
                {t('Create synthetic demo', 'إنشاء عرض افتراضي')}
              </button>
            </div>

            {demos.length === 0 ? (
              <div className="po-empty">{t('No synthetic demos created yet.', 'لا توجد عروض تجريبية افتراضية بعد.')}</div>
            ) : (
              <div className="po-list" style={{ borderTop: '1px solid var(--po-border)' }}>
                {demos.map(demo => (
                  <div key={demo.academyId} className="po-list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10, paddingInline: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <div>
                        <div className="po-row-title"><bdi>{demo.name}</bdi></div>
                        <div className="po-row-sub">
                          {t('Delivery', 'التسليم')}: <strong>{demo.deliveryStatus ?? t('Queued', 'في الانتظار')}</strong> · {t('Attempts', 'المحاولات')}: <bdi>{demo.deliveryAttempts ?? 0}</bdi>
                        </div>
                      </div>
                      <span className={`po-status-pill po-status-pill--${demo.status === 'active' ? 'ok' : demo.status === 'held' ? 'warn' : 'neutral'}`}>
                        {demo.status}
                      </span>
                    </div>

                    {demo.seedItems && demo.seedItems.length > 0 && (
                      <div className="po-row-sub">
                        {t('Seeded data', 'البيانات المزروعة')}: {demo.seedItems.map(item => `${ar ? item.labelAr : item.labelEn} ${item.quantity}`).join(' · ')}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {demo.invitationId && !['sent', 'recovered'].includes(demo.deliveryStatus ?? '') && (
                        <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => void onCommand('set_demo_delivery', { invitation: demo.invitationId, status: 'sent', providerMessageId: `synthetic-${demo.invitationId}` }, '')}>
                          {t('Mark delivery sent', 'تسجيل التسليم')}
                        </button>
                      )}
                      {demo.status === 'active' && (
                        <button type="button" className="po-btn po-btn--sm" onClick={() => void openDemoPreview(demo)}>
                          {t('Preview', 'معاينة')}
                        </button>
                      )}
                      {demo.status === 'active' && (
                        <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => void onCommand('hold_demo', {}, demo.academyId, undefined, true)}>
                          {t('Hold demo', 'إيقاف مؤقت')}
                        </button>
                      )}
                      {demo.status === 'held' && canReactivate && (
                        <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => void onCommand('reactivate_demo', {}, demo.academyId, undefined, true)}>
                          {t('Reactivate', 'إعادة تفعيل')}
                        </button>
                      )}
                      {demo.status !== 'deleted' && (
                        <button type="button" className="po-btn po-btn--danger po-btn--sm" disabled={!allowed} onClick={() => void onCommand('delete_demo', {}, demo.academyId, undefined, true)}>
                          {t('Delete demo', 'حذف العرض')}
                        </button>
                      )}
                      {demo.status === 'active' && (
                        <button
                          type="button"
                          className="po-btn po-btn--primary po-btn--sm"
                          disabled={!allowed}
                          onClick={() => setConvertingDemoId(cur => cur === demo.academyId ? null : demo.academyId)}
                        >
                          {t('Convert to academy', 'تحويل لأكاديمية')}
                        </button>
                      )}
                    </div>

                    {demo.status === 'active' && convertingDemoId === demo.academyId && (
                      <DemoConversionFlow
                        locale={ar ? 'ar' : 'en'}
                        demoAcademyId={demo.academyId}
                        onConverted={id => { setConvertingDemoId(null); onConverted(id); }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="po-panel">
          <div className="po-panel-head">
            <div>
              <h2>{t('Commercial events', 'الأحداث التجارية')}</h2>
              <p>{t('Chronological platform audit trail.', 'سجل التدقيق التجاري المرتب زمنياً.')}</p>
            </div>
            <select
              className="po-select"
              style={{ width: 'auto', minInlineSize: 160 }}
              aria-label={t('Filter commercial events', 'تصفية الأحداث التجارية')}
              value={auditFilter}
              onChange={e => setAuditFilter(e.target.value)}
            >
              <option value="all">{t('All events', 'كل الأحداث')}</option>
              {eventTypes.map(ev => (
                <option key={ev} value={ev}>{auditLabels[ev] ?? ev}</option>
              ))}
            </select>
          </div>
          {filteredAudit.length === 0 ? (
            <div className="po-empty">{t('No commercial events recorded yet.', 'لا توجد أحداث تجارية مسجلة بعد.')}</div>
          ) : (
            <div className="po-list">
              {filteredAudit.map(ev => (
                <div key={ev.id} className="po-list-row">
                  <div style={{ minInlineSize: 0 }}>
                    <div className="po-row-title">{auditLabels[ev.event] ?? ev.event}</div>
                    <div className="po-row-sub"><bdi>{new Date(ev.at).toLocaleString()}</bdi></div>
                  </div>
                  <span className="po-status-pill po-status-pill--neutral"><bdi>{ev.operation.slice(0, 8)}</bdi></span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* RIGHT DRAWER: FICTIONAL DEMO PREVIEW */}
      <PlatformDrawer
        open={Boolean(previewDemo)}
        onClose={() => setPreviewDemo(null)}
        eyebrow={t('Fictional demo preview', 'معاينة العرض الافتراضي')}
        title={previewDemo?.name ?? ''}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close preview', 'إغلاق المعاينة')}
      >
        {previewState === 'loading' && (
          <div className="po-empty">{t('Loading demo preview…', 'جارٍ تحميل معاينة العرض…')}</div>
        )}
        {previewState === 'error' && (
          <div className="po-recovery">
            <span>{t('Demo preview could not be loaded.', 'تعذر تحميل معاينة العرض.')}</span>
            {previewDemo && <button type="button" className="po-btn po-btn--sm" onClick={() => void openDemoPreview(previewDemo)}>{t('Try again', 'حاول مجدداً')}</button>}
          </div>
        )}
        {previewState === 'ready' && previewData && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="po-kv-grid">
              <div className="po-kv"><div className="po-kv-label">{t('Players', 'اللاعبون')}</div><div className="po-kv-value"><bdi>{previewData.players?.length ?? 0}</bdi></div></div>
              <div className="po-kv"><div className="po-kv-label">{t('Classes', 'الحصص التدريبية')}</div><div className="po-kv-value"><bdi>{previewData.classes?.length ?? 0}</bdi></div></div>
              <div className="po-kv"><div className="po-kv-label">{t('Sessions', 'الجلسات')}</div><div className="po-kv-value"><bdi>{previewData.sessions?.length ?? 0}</bdi></div></div>
              <div className="po-kv"><div className="po-kv-label">{t('Staff', 'الموظفون')}</div><div className="po-kv-value"><bdi>{previewData.staff?.length ?? 0}</bdi></div></div>
            </div>
            {previewData.branch && (
              <div className="po-kv">
                <div className="po-kv-label">{t('Branch', 'الفرع')}</div>
                <div className="po-kv-value">{ar ? previewData.branch.ar : previewData.branch.en}</div>
              </div>
            )}
            {previewData.reports && (
              <div className="po-kv">
                <div className="po-kv-label">{t('Attendance snapshot', 'لقطة الحضور')}</div>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6, fontSize: 12.5 }}>
                  <span>{t('Roster', 'القائمة')}: <strong><bdi>{previewData.reports.roster}</bdi></strong></span>
                  <span>{t('Present', 'حاضر')}: <strong><bdi>{previewData.reports.present}</bdi></strong></span>
                  <span>{t('Absent', 'غائب')}: <strong><bdi>{previewData.reports.absent}</bdi></strong></span>
                  <span>{t('Late', 'متأخر')}: <strong><bdi>{previewData.reports.late}</bdi></strong></span>
                </div>
              </div>
            )}
            {previewDemo?.seedItems && previewDemo.seedItems.length > 0 && (
              <div className="po-kv">
                <div className="po-kv-label">{t('Seeded items', 'البيانات المزروعة')}</div>
                <div style={{ display: 'grid', gap: 6, marginTop: 8, fontSize: 12.5 }}>
                  {previewDemo.seedItems.map(item => (
                    <div key={item.type} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{ar ? item.labelAr : item.labelEn}</span>
                      <strong><bdi>{item.quantity}</bdi></strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </PlatformDrawer>
    </>
  );
}
