import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { billingDeskRequest, BillingDeskInputError } from './billing-desk';
import { gatewayRequest } from './onboarding-gateway';

const A = '11111111-1111-4111-8111-111111111111';
const OP = '22222222-2222-4222-8222-222222222222';
const PLAYER = '33333333-3333-4333-8333-333333333333';
const PLAN = '44444444-4444-4444-8444-444444444444';
const SUB = '55555555-5555-4555-8555-555555555555';
const PROOF = '66666666-6666-4666-8666-666666666666';

describe('Wave 1 Billing Desk Validators & Gateway', () => {
  it('validates plan, offer, self-pay, subscription, freeze, and payment proof requests', () => {
    const plan = billingDeskRequest({
      action: 'save_plan',
      academy: A,
      op: OP,
      name: '8-Session Pack',
      kind: 'session_pack',
      amount: 80000,
      sessions: 8,
      active: true,
    });
    assert.equal(plan.rpc, 'b21_save_plan_v1');
    assert.equal(plan.args.p_sessions, 8);

    assert.throws(
      () =>
        billingDeskRequest({
          action: 'save_plan',
          academy: A,
          op: OP,
          name: 'Bad Pack',
          kind: 'session_pack',
          amount: 80000,
          active: true,
        }),
      BillingDeskInputError,
    );

    const offer = billingDeskRequest({
      action: 'save_offer',
      academy: A,
      op: OP,
      name: 'Sibling 15%',
      code: 'sib15',
      discount_type: 'percent',
      discount_value: 15,
      auto_sibling: true,
      active: true,
    });
    assert.equal(offer.args.p_code, 'SIB15');

    const sp = billingDeskRequest({ action: 'set_self_pay', academy: A, op: OP, player: PLAYER, enabled: true });
    assert.equal(sp.rpc, 'b21_set_self_pay_v1');

    const sub = billingDeskRequest({
      action: 'assign_subscription',
      academy: A,
      op: OP,
      player: PLAYER,
      plan: PLAN,
      payer_kind: 'self',
      starts_on: '2026-12-25',
    });
    assert.equal(sub.rpc, 'b21_assign_subscription_v1');

    const frz = billingDeskRequest({
      action: 'freeze_subscription',
      academy: A,
      op: OP,
      subscription: SUB,
      freeze: true,
      from: '2027-01-01',
      to: '2027-01-15',
      reason: 'School exams',
    });
    assert.equal(frz.rpc, 'b21_freeze_subscription_v1');

    const pr = billingDeskRequest({
      action: 'submit_proof',
      academy: A,
      op: OP,
      player: PLAYER,
      method: 'instapay',
      amount: 60000,
      reference: 'IPN-998877',
      note: 'December tuition',
    });
    assert.equal(pr.rpc, 'b21_submit_proof_v1');

    const rev = billingDeskRequest({
      action: 'review_proof',
      academy: A,
      op: OP,
      proof: PROOF,
      decision: 'approved',
      note: 'Verified in InstaPay',
    });
    assert.equal(rev.rpc, 'b21_review_proof_v1');
  });

  it('registers all 9 b21_* RPCs in onboarding-gateway', () => {
    for (const r of ['b21_desk_context_v1', 'b21_guardian_proofs_v1']) {
      assert.equal(gatewayRequest(`https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/${r}`, { method: 'POST' }).mutating, false);
    }
    for (const w of [
      'b21_save_plan_v1',
      'b21_save_offer_v1',
      'b21_set_self_pay_v1',
      'b21_assign_subscription_v1',
      'b21_freeze_subscription_v1',
      'b21_submit_proof_v1',
      'b21_review_proof_v1',
      'b21_save_payment_settings_v1',
      'b21_manage_subscription_v1',
      'b21_direct_entry_v1',
      'b21_bulk_renew_due_v1',
    ]) {
      assert.equal(gatewayRequest(`https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/${w}`, { method: 'POST' }).mutating, true);
    }

    const ps = billingDeskRequest({
      action: 'save_payment_settings',
      academy: A,
      op: OP,
      instapay_handle: 'academy@instapay',
      vodafone_cash: '01001234567',
      bank_iban: 'EG380019000500000000263180002',
    });
    assert.equal(ps.rpc, 'b21_save_payment_settings_v1');

    const ren = billingDeskRequest({
      action: 'manage_subscription',
      academy: A,
      op: OP,
      subscription: SUB,
      act: 'renew',
    });
    assert.equal(ren.rpc, 'b21_manage_subscription_v1');

    const dir = billingDeskRequest({
      action: 'direct_entry',
      academy: A,
      op: OP,
      player: PLAYER,
      kind: 'receipt',
      amount: 50000,
      method: 'instapay',
      reference: 'IPN-777',
    });
    assert.equal(dir.rpc, 'b21_direct_entry_v1');
  });
});

it('direct recovery wraps the original UUID and requires an explicit cancellation choice', () => {
  const academy = '10000000-0000-4000-8000-000000000001';
  const op = '10000000-0000-4000-8000-000000000002';
  const player = '10000000-0000-4000-8000-000000000003';
  assert.deepEqual(
    billingDeskRequest({ academy, action: 'direct_operation', op, cancel: false }),
    { rpc: 'b21_direct_operation_v1', args: { a: academy, op, p_cancel: false }, mutating: false },
  );
  assert.equal(billingDeskRequest({ academy, action: 'direct_operation', op, cancel: true }).mutating, true);
  assert.throws(() => billingDeskRequest({ academy, action: 'direct_operation', op }));
  const request = billingDeskRequest({ academy, action: 'direct_entry_checked', op, player, kind: 'receipt', amount: 100000 });
  assert.equal(request.rpc, 'b21_direct_entry_v2');
  assert.equal(request.args.op, op);
});
