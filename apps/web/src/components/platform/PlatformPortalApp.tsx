'use client';

import { afterCommit } from '../../lib/after-commit';
import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { CatalogSnapshot } from '../platform-commercial-catalog';
import {
  commercialDestination,
  commercialHash,
  paymentQueueFilterFromHash,
} from '../platform-owner-commercial-overview';
import PlatformDrawer from './PlatformDrawer';
import PlatformQuotaBar from './PlatformQuotaBar';
import OverviewView from './OverviewView';
import AcademiesView from './AcademiesView';
import PaymentReviewView from './PaymentReviewView';
import FinanceView from './FinanceView';
import CatalogView from './CatalogView';
import DemosAuditView from './DemosAuditView';
import AcademyBillingView from './AcademyBillingView';
import {
  buildStatusLabels,
  formatMoney,
  originalFromStorage,
  platformApi,
  PlatformFailure,
  statusTone,
  type AcademyEnrichment,
  type AcademyStatusFilter,
  type BenefitMigration,
  type BillingTab,
  type CompletionData,
  type DemoItem,
  type OriginalOperation,
  type PaymentQueueFilter,
  type PlanChangeContext,
  type PlatformContext,
  type PlatformDestination,
  type PlatformFinanceSummary,
  type PlatformOverviewData,
} from './types';

type Props = {
  locale: string;
  initialAcademy?: string;
  initialInvoice?: string;
  initialSelectedMode?: 'summary' | 'billing';
  initialCatalogKind?: 'plan' | 'addon';
  returnSection?: string;
  serverSubject?: string;
};

export default function PlatformPortalApp(props: Props) {
  const workspaceSubject = useWorkspaceSubject();
  const { isLoaded, user } = useUser();
  const subject = props.serverSubject ?? workspaceSubject ?? user?.id ?? null;
  const ar = props.locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const base = `/${props.locale}/platform/commerce`;
  const other = `/${ar ? 'en' : 'ar'}/platform/commerce`;

  if (!subject) {
    return !isLoaded ? (
      <SkeletonPage variant="table" delayMs={150} label={t('Loading platform portal…', 'جارٍ تحميل بوابة المنصة…')} />
    ) : (
      <div className="po-panel">
        <div className="po-panel-body">
          <p role="alert">{t('Please sign in to view the Platform Owner portal.', 'يرجى تسجيل الدخول لعرض بوابة مالك المنصة.')}</p>
          <div><Link className="po-btn po-btn--primary" href={`/${props.locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link></div>
        </div>
      </div>
    );
  }

  return <SignedInPlatformPortal {...props} subject={subject} />;
}

function SignedInPlatformPortal(props: Props & { subject: string }) {
  const { locale, subject } = props;
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const labels = buildStatusLabels(t);
  const { showToast } = useToast();

  const base = `/${locale}/platform/commerce`;
  const pendingKey = `academyos:platform-commerce:${subject}`;

  const [destination, setDestination] = useState<PlatformDestination>('overview');
  const [queueFilter, setQueueFilter] = useState<PaymentQueueFilter>('all');

  const [billingAcademyId, setBillingAcademyId] = useState<string | null>(
    props.initialAcademy && props.initialSelectedMode === 'billing' ? props.initialAcademy : null,
  );
  const [billingTab, setBillingTab] = useState<BillingTab>(props.initialInvoice ? 'invoices' : 'plan');
  const [billingInvoiceId, setBillingInvoiceId] = useState<string | undefined>(props.initialInvoice);
  const [drawerAcademyId, setDrawerAcademyId] = useState<string | null>(
    props.initialAcademy && props.initialSelectedMode === 'summary' ? props.initialAcademy : null,
  );

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AcademyStatusFilter>('all');

  const [context, setContext] = useState<PlatformContext | null>(null);
  const [overview, setOverview] = useState<PlatformOverviewData | null>(null);
  const [finance, setFinance] = useState<PlatformFinanceSummary | null>(null);
  const [financeState, setFinanceState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [financeAttempt, setFinanceAttempt] = useState(0);
  const [catalog, setCatalog] = useState<CatalogSnapshot | null>(null);
  const [demos, setDemos] = useState<DemoItem[]>([]);
  const [completion, setCompletion] = useState<CompletionData | null>(null);
  const [planChanges, setPlanChanges] = useState<PlanChangeContext | null>(null);
  const [benefitMigrations, setBenefitMigrations] = useState<BenefitMigration[]>([]);
  const [enrichments, setEnrichments] = useState<Record<string, AcademyEnrichment>>({});

  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<OriginalOperation | null>(null);
  const [refresh, setRefresh] = useState(0);

  // Sync URL hash -> destination (also exits billing view when sidebar destination is clicked)
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash;
      const params = new URLSearchParams(window.location.search);
      if (!params.get('academy')) {
        setBillingAcademyId(null);
        setDrawerAcademyId(null);
      }
      setDestination(commercialDestination(h));
      setQueueFilter(paymentQueueFilterFromHash(h));
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  // Load pending original operation recovery state
  useEffect(() => {
    return afterCommit(() => {
      try {
        setPending(originalFromStorage(pendingKey));
      } catch {
        setError('recovery');
      }
    });
  }, [pendingKey]);

  // Primary data load
  useEffect(() => {
    return afterCommit(() => {
      let live = true;
      setBusy(true);
      setError('');
      const activeAcademy = billingAcademyId ?? '';
      void (async () => {
        try {
          const ctx = await platformApi<PlatformContext>({ action: 'context', view: 'platform', ...(activeAcademy ? { academy: activeAcademy } : {}) });
          if (!live) return;
          setContext(ctx);
          if (ctx.role !== 'platform') {
            setError('denied');
            setBusy(false);
            return;
          }
          const [ov, cat, dms] = await Promise.all([
            !activeAcademy && ctx.platformOverviewAvailable ? platformApi<PlatformOverviewData>({ action: 'platform_overview' }).catch(() => null) : Promise.resolve(null),
            !activeAcademy && ctx.platformCatalogAvailable ? platformApi<CatalogSnapshot>({ action: 'platform_catalog' }).catch(() => null) : Promise.resolve(null),
            !activeAcademy ? platformApi<{ demos: DemoItem[] }>({ action: 'demo_context' }).catch(() => null) : Promise.resolve(null),
          ]);
          if (!live) return;
          if (ov) {
            setOverview(ov);
            window.dispatchEvent(new CustomEvent('academyos:po-badge', { detail: ov.pendingCount + ov.outstandingCount }));
          }
          if (cat) setCatalog(cat);
          if (dms && Array.isArray(dms.demos)) setDemos(dms.demos);

          if (activeAcademy) {
            const [comp, pc, bm] = await Promise.all([
              platformApi<CompletionData>({ action: 'commercial_completion_context', academy: activeAcademy }).catch(() => null),
              platformApi<PlanChangeContext>({ action: 'plan_change_context', academy: activeAcademy }).catch(() => null),
              platformApi<BenefitMigration[]>({ action: 'benefit_migration_list', academy: activeAcademy, operation: crypto.randomUUID() }).catch(() => []),
            ]);
            if (!live) return;
            setCompletion(comp);
            setPlanChanges(pc);
            setBenefitMigrations(Array.isArray(bm) ? bm : []);
          } else {
            setCompletion(null);
            setPlanChanges(null);
            setBenefitMigrations([]);
          }
        } catch (err) {
          if (!live) return;
          setError(err instanceof PlatformFailure ? err.code : 'unavailable');
        } finally {
          if (live) setBusy(false);
        }
      })();
      return () => { live = false; };
    });
  }, [billingAcademyId, refresh]);

  // Finance summary load
  useEffect(() => {
    return afterCommit(() => {
      let live = true;
      setFinanceState('loading');
      void platformApi<PlatformFinanceSummary>({ action: 'platform_finance_summary' }).then(
        result => {
          if (!live) return;
          if (!result || !result.mrr) { setFinanceState('failed'); return; }
          setFinance(result);
          setFinanceState('ready');
        },
        () => { if (live) setFinanceState('failed'); },
      );
      return () => { live = false; };
    });
  }, [refresh, financeAttempt]);

  // Lazy per-academy enrichment for live prices, due dates & quotas across visible rows
  useEffect(() => {
    if (!overview || overview.customers.length === 0) return;
    let live = true;
    const missing = overview.customers.slice(0, 12).filter(c => !enrichments[c.id]);
    if (missing.length === 0) return;
    void Promise.all(
      missing.map(async c => {
        try {
          const detail = await platformApi<PlatformContext>({ action: 'context', view: 'platform', academy: c.id });
          return [c.id, {
            monthlyPrice: detail.subscription?.price ?? null,
            dueOn: detail.subscription?.due ?? null,
            periodEnd: detail.subscription?.periodEnd ?? null,
            status: detail.subscription?.status ?? detail.commercialStatus?.state ?? null,
            planVersion: detail.subscription?.planVersion ?? null,
            balance: detail.invoice?.balance ?? null,
            nextAction: detail.commercialStatus?.nextAction ?? null,
            paidThrough: detail.commercialStatus?.paidThrough ?? null,
            capacity: detail.capacity ?? null,
          } satisfies AcademyEnrichment] as const;
        } catch {
          return null;
        }
      }),
    ).then(results => {
      if (!live) return;
      const next: Record<string, AcademyEnrichment> = {};
      for (const entry of results) {
        if (entry) next[entry[0]] = entry[1];
      }
      if (Object.keys(next).length > 0) {
        setEnrichments(prev => ({ ...prev, ...next }));
      }
    });
    return () => { live = false; };
  }, [overview, enrichments]);

  const navigateTo = useCallback((dest: PlatformDestination) => {
    setBillingAcademyId(null);
    setDrawerAcademyId(null);
    setDestination(dest);
    window.history.pushState(null, '', `${base}${commercialHash(dest)}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, [base]);

  const openBilling = useCallback((id: string, tab: BillingTab = 'plan', invoiceId?: string) => {
    setDrawerAcademyId(null);
    setBillingAcademyId(id);
    setBillingTab(tab);
    setBillingInvoiceId(invoiceId);
    const params = new URLSearchParams({ academy: id, view: 'billing' });
    if (invoiceId) params.set('invoice', invoiceId);
    window.history.pushState(null, '', `${base}?${params.toString()}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, [base]);

  const command = useCallback(async (
    action: string,
    extra: Record<string, unknown> = {},
    scope = billingAcademyId ?? '',
    explicitOperation?: string,
    demo?: boolean,
  ): Promise<boolean> => {
    const operation = explicitOperation ?? crypto.randomUUID();
    const record: OriginalOperation = { operation, ...(scope ? { academy: scope } : {}), ...(demo ? { demo: true } : {}) };
    try {
      sessionStorage.setItem(pendingKey, JSON.stringify(record));
      setPending(record);
      await platformApi({ action, operation, ...(scope ? { academy: scope } : {}), ...extra });
      sessionStorage.removeItem(pendingKey);
      setPending(null);
      setEnrichments({});
      setRefresh(v => v + 1);
      showToast(t('Saved.', 'تم الحفظ.'), 'success');
      return true;
    } catch (err) {
      const code = err instanceof PlatformFailure ? err.code : 'unavailable';
      showToast(code === 'denied' ? t('Permission denied.', 'لا توجد صلاحية.') : t('Action did not confirm — check original operation before retrying.', 'لم يتأكد الإجراء — تحقق من العملية الأصلية قبل إعادة المحاولة.'), 'error');
      return false;
    }
  }, [billingAcademyId, pendingKey, showToast, t]);

  const reconcilePending = useCallback(async () => {
    if (!pending) return;
    try {
      await platformApi({ action: 'operation', operation: pending.operation, ...(pending.academy ? { academy: pending.academy } : {}) });
      sessionStorage.removeItem(pendingKey);
      setPending(null);
      setRefresh(v => v + 1);
      showToast(t('Original operation reconciled.', 'تم التحقق من العملية الأصلية.'), 'success');
    } catch {
      showToast(t('Still checking original operation — do not create a duplicate.', 'لا يزال التحقق جارياً — لا تنشئ عملية مكررة.'), 'error');
    }
  }, [pending, pendingKey, showToast, t]);

  const allowed = !busy && !pending;
  const drawerCustomer = drawerAcademyId ? overview?.customers.find(c => c.id === drawerAcademyId) ?? null : null;
  const drawerEnriched = drawerAcademyId ? enrichments[drawerAcademyId] ?? null : null;
  const billingAcademyName = context?.academies.find(a => a.id === billingAcademyId)?.name
    ?? overview?.customers.find(c => c.id === billingAcademyId)?.name
    ?? t('Selected academy', 'الأكاديمية المحددة');

  return (
    <>
      <div className="po-app">
        {pending && (
          <div className="po-recovery" role="alert">
            <div>
              <strong>{t('Check the original operation', 'التحقق من العملية الأصلية')}</strong>
              <div style={{ fontSize: 12.5 }}>
                {t('Do not create a replacement. Original reference:', 'لا تنشئ طلباً بديلاً. المرجع الأصلي:')} <bdi>{pending.operation}</bdi>
              </div>
            </div>
            <button className="po-btn po-btn--primary po-btn--sm" type="button" onClick={() => void reconcilePending()}>
              {t('Check original operation', 'التحقق من العملية الأصلية')}
            </button>
          </div>
        )}

        {error === 'denied' && (
          <div className="po-panel">
            <div className="po-panel-body">
              <p role="alert">{t('You do not have Platform Owner access for this workspace.', 'ليس لديك صلاحية مالك المنصة لهذه المساحة.')}</p>
            </div>
          </div>
        )}

        {error && error !== 'denied' && (
          <div className="po-recovery" role="alert">
            <span>{t('Commercial data could not be loaded right now.', 'تعذر تحميل البيانات التجارية الآن.')}</span>
            <button className="po-btn po-btn--sm" type="button" onClick={() => setRefresh(v => v + 1)}>{t('Try again', 'حاول مجدداً')}</button>
          </div>
        )}

        {busy && !overview && !context && (
          <SkeletonPage variant="table" delayMs={100} label={t('Loading Platform Owner portal…', 'جارٍ تحميل بوابة مالك المنصة…')} />
        )}

        {!error && billingAcademyId && context && (
          <AcademyBillingView
            locale={locale}
            t={t}
            labels={labels}
            academyId={billingAcademyId}
            academyName={billingAcademyName}
            context={context}
            completion={completion}
            planChanges={planChanges}
            benefitMigrations={benefitMigrations}
            initialInvoice={billingInvoiceId}
            tab={billingTab}
            onTabChange={setBillingTab}
            allowed={allowed}
            refresh={refresh}
            onSelectAcademy={id => openBilling(id, billingTab)}
            onBack={() => navigateTo('academies')}
            onCommand={command}
          />
        )}

        {!error && !billingAcademyId && overview && destination === 'overview' && (
          <div id="commercial-overview" style={{ display: 'grid', gap: 20 }}>
          <OverviewView
            locale={locale}
            t={t}
            labels={labels}
            overview={overview}
            finance={finance}
            financeState={financeState}
            onRetryFinance={() => setFinanceAttempt(v => v + 1)}
            enrichments={enrichments}
            query={query}
            onQueryChange={setQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            selectedId={drawerAcademyId}
            onInspectAcademy={setDrawerAcademyId}
            onOpenBilling={(id, tab, inv) => openBilling(id, tab ?? 'plan', inv)}
            onNavigate={navigateTo}
          />
          </div>
        )}

        {!error && !billingAcademyId && overview && destination === 'academies' && (
          <div id="commercial-academies" style={{ display: 'grid', gap: 20 }}>
          <AcademiesView
            locale={locale}
            t={t}
            labels={labels}
            overview={overview}
            enrichments={enrichments}
            query={query}
            onQueryChange={setQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            selectedId={drawerAcademyId}
            onInspectAcademy={setDrawerAcademyId}
            onOpenBilling={id => openBilling(id, 'plan')}
          />
          </div>
        )}

        {!error && !billingAcademyId && overview && destination === 'payment-review' && (
          <div id="commercial-payment-review" style={{ display: 'grid', gap: 20 }}>
          <PaymentReviewView
            t={t}
            overview={overview}
            queueFilter={queueFilter}
            onQueueFilterChange={setQueueFilter}
            onOpenBilling={(id, inv) => openBilling(id, 'invoices', inv)}
            onBackOverview={() => navigateTo('overview')}
          />
          </div>
        )}

        {!error && !billingAcademyId && destination === 'finance' && (
          <div id="commercial-finance" style={{ display: 'grid', gap: 20 }}>
          <FinanceView
            t={t}
            finance={finance}
            financeState={financeState}
            onRetry={() => setFinanceAttempt(v => v + 1)}
          />
          </div>
        )}

        {!error && !billingAcademyId && destination === 'catalog' && catalog && (
          <div id="commercial-catalog" style={{ display: 'grid', gap: 20 }}>
          <CatalogView
            ar={ar}
            t={t}
            data={catalog}
            allowed={allowed}
            initialKind={props.initialCatalogKind}
            onRun={(action, body) => command(action, body, '')}
          />
          </div>
        )}

        {!error && !billingAcademyId && destination === 'demos-audit' && (
          <div id="commercial-demos-audit" style={{ display: 'grid', gap: 20 }}>
          <DemosAuditView
            ar={ar}
            t={t}
            demos={demos}
            audit={overview?.audit ?? []}
            allowed={allowed}
            canReactivate={Boolean(context?.launchSettingsAvailable)}
            onCommand={command}
            onConverted={id => openBilling(id, 'plan')}
          />
          </div>
        )}
      </div>

      {/* UNIVERSAL RIGHT-SIDE ACADEMY INSPECTOR DRAWER */}
      <PlatformDrawer
        open={Boolean(drawerCustomer)}
        onClose={() => setDrawerAcademyId(null)}
        eyebrow={t('Academy inspector', 'معاينة الأكاديمية')}
        title={drawerCustomer?.name ?? ''}
        subtitle={drawerCustomer?.planVersion !== null && drawerCustomer?.planVersion !== undefined
          ? `${t('Agreed offer version', 'إصدار العرض المعتمد')} ${drawerCustomer.planVersion}`
          : t('No commercial plan assigned', 'لا توجد خطة تجارية')}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close inspector', 'إغلاق المعاينة')}
        footer={drawerCustomer ? (
          <button type="button" className="po-btn po-btn--primary" style={{ width: '100%' }} onClick={() => openBilling(drawerCustomer.id, 'plan')}>
            {t('Open full billing workspace →', 'فتح مساحة الفوترة الكاملة ←')}
          </button>
        ) : undefined}
      >
        {drawerCustomer && (
          <>
            <div>
              <span className={`po-status-pill po-status-pill--${statusTone(drawerCustomer.status ?? drawerEnriched?.status)}`}>
                {(drawerCustomer.status ?? drawerEnriched?.status)
                  ? (labels[(drawerCustomer.status ?? drawerEnriched?.status)!] ?? (drawerCustomer.status ?? drawerEnriched?.status))
                  : t('Unassigned', 'غير معيّن')}
              </span>
            </div>

            <div className="po-kv-grid">
              <div className="po-kv">
                <div className="po-kv-label">{t('Monthly price', 'السعر الشهري')}</div>
                <div className="po-kv-value">
                  {(drawerCustomer.monthlyPrice ?? drawerEnriched?.monthlyPrice) != null
                    ? <bdi>{formatMoney((drawerCustomer.monthlyPrice ?? drawerEnriched?.monthlyPrice)!)}</bdi>
                    : '—'}
                </div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Invoice balance', 'رصيد الفاتورة')}</div>
                <div className="po-kv-value">
                  {drawerEnriched?.balance != null ? <bdi>{formatMoney(drawerEnriched.balance)}</bdi> : '—'}
                </div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Due date', 'الاستحقاق')}</div>
                <div className="po-kv-value"><bdi>{drawerCustomer.dueOn ?? drawerEnriched?.dueOn ?? '—'}</bdi></div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Paid through', 'مدفوع حتى')}</div>
                <div className="po-kv-value"><bdi>{drawerEnriched?.paidThrough ?? drawerCustomer.periodEnd ?? '—'}</bdi></div>
              </div>
            </div>

            <div className="po-kv" style={{ display: 'grid', gap: 10 }}>
              <div className="po-kv-label">{t('Quotas at a glance', 'الحصص بنظرة سريعة')}</div>
              {drawerEnriched?.capacity ? (
                (['player', 'branch', 'program', 'staff'] as const).map(key => {
                  const r = drawerEnriched.capacity!.resources[key];
                  const quotaLabel = {
                    player: t('Players', 'اللاعبون'),
                    branch: t('Branches', 'الفروع'),
                    program: t('Programs', 'البرامج'),
                    staff: t('Staff', 'الموظفون'),
                  }[key];
                  return (
                    <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontSize: 12.5, color: 'var(--po-muted)' }}>{quotaLabel}</span>
                      <PlatformQuotaBar used={r.used} limit={r.effective ?? r.base} label={quotaLabel} unlimitedLabel={t('No cap', 'بلا حد')} />
                    </div>
                  );
                })
              ) : (
                <span style={{ fontSize: 12.5, color: 'var(--po-muted)' }}>{t('Loading quotas…', 'جارٍ تحميل الحصص…')}</span>
              )}
            </div>

            {drawerEnriched?.nextAction && (
              <div className="po-kv">
                <div className="po-kv-label">{t('Next step', 'الخطوة التالية')}</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>{drawerEnriched.nextAction}</div>
              </div>
            )}
          </>
        )}
      </PlatformDrawer>
    </>
  );
}
