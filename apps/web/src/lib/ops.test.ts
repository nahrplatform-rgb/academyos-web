import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { opsRequest, OpsInputError } from './ops';
import { trainerRequest } from './trainers';
import { gatewayRequest } from './onboarding-gateway';

const A = 'c8a4045a-a636-4bad-86f3-68f2036666f6';
const OP = '11111111-1111-4111-8111-111111111111';
const INV = '22222222-2222-4222-8222-222222222222';

describe('Wave 2A Ops, Trainer Reactivation & Permissions', () => {
  it('validates readiness, trainer reactivate, and my-permissions requests', () => {
    const r = opsRequest({ action: 'readiness', academy: A });
    assert.equal(r.rpc, 'o2_readiness_v1');
    assert.equal(r.mutating, false);
    assert.throws(() => opsRequest({ action: 'unknown', academy: A }), OpsInputError);

    const react = trainerRequest({
      action: 'reactivate',
      academy: A,
      op: OP,
      invitation: INV,
      version: 2,
      reason: 'Coach returning for winter term',
    });
    assert.equal(react.rpc, 't4_reactivate_v1');
    assert.equal(react.mutating, true);

    const mp = trainerRequest({ action: 'my-permissions', academy: A });
    assert.equal(mp.rpc, 't4_my_permissions_v1');
    assert.equal(mp.mutating, false);
  });

  it('registers Wave 2A RPCs in onboarding-gateway with exact read/write classification', () => {
    for (const r of ['t4_my_permissions_v1', 'o2_readiness_v1']) {
      assert.equal(
        gatewayRequest(`https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/${r}`, { method: 'POST' }).mutating,
        false,
      );
    }
    assert.equal(
      gatewayRequest('https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/t4_reactivate_v1', { method: 'POST' }).mutating,
      true,
    );
  });
});
