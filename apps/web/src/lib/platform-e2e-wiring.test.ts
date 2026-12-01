import assert from 'node:assert/strict';
import test from 'node:test';
import { DATABASE_ORIGIN, GatewayError, gatewayRequest } from './onboarding-gateway';
import { CommerceInputError, platformCommerceRequest } from './platform-commerce';

const ACADEMY_ID = '11111111-1111-4111-8111-111111111111';
const OPERATION_ID = '22222222-2222-4222-8222-222222222222';
const EXPORT_ID = '33333333-3333-4333-8333-333333333333';
const CATALOG_ID = '44444444-4444-4444-8444-444444444444';

test('E2E wiring: platformCommerceRequest validates owner_download_export', () => {
  const valid = platformCommerceRequest({
    action: 'owner_download_export',
    academy: ACADEMY_ID.toUpperCase(),
    operation: OPERATION_ID.toUpperCase(),
    exportId: EXPORT_ID.toUpperCase(),
  });

  assert.deepEqual(valid, {
    rpc: 'x30_build_export_payload_v1',
    args: {
      p_academy_id: ACADEMY_ID,
      p_export_id: EXPORT_ID,
    },
  });

  for (const invalid of [
    {
      action: 'owner_download_export',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      exportId: 'not-a-uuid',
    },
    {
      action: 'owner_download_export',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
    },
    {
      action: 'owner_download_export',
      operation: OPERATION_ID,
      exportId: EXPORT_ID,
    },
    {
      action: 'owner_download_export',
      academy: ACADEMY_ID,
      operation: 'bad-op',
      exportId: EXPORT_ID,
    },
    {
      action: 'owner_download_export',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      exportId: EXPORT_ID,
      extra: true,
    },
  ]) {
    assert.throws(() => platformCommerceRequest(invalid), CommerceInputError);
  }
});

test('E2E wiring: platformCommerceRequest validates catalog_set_provider_ids', () => {
  const mapped = platformCommerceRequest({
    action: 'catalog_set_provider_ids',
    operation: OPERATION_ID.toUpperCase(),
    catalogId: CATALOG_ID.toUpperCase(),
    paymobPlanId: 4242,
    whopPlanId: '  plan_whop_sandbox_01  ',
  });

  assert.deepEqual(mapped, {
    rpc: 'x30_set_catalog_provider_ids_v1',
    args: {
      p_catalog_id: CATALOG_ID,
      p_paymob_plan_id: 4242,
      p_whop_plan_id: 'plan_whop_sandbox_01',
      p_operation_id: OPERATION_ID,
    },
  });

  for (const nullable of [
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: null,
      whopPlanId: null,
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: '',
      whopPlanId: '',
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
    },
  ]) {
    assert.deepEqual(platformCommerceRequest(nullable), {
      rpc: 'x30_set_catalog_provider_ids_v1',
      args: {
        p_catalog_id: CATALOG_ID,
        p_paymob_plan_id: null,
        p_whop_plan_id: null,
        p_operation_id: OPERATION_ID,
      },
    });
  }

  for (const invalid of [
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: 'bad-catalog-id',
      paymobPlanId: 4242,
      whopPlanId: 'plan_whop_sandbox_01',
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: 0,
      whopPlanId: 'plan_whop_sandbox_01',
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: -10,
      whopPlanId: 'plan_whop_sandbox_01',
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: 12.5,
      whopPlanId: 'plan_whop_sandbox_01',
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: '4242',
      whopPlanId: 'plan_whop_sandbox_01',
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: 4242,
      whopPlanId: '   ',
    },
    {
      action: 'catalog_set_provider_ids',
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: 4242,
      whopPlanId: 'x'.repeat(121),
    },
    {
      action: 'catalog_set_provider_ids',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      catalogId: CATALOG_ID,
      paymobPlanId: 4242,
      whopPlanId: 'plan_whop_sandbox_01',
    },
  ]) {
    assert.throws(() => platformCommerceRequest(invalid), CommerceInputError);
  }
});

test('E2E wiring: onboarding-gateway permits export payload and catalog provider IDs RPCs as mutating writes', () => {
  for (const rpc of [
    'x30_build_export_payload_v1',
    'x30_set_catalog_provider_ids_v1',
  ]) {
    assert.deepEqual(
      gatewayRequest(`${DATABASE_ORIGIN}/rest/v1/rpc/${rpc}`, {
        method: 'POST',
        body: JSON.stringify({}),
      }),
      { target: `POST:/rpc/${rpc}`, mutating: true },
    );

    assert.throws(
      () => gatewayRequest(`${DATABASE_ORIGIN}/rest/v1/rpc/${rpc}`, { method: 'GET' }),
      GatewayError,
    );
  }
});
