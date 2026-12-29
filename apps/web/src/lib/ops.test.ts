import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { opsRequest, OpsInputError } from './ops';
import { trainerRequest } from './trainers';
import { gatewayRequest } from './onboarding-gateway';

const A = 'c8a4045a-a636-4bad-86f3-68f2036666f6';
const OP = '11111111-1111-4111-8111-111111111111';
const INV = '22222222-2222-4222-8222-222222222222';
const BRANCH = '33333333-3333-4333-8333-333333333333';
const FAC = '44444444-4444-4444-8444-444444444444';

describe('Wave 2A & 2B Ops, Branches, Pitches, Extra Sessions & Trainer Reactivation', () => {
  it('validates readiness, ops_context, save_branch, save_facility, save_extra_session, cancel_extra_session', () => {
    assert.equal(opsRequest({ action: 'readiness', academy: A }).rpc, 'o2_readiness_v1');
    assert.equal(opsRequest({ action: 'ops_context', academy: A, from: '2026-12-01', to: '2026-12-31' }).rpc, 'o2_ops_context_v1');
    assert.equal(opsRequest({ action: 'save_branch', academy: A, op: OP, name: 'Maadi Branch', address: 'Road 9' }).rpc, 'o2_save_branch_v1');
    assert.equal(opsRequest({ action: 'save_facility', academy: A, op: OP, branch: BRANCH, name: 'Pitch 1', sport: 'Football', capacity: 22 }).rpc, 'o2_save_facility_v1');
    assert.equal(
      opsRequest({
        action: 'save_extra_session',
        academy: A,
        op: OP,
        branch: BRANCH,
        facility: FAC,
        title: 'Friday Makeup',
        kind: 'makeup',
        day: '2026-12-26',
        start_time: '16:00',
        end_time: '17:30',
        payable: true,
      }).rpc,
      'o2_save_extra_session_v1',
    );
    assert.throws(
      () =>
        opsRequest({
          action: 'save_extra_session',
          academy: A,
          op: OP,
          branch: BRANCH,
          title: 'Bad time',
          kind: 'makeup',
          day: '2026-12-26',
          start_time: '18:00',
          end_time: '17:00',
        }),
      OpsInputError,
    );
    assert.equal(opsRequest({ action: 'cancel_extra_session', academy: A, op: OP, id: FAC }).rpc, 'o2_cancel_extra_session_v1');
    assert.throws(() => opsRequest({ action: 'unknown', academy: A }), OpsInputError);

    assert.equal(
      trainerRequest({ action: 'reactivate', academy: A, op: OP, invitation: INV, version: 2, reason: 'Returning' }).rpc,
      't4_reactivate_v1',
    );
    assert.equal(trainerRequest({ action: 'my-permissions', academy: A }).rpc, 't4_my_permissions_v1');
  });

  it('registers all Wave 2 RPCs in onboarding-gateway with exact read/write classification', () => {
    for (const r of ['t4_my_permissions_v1', 'o2_readiness_v1', 'o2_ops_context_v1']) {
      assert.equal(
        gatewayRequest(`https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/${r}`, { method: 'POST' }).mutating,
        false,
      );
    }
    for (const w of [
      't4_reactivate_v1',
      'o2_save_branch_v1',
      'o2_save_facility_v1',
      'o2_save_extra_session_v1',
      'o2_cancel_extra_session_v1',
    ]) {
      assert.equal(
        gatewayRequest(`https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/${w}`, { method: 'POST' }).mutating,
        true,
      );
    }
  });
});
