import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildFormulaSafeCsv,
  buildPrintableReportHtml,
  buildSubsystemInventory,
  chunkDateWindow,
  deriveChurnRiskReport,
  escapeCsvCell,
  monthsInRange,
  parsePrivacyRequest,
  parseReportsRequest,
  reconcileAttendanceExceptionsReport,
  reconcileEvaluationsReport,
  reconcileFamilyBillingReport,
  reconcileTrainerPayrollReport,
  resolveQuickRange,
  validateExportFilename,
  ReportsInputError,
} from './reports-privacy';

const ACADEMY_ID = '11111111-1111-4111-8111-111111111111';
const LINK_ID = '22222222-2222-4222-8222-222222222222';

describe('EX-26 Quick-Range Date Engine & Window Chunking', () => {
  it('resolves all quick ranges cleanly from an anchor day', () => {
    // 2026-12-25 is a Friday
    assert.deepEqual(resolveQuickRange('today', '2026-12-25'), {
      preset: 'today',
      from: '2026-12-25',
      to: '2026-12-25',
    });
    assert.deepEqual(resolveQuickRange('this_week', '2026-12-25'), {
      preset: 'this_week',
      from: '2026-12-21',
      to: '2026-12-27',
    });
    assert.deepEqual(resolveQuickRange('this_month', '2026-12-25'), {
      preset: 'this_month',
      from: '2026-12-01',
      to: '2026-12-31',
    });
    assert.deepEqual(resolveQuickRange('last_month', '2026-12-25'), {
      preset: 'last_month',
      from: '2026-11-01',
      to: '2026-11-30',
    });
    assert.deepEqual(resolveQuickRange('this_year', '2026-12-25'), {
      preset: 'this_year',
      from: '2026-01-01',
      to: '2026-12-31',
    });
  });

  it('rejects inverted or overly wide custom ranges', () => {
    assert.throws(() => resolveQuickRange('custom', '2026-12-25', '2026-12-20', '2026-12-10'), ReportsInputError);
    assert.throws(() => resolveQuickRange('custom', '2026-12-25', '2025-01-01', '2026-12-31'), ReportsInputError);
  });

  it('chunks a full year into contiguous <=41-day windows for x15_owner_calendar_v1', () => {
    const chunks = chunkDateWindow('2026-01-01', '2026-12-31', 41);
    assert.equal(chunks[0].first_date, '2026-01-01');
    assert.equal(chunks[chunks.length - 1].last_date, '2026-12-31');
    assert.equal(chunks.length, 9);
    for (let i = 1; i < chunks.length; i++) {
      assert.ok(chunks[i].first_date > chunks[i - 1].last_date);
    }
  });

  it('enumerates overlapping YYYY-MM months accurately across year boundary', () => {
    assert.deepEqual(monthsInRange('2025-11-15', '2026-02-03'), [
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });
});

describe('EX-26 Formula-Safe CSV & Printable Summary Builders', () => {
  it('neutralizes spreadsheet formula-leading characters including after whitespace', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
    assert.equal(escapeCsvCell('+cmd|"/c calc"!A0'), "\"'+cmd|\"\"/c calc\"\"!A0\"");
    assert.equal(escapeCsvCell('-2+3'), "'-2+3");
    assert.equal(escapeCsvCell('@evil'), "'@evil");
    assert.equal(escapeCsvCell('  =1+1'), "'  =1+1");
    assert.equal(escapeCsvCell('Normal Player, Jr.'), '"Normal Player, Jr."');
    assert.equal(escapeCsvCell(null), '');
  });

  it('produces UTF-8 BOM CSV with metadata comments and escaped rows', () => {
    const csv = buildFormulaSafeCsv(
      [
        { key: 'name', label: 'Player' },
        { key: 'note', label: 'Note' },
      ],
      [{ name: 'أحمد', note: '=HYPERLINK("http://x")' }],
      [['Report', 'Family Billing']],
    );
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('# Report,Family Billing'));
    assert.ok(csv.includes('أحمد,"\'=HYPERLINK(""http://x"")"'));
  });

  it('sanitizes export filenames against traversal and special chars', () => {
    assert.equal(validateExportFilename('../../etc/passwd', 'csv'), 'etc-passwd.csv');
    assert.equal(validateExportFilename('Family Billing 2026-12', 'json'), 'family-billing-2026-12.json');
  });

  it('escapes HTML and sets RTL dir for Arabic printable summaries', () => {
    const report = reconcileEvaluationsReport(
      [{ id: 'e1', name: '<script>alert(1)</script>', state: 'published', starts_at: '2026-12-10T10:00:00Z' }],
      { preset: 'this_month', from: '2026-12-01', to: '2026-12-31' },
      'Africa/Cairo',
      '2026-12-25T10:00:00Z',
      { complete: true, pagesFetched: 1, totalRecords: 1, truncated: false },
    );
    const html = buildPrintableReportHtml(
      report,
      'ar',
      [{ key: 'playerName', label: { en: 'Player', ar: 'اللاعب' } }],
      [{ label: { en: 'Total', ar: 'الإجمالي' }, value: '1' }],
    );
    assert.ok(html.includes('dir="rtl"'));
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  });
});

describe('EX-26 Authoritative Report Reconcilers (D13)', () => {
  const period = { preset: 'this_month' as const, from: '2026-12-01', to: '2026-12-31' };
  const comp = { complete: true, pagesFetched: 1, totalRecords: 2, truncated: false };

  it('reconciles family billing statements and keeps collectionRatePct null when billed=0', () => {
    const empty = reconcileFamilyBillingReport([], period, 'Africa/Cairo', '2026-12-25T10:00:00Z', {
      complete: true,
      pagesFetched: 1,
      totalRecords: 0,
      truncated: false,
    });
    assert.equal(empty.summary.collectionRatePct, null);

    const billing = reconcileFamilyBillingReport(
      [
        {
          linkId: LINK_ID,
          playerId: 'p1',
          playerName: 'Omar',
          payerName: 'Khaled',
          snapshot: '10',
          totals: { due: 50000, unapplied: 0, net: 50000 },
          items: [
            { seq: '1', id: 'b1', kind: 'bill', amount: 100000, date: '2026-12-02', due: '2026-12-10' },
            { seq: '2', id: 'r1', kind: 'receipt', amount: 50000, date: '2026-12-05' },
          ],
        },
      ],
      period,
      'Africa/Cairo',
      '2026-12-25T10:00:00Z',
      comp,
    );
    assert.equal(billing.summary.periodBilledMinor, 100000);
    assert.equal(billing.summary.periodReceiptsMinor, 50000);
    assert.equal(billing.summary.totalDueMinor, 50000);
    assert.equal(billing.summary.collectionRatePct, 50);
    assert.equal(billing.summary.overdueAccounts, 1);

    const attendance = reconcileAttendanceExceptionsReport(
      [
        {
          id: 'ev1',
          program: 'pr1',
          day: '2026-12-10',
          date: '2026-12-10',
          title: 'U12 Football',
          branch: 'Main',
          sport: 'Football',
          state: 'scheduled',
          published: true,
          capacity: 20,
          roster_count: 15,
          missing_register: true,
        },
        {
          id: 'ev2',
          program: 'pr1',
          day: '2026-12-12',
          date: '2026-12-12',
          title: 'U12 Draft',
          branch: 'Main',
          sport: 'Football',
          state: 'scheduled',
          published: false,
          capacity: 20,
          roster_count: 0,
          missing_register: false,
        },
      ],
      2,
      period,
      'Africa/Cairo',
      '2026-12-25T10:00:00Z',
      comp,
    );
    assert.equal(attendance.summary.missingRegisterCount, 1);
    assert.equal(attendance.summary.draftUnpublishedCount, 1);
    assert.equal(attendance.summary.seatUtilizationPct, 37.5);
    assert.equal(attendance.summary.openCorrectionsCount, 2);

    const churn = deriveChurnRiskReport(billing, attendance, period, 'Africa/Cairo', '2026-12-25T10:00:00Z');
    assert.equal(churn.summary.highRiskAccounts, 1);
    assert.equal(churn.summary.missingRegistersInPeriod, 1);
  });

  it('reconciles trainer payroll periods accurately', () => {
    const payroll = reconcileTrainerPayrollReport(
      [
        {
          month: '2026-12',
          staffCount: 4,
          runStatus: 'approved',
          totalMinor: 250000,
          approvedMinor: 250000,
          payableMinor: 100000,
          paidMinor: 150000,
          exceptionsCount: 1,
          linesCount: 12,
          runId: 'run-1',
        },
      ],
      period,
      'Africa/Cairo',
      '2026-12-25T10:00:00Z',
      comp,
    );
    assert.equal(payroll.summary.totalAccruedMinor, 250000);
    assert.equal(payroll.summary.totalPayableMinor, 100000);
    assert.equal(payroll.summary.totalPaidMinor, 150000);
    assert.equal(payroll.summary.totalExceptions, 1);
  });
});

describe('EX-26 Request Validators & Privacy Inventory', () => {
  it('validates /api/reports requests and rejects invalid inputs', () => {
    const parsed = parseReportsRequest({
      action: 'report_detail',
      academy: ACADEMY_ID,
      reportId: 'family_billing',
      preset: 'last_month',
      locale: 'ar',
    });
    assert.equal(parsed.action, 'report_detail');
    assert.equal(parsed.locale, 'ar');

    assert.throws(
      () => parseReportsRequest({ action: 'report_detail', academy: 'bad-id', reportId: 'family_billing' }),
      ReportsInputError,
    );
    assert.throws(
      () => parseReportsRequest({ action: 'report_detail', academy: ACADEMY_ID, reportId: 'unknown' }),
      ReportsInputError,
    );
  });

  it('validates /api/privacy requests and exposes complete 6-subsystem D-015 inventory', () => {
    const exp = parsePrivacyRequest({
      action: 'guardian_export',
      academy: ACADEMY_ID,
      link: LINK_ID,
      format: 'csv',
      locale: 'en',
    });
    assert.equal(exp.action, 'guardian_export');
    assert.throws(
      () =>
        parsePrivacyRequest({
          action: 'build_request_packet',
          academy: ACADEMY_ID,
          link: LINK_ID,
          kind: 'deletion_anonymization',
          note: 'bad\u0000char',
        }),
      ReportsInputError,
    );

    const inventory = buildSubsystemInventory();
    assert.equal(inventory.length, 6);
    assert.ok(inventory.some(s => s.id === 'encrypted_backups' && s.status === 'retention_exception'));
  });

  it('validates durable per-role EX-26 privacy request mutations and gateway classification', async () => {
    const { gatewayRequest } = await import('./onboarding-gateway');
    const OP_ID = '33333333-3333-4333-8333-333333333333';
    const REQ_ID = '44444444-4444-4444-8444-444444444444';

    const sub = parsePrivacyRequest({
      action: 'guardian_submit_request',
      academy: ACADEMY_ID,
      operation: OP_ID,
      link: LINK_ID,
      kind: 'deletion_anonymization',
      note: 'Please erase active records.',
    });
    assert.equal(sub.action, 'guardian_submit_request');

    const dec = parsePrivacyRequest({
      action: 'owner_decide_request',
      academy: ACADEMY_ID,
      operation: OP_ID,
      requestId: REQ_ID,
      version: 2,
      nextStatus: 'completed',
      decisionNote: 'All 6 subsystems verified.',
      policyBasis: 'egypt_pdpl_151_2020',
    });
    assert.equal(dec.action, 'owner_decide_request');

    const upd = parsePrivacyRequest({
      action: 'owner_update_subsystem',
      academy: ACADEMY_ID,
      operation: OP_ID,
      requestId: REQ_ID,
      subsystem: 'database_records',
      nextStatus: 'verified',
      evidenceNote: 'Anonymized player profile.',
    });
    assert.equal(upd.action, 'owner_update_subsystem');

    assert.throws(
      () =>
        parsePrivacyRequest({
          action: 'owner_update_subsystem',
          academy: ACADEMY_ID,
          operation: OP_ID,
          requestId: REQ_ID,
          subsystem: 'invalid_subsystem',
          nextStatus: 'verified',
        }),
      ReportsInputError,
    );

    assert.equal(
      gatewayRequest('https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/p26_list_v1', { method: 'POST' }).mutating,
      false,
    );
    assert.equal(
      gatewayRequest('https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/p26_submit_v1', { method: 'POST' }).mutating,
      true,
    );
    assert.equal(
      gatewayRequest('https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/p26_decide_v1', { method: 'POST' }).mutating,
      true,
    );
  });
});
