import assert from 'node:assert/strict';
import test from 'node:test';
import { recordCommercialTelemetry } from './commercial-observability';
import { DATABASE_ORIGIN, GatewayError, gatewayRequest } from './onboarding-gateway';
import { CommerceInputError, platformCommerceRequest } from './platform-commerce';
import { PrepaidInputError, prepaidRequest } from './platform-prepaid';

const ACADEMY_ID = '11111111-1111-4111-8111-111111111111';
const OPERATION_ID = '22222222-2222-4222-8222-222222222222';
const SETTLEMENT_ID = '33333333-3333-4333-8333-333333333333';
const INVOICE_ID = '44444444-4444-4444-8444-444444444444';

test('prepaidRequest validates prepaid_apply_credit payloads', () => {
  const valid = prepaidRequest({
    action: 'prepaid_apply_credit',
    academy: ACADEMY_ID.toUpperCase(),
    operation: OPERATION_ID.toUpperCase(),
    creditSettlementId: SETTLEMENT_ID.toUpperCase(),
    targetInvoiceId: INVOICE_ID.toUpperCase(),
    amount: 2300,
  });

  assert.deepEqual(valid, {
    rpc: 'x23_command_v1',
    args: {
      a: ACADEMY_ID,
      op: OPERATION_ID,
      act: 'prepaid_apply_credit',
      payload: {
        creditSettlementId: SETTLEMENT_ID,
        targetInvoiceId: INVOICE_ID,
        amount: 2300,
      },
    },
    image: undefined,
  });

  const base = {
    action: 'prepaid_apply_credit',
    academy: ACADEMY_ID,
    operation: OPERATION_ID,
    creditSettlementId: SETTLEMENT_ID,
    targetInvoiceId: INVOICE_ID,
    amount: 500,
  };

  for (const invalid of [
    { ...base, creditSettlementId: 'not-a-uuid' },
    { ...base, targetInvoiceId: '1234' },
    { ...base, academy: 'bad-uuid' },
    { ...base, operation: 'bad-uuid' },
    { ...base, amount: 0 },
    { ...base, amount: -100 },
    { ...base, amount: 12.5 },
    { ...base, extraKey: 'unexpected' },
  ]) {
    assert.throws(() => prepaidRequest(invalid), PrepaidInputError);
  }
});

test('prepaidRequest validates prepaid_record_refund payloads and source/id pairs', () => {
  const creditRefund = prepaidRequest({
    action: 'prepaid_record_refund',
    academy: ACADEMY_ID,
    operation: OPERATION_ID,
    sourceType: 'overpayment_credit',
    creditSettlementId: SETTLEMENT_ID,
    amount: 1200,
    method: 'instapay',
    reference: '  IPN-REF-100  ',
    reason: '  Overpayment returned to academy  ',
  });

  assert.deepEqual(creditRefund, {
    rpc: 'x23_command_v1',
    args: {
      a: ACADEMY_ID,
      op: OPERATION_ID,
      act: 'prepaid_record_refund',
      payload: {
        sourceType: 'overpayment_credit',
        creditSettlementId: SETTLEMENT_ID,
        invoiceId: null,
        amount: 1200,
        method: 'instapay',
        reference: 'IPN-REF-100',
        reason: 'Overpayment returned to academy',
      },
    },
    image: undefined,
  });

  const cancellationRefund = prepaidRequest({
    action: 'prepaid_record_refund',
    academy: ACADEMY_ID,
    operation: OPERATION_ID,
    sourceType: 'annual_cancellation',
    creditSettlementId: null,
    invoiceId: INVOICE_ID,
    amount: 50000,
    method: 'bank_transfer',
    reference: 'BANK-991',
    reason: 'Unused annual full months refund',
  });

  assert.deepEqual(cancellationRefund, {
    rpc: 'x23_command_v1',
    args: {
      a: ACADEMY_ID,
      op: OPERATION_ID,
      act: 'prepaid_record_refund',
      payload: {
        sourceType: 'annual_cancellation',
        creditSettlementId: null,
        invoiceId: INVOICE_ID,
        amount: 50000,
        method: 'bank_transfer',
        reference: 'BANK-991',
        reason: 'Unused annual full months refund',
      },
    },
    image: undefined,
  });

  const validOverpayment = {
    action: 'prepaid_record_refund',
    academy: ACADEMY_ID,
    operation: OPERATION_ID,
    sourceType: 'overpayment_credit',
    creditSettlementId: SETTLEMENT_ID,
    amount: 500,
    method: 'wallet',
    reference: 'WALLET-1',
    reason: 'Manual refund',
  };

  const validCancellation = {
    action: 'prepaid_record_refund',
    academy: ACADEMY_ID,
    operation: OPERATION_ID,
    sourceType: 'annual_cancellation',
    invoiceId: INVOICE_ID,
    amount: 500,
    method: 'wallet',
    reference: 'WALLET-2',
    reason: 'Annual cancellation',
  };

  for (const invalid of [
    // Mismatched sourceType and identifier pairs
    { ...validOverpayment, creditSettlementId: null, invoiceId: INVOICE_ID },
    { ...validOverpayment, invoiceId: INVOICE_ID },
    { ...validOverpayment, creditSettlementId: undefined },
    { ...validCancellation, invoiceId: null, creditSettlementId: SETTLEMENT_ID },
    { ...validCancellation, creditSettlementId: SETTLEMENT_ID },
    { ...validCancellation, invoiceId: undefined },
    { ...validCancellation, sourceType: 'goodwill', invoiceId: null },
    // Invalid method or empty reason
    { ...validOverpayment, method: 'cash' },
    { ...validOverpayment, method: 'card' },
    { ...validOverpayment, reason: '' },
    { ...validOverpayment, reason: '   ' },
    { ...validOverpayment, reference: '' },
    { ...validOverpayment, amount: 0 },
    { ...validOverpayment, extra: true },
  ]) {
    assert.throws(() => prepaidRequest(invalid), PrepaidInputError);
  }
});

test('platformCommerceRequest handles platform_finance_summary and owner_export_status', () => {
  assert.deepEqual(
    platformCommerceRequest({ action: 'platform_finance_summary' }),
    { rpc: 'x23_context_v1', args: { a: null, v: 'platform_finance_summary' } },
  );

  assert.deepEqual(
    platformCommerceRequest({ action: 'platform_finance_summary', academy: ACADEMY_ID.toUpperCase() }),
    { rpc: 'x23_context_v1', args: { a: ACADEMY_ID, v: 'platform_finance_summary' } },
  );

  assert.throws(
    () => platformCommerceRequest({ action: 'platform_finance_summary', academy: 'invalid' }),
    CommerceInputError,
  );
  assert.throws(
    () => platformCommerceRequest({ action: 'platform_finance_summary', extra: 1 }),
    CommerceInputError,
  );

  assert.deepEqual(
    platformCommerceRequest({ action: 'owner_export_status', academy: ACADEMY_ID }),
    { rpc: 'x23_context_v1', args: { a: ACADEMY_ID, v: 'owner_export_status' } },
  );

  assert.throws(
    () => platformCommerceRequest({ action: 'owner_export_status' }),
    CommerceInputError,
  );
  assert.throws(
    () => platformCommerceRequest({ action: 'owner_export_status', academy: ACADEMY_ID, extra: 1 }),
    CommerceInputError,
  );
});

test('platformCommerceRequest validates and deduplicates owner_request_export scopes', () => {
  const exported = platformCommerceRequest({
    action: 'owner_request_export',
    academy: ACADEMY_ID,
    operation: OPERATION_ID,
    scopes: ['players', 'billing', 'players', 'attendance', 'billing'],
  });

  assert.deepEqual(exported, {
    rpc: 'x23_command_v1',
    args: {
      a: ACADEMY_ID,
      op: OPERATION_ID,
      act: 'owner_request_export',
      payload: {
        scopes: ['players', 'billing', 'attendance'],
      },
    },
  });

  for (const invalid of [
    { action: 'owner_request_export', academy: ACADEMY_ID, operation: OPERATION_ID, scopes: [] },
    { action: 'owner_request_export', academy: ACADEMY_ID, operation: OPERATION_ID, scopes: ['players', 'unknown_scope'] },
    { action: 'owner_request_export', academy: ACADEMY_ID, operation: OPERATION_ID, scopes: 'players' },
    {
      action: 'owner_request_export',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      scopes: ['players', 'guardians', 'attendance', 'schedules', 'billing', 'staff', 'notes', 'media_manifest', 'players'],
    },
  ]) {
    assert.throws(() => platformCommerceRequest(invalid), CommerceInputError);
  }
});

test('platformCommerceRequest validates platform_advance_retention states and civil date', () => {
  for (const nextState of ['active', 'read_only', 'retention_window', 'archived', 'deleted'] as const) {
    assert.deepEqual(
      platformCommerceRequest({
        action: 'platform_advance_retention',
        academy: ACADEMY_ID,
        operation: OPERATION_ID,
        nextState,
        effectiveOn: '2026-12-15',
      }),
      {
        rpc: 'x23_command_v1',
        args: {
          a: ACADEMY_ID,
          op: OPERATION_ID,
          act: 'platform_advance_retention',
          payload: {
            nextState,
            effectiveOn: '2026-12-15',
          },
        },
      },
    );
  }

  for (const invalid of [
    {
      action: 'platform_advance_retention',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      nextState: 'suspended',
      effectiveOn: '2026-12-15',
    },
    {
      action: 'platform_advance_retention',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      nextState: 'read_only',
      effectiveOn: '2019-12-31',
    },
    {
      action: 'platform_advance_retention',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      nextState: 'read_only',
      effectiveOn: '2026-02-30',
    },
    {
      action: 'platform_advance_retention',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      nextState: 'read_only',
      effectiveOn: '2026-12-15',
      extra: 'no',
    },
  ]) {
    assert.throws(() => platformCommerceRequest(invalid), CommerceInputError);
  }
});

test('recordCommercialTelemetry never throws and sanitizes latency', () => {
  const warnings: string[] = [];
  const errors: string[] = [];
  const infos: string[] = [];
  const originalWarn = console.warn;
  const originalError = console.error;
  const originalInfo = console.info;
  const originalVerbose = process.env.COMMERCIAL_TELEMETRY_VERBOSE;

  console.warn = (msg?: unknown) => { warnings.push(String(msg)); };
  console.error = (msg?: unknown) => { errors.push(String(msg)); };
  console.info = (msg?: unknown) => { infos.push(String(msg)); };
  process.env.COMMERCIAL_TELEMETRY_VERBOSE = '1';

  try {
    assert.doesNotThrow(() => {
      recordCommercialTelemetry({
        route: 'platform-commerce',
        action: 'a'.repeat(100),
        academyId: ACADEMY_ID,
        operationId: OPERATION_ID,
        httpStatus: 200,
        latencyMs: -14.7,
      });
      recordCommercialTelemetry({
        route: 'platform-commerce',
        action: 'prepaid_apply_credit',
        httpStatus: 400,
        errorCode: 'invalid_input',
        latencyMs: 23.6,
      });
      recordCommercialTelemetry({
        route: 'platform-commerce-webhook',
        action: 'webhook',
        httpStatus: 503,
        errorCode: 'provider_not_configured',
        latencyMs: 4.2,
      });
    });
  } finally {
    console.warn = originalWarn;
    console.error = originalError;
    console.info = originalInfo;
    if (originalVerbose === undefined) delete process.env.COMMERCIAL_TELEMETRY_VERBOSE;
    else process.env.COMMERCIAL_TELEMETRY_VERBOSE = originalVerbose;
  }

  assert.equal(infos.length, 1);
  const infoPayload = JSON.parse(infos[0]);
  assert.equal(infoPayload.latencyMs, 0);
  assert.equal(infoPayload.action.length, 64);

  assert.equal(warnings.length, 1);
  const warnPayload = JSON.parse(warnings[0]);
  assert.equal(warnPayload.latencyMs, 24);
  assert.equal(warnPayload.academyId, null);

  assert.equal(errors.length, 1);
  assert.equal(JSON.parse(errors[0]).latencyMs, 4);
});

test('onboarding-gateway permits x30_commercial_audit as a read-only POST RPC', () => {
  assert.deepEqual(
    gatewayRequest(`${DATABASE_ORIGIN}/rest/v1/rpc/x30_commercial_audit`, {
      method: 'POST',
      body: JSON.stringify({ p_academy: null, p_before: null, p_action: null }),
    }),
    { target: 'POST:/rpc/x30_commercial_audit', mutating: false },
  );

  assert.throws(
    () => gatewayRequest(`${DATABASE_ORIGIN}/rest/v1/rpc/x30_commercial_audit`, { method: 'GET' }),
    GatewayError,
  );
});
