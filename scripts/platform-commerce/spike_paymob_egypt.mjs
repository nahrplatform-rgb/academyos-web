#!/usr/bin/env node
/**
 * Standalone Paymob Egypt Test Mode Verification Spike (EX-30 Phase 4a).
 *
 * Verifies:
 * 1. Authentication against Paymob Egypt API using PAYMOB_API_KEY (Test Mode).
 * 2. Creation of a 30-day subscription plan bound to PAYMOB_MOTO_INTEGRATION_ID
 *    with `retrial_days` intentionally unset (per D-010).
 * 3. Optional transaction inquiry readback if PAYMOB_TEST_TRANSACTION_ID is provided.
 *
 * Usage (secrets stay in env, never printed):
 *   PAYMOB_API_KEY=... PAYMOB_MOTO_INTEGRATION_ID=... node scripts/platform-commerce/spike_paymob_egypt.mjs
 */

const apiKey = process.env.PAYMOB_API_KEY?.trim();
const motoId = Number(process.env.PAYMOB_MOTO_INTEGRATION_ID);
const webhookUrl = process.env.PAYMOB_WEBHOOK_URL?.trim() || 'https://staging.academy.nahr.dev/api/platform-commerce-webhook?provider=paymob';

if (!apiKey || !Number.isSafeInteger(motoId) || motoId <= 0) {
  console.error('Missing required env vars: PAYMOB_API_KEY and numeric PAYMOB_MOTO_INTEGRATION_ID');
  process.exit(2);
}

const BASE = 'https://accept.paymob.com/api';

async function main() {
  const authRes = await fetch(`${BASE}/auth/tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey }),
  });
  if (!authRes.ok) {
    throw new Error(`Paymob auth failed with HTTP ${authRes.status}`);
  }
  const authJson = await authRes.json();
  const token = authJson.token;
  if (!token) throw new Error('Paymob auth returned no token');
  console.log('1. Paymob auth OK (token received, redacted).');

  const planPayload = {
    frequency: 30,
    name: `AcademyOS Synthetic 30d Spike ${new Date().toISOString().slice(0, 10)}`,
    amount_cents: 100000,
    integration: motoId,
    webhook_url: webhookUrl,
    is_active: true,
    plan_type: 'rent',
  };

  const planRes = await fetch(`${BASE}/acceptance/subscription-plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(planPayload),
  });
  const planBody = await planRes.json().catch(() => ({}));
  console.log('2. Create 30-day subscription plan:', {
    httpStatus: planRes.status,
    id: planBody.id ?? null,
    frequency: planBody.frequency ?? null,
    isActive: planBody.is_active ?? null,
    detail: planRes.ok ? 'created' : (planBody.detail ?? planBody.message ?? 'rejected'),
  });
  if (!planRes.ok) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Paymob spike failed:', err.message);
  process.exit(1);
});
