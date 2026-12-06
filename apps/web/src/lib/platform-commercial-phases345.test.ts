import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import { sendCommercialEmail } from './email';
import { buildBillingNoticeEmail, buildDemoVerificationEmail } from './emails/commercial-templates';
import { hashRecipientEmail, processDueBillingReminders } from './emails/commercial-reminders';
import { DATABASE_ORIGIN, GatewayError, gatewayRequest } from './onboarding-gateway';
import { buildPaymobPlanPayload, PAYMOB_BILLING_CYCLE_DAYS, verifyPaymobSubscriptionWebhook } from './payments/paymob';
import { createWhopCheckoutConfiguration, verifyWhopWebhook } from './payments/whop';
import { CommerceInputError, platformCommerceRequest } from './platform-commerce';

const ACADEMY_ID = '11111111-1111-4111-8111-111111111111';
const OPERATION_ID = '22222222-2222-4222-8222-222222222222';
const PLAN_VERSION_ID = '33333333-3333-4333-8333-333333333333';
const TOKEN_HASH = createHash('sha256').update('synthetic-verification-token').digest('hex');

const VALID_STAGING_EMAIL_ENV = {
  APP_ENV: 'staging',
  EMAIL_PROVIDER: 'resend',
  RESEND_API_KEY: 're_synthetic_test_key',
  EMAIL_FROM: 'AcademyOS Staging <notifications@notify.academy.nahr.dev>',
  EMAIL_REPLY_TO: 'support@nahr.dev',
  EMAIL_ALLOWED_RECIPIENTS: 'allowed@example.test',
};

test('Phase 3: buildDemoVerificationEmail formats EN (ltr) and AR (rtl) with HTML escaping', () => {
  const maliciousCode = `<script>alert("x&y'1")</script>`;

  const en = buildDemoVerificationEmail({ locale: 'en', code: maliciousCode, expiresMinutes: 15 });
  assert.match(en.html, /<html lang="en" dir="ltr">/);
  assert.equal(en.html.includes('<script>'), false);
  assert.match(en.html, /&lt;script&gt;alert\(&quot;x&amp;y&#39;1&quot;\)&lt;\/script&gt;/);
  assert.match(en.text, /15 minutes/);
  assert.ok(en.text.includes(maliciousCode));
  assert.ok(en.subject.length > 0);

  const ar = buildDemoVerificationEmail({ locale: 'ar', code: maliciousCode, expiresMinutes: 15 });
  assert.match(ar.html, /<html lang="ar" dir="rtl">/);
  assert.equal(ar.html.includes('<script>'), false);
  assert.match(ar.html, /&lt;script&gt;alert\(&quot;x&amp;y&#39;1&quot;\)&lt;\/script&gt;/);
  assert.match(ar.text, /15 دقيقة/);
  assert.ok(ar.text.includes(maliciousCode));
  assert.ok(ar.subject.length > 0);
});

test('Phase 3: buildBillingNoticeEmail renders all 4 kinds in EN and AR with HTML escaping', () => {
  const academyName = `Apex <Academy> & "Club" 'One'`;
  const amountFormatted = `1,000 <EGP> & "net"`;
  const dateLabel = `2027-01-15 <due> 'soon'`;

  const cases = [
    {
      kind: 'invoice_issued',
      enSubject: /New invoice issued/,
      arSubject: /فاتورة جديدة/,
      enText: /1,000 <EGP> & "net"/,
      arText: /1,000 <EGP> & "net"/,
    },
    {
      kind: 'settlement_confirmed',
      enSubject: /Payment confirmed/,
      arSubject: /تم اعتماد الدفع/,
      enText: /Paid through: 2027-01-15/,
      arText: /مدفوع حتى: 2027-01-15/,
    },
    {
      kind: 'coverage_expiring',
      enSubject: /Subscription coverage expiring soon/,
      arSubject: /تذكير بقرب انتهاء التغطية/,
      enText: /Paid coverage for/,
      arText: /تنتهي التغطية المدفوعة/,
    },
    {
      kind: 'invoice_due',
      enSubject: /Payment reminder/,
      arSubject: /تذكير بسداد الفاتورة/,
      enText: /open subscription invoice.*due on/i,
      arText: /تستحق فاتورة اشتراك/,
    },
    {
      kind: 'plan_change_acceptance',
      enSubject: /Action required: review plan change/,
      arSubject: /مطلوب موافقة على تغيير الخطة/,
      enText: /plan change has been proposed/i,
      arText: /تغيير مقترح لخطة/,
    },
  ] as const;

  for (const item of cases) {
    const en = buildBillingNoticeEmail({
      locale: 'en',
      kind: item.kind,
      academyName,
      amountFormatted,
      dateLabel,
    });
    assert.match(en.html, /<html lang="en" dir="ltr">/);
    assert.match(en.subject, item.enSubject);
    assert.match(en.text, item.enText);
    assert.equal(en.html.includes('<Academy>'), false);
    assert.equal(en.html.includes('<due>'), false);
    assert.match(en.html, /Apex &lt;Academy&gt; &amp; &quot;Club&quot; &#39;One&#39;/);

    const ar = buildBillingNoticeEmail({
      locale: 'ar',
      kind: item.kind,
      academyName,
      amountFormatted,
      dateLabel,
    });
    assert.match(ar.html, /<html lang="ar" dir="rtl">/);
    assert.match(ar.subject, item.arSubject);
    assert.match(ar.text, item.arText);
    assert.equal(ar.html.includes('<Academy>'), false);
    assert.match(ar.html, /Apex &lt;Academy&gt; &amp; &quot;Club&quot; &#39;One&#39;/);
  }
});

test('Phase 3: sendCommercialEmail enforces config and allowlist before calling transport', async () => {
  let called = 0;
  const unusedTransport: typeof fetch = async () => {
    called++;
    throw new Error('transport should not be called');
  };

  for (const badEnv of [
    {},
    { ...VALID_STAGING_EMAIL_ENV, APP_ENV: 'production' },
    { ...VALID_STAGING_EMAIL_ENV, RESEND_API_KEY: 'invalid-key' },
    { ...VALID_STAGING_EMAIL_ENV, EMAIL_ALLOWED_RECIPIENTS: '' },
  ]) {
    const result = await sendCommercialEmail(
      badEnv,
      {
        to: 'allowed@example.test',
        idempotencyKey: 'key-unconfigured',
        subject: 'Test',
        text: 'Body',
      },
      unusedTransport,
    );
    assert.deepEqual(result, { sent: false, reason: 'email_not_configured' });
  }

  const disallowed = await sendCommercialEmail(
    VALID_STAGING_EMAIL_ENV,
    {
      to: 'outside@example.test',
      idempotencyKey: 'key-disallowed',
      subject: 'Test',
      text: 'Body',
    },
    unusedTransport,
  );
  assert.deepEqual(disallowed, { sent: false, reason: 'recipient_not_allowlisted' });
  assert.equal(called, 0);

  const captured: Array<{ url: string; headers: Headers; body: Record<string, unknown> }> = [];
  const mockTransport: typeof fetch = async (url, init) => {
    captured.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return Response.json({ id: 'resend_msg_001' });
  };

  const sent = await sendCommercialEmail(
    VALID_STAGING_EMAIL_ENV,
    {
      to: '  ALLOWED@example.test  ',
      idempotencyKey: 'demo-verif-123',
      subject: 'Verify',
      text: 'Code: 123456',
      html: '<p>Code: 123456</p>',
    },
    mockTransport,
  );

  assert.deepEqual(sent, { sent: true, id: 'resend_msg_001' });
  assert.equal(captured.length, 1);
  assert.equal(captured[0].url, 'https://api.resend.com/emails');
  assert.equal(captured[0].headers.get('Authorization'), 'Bearer re_synthetic_test_key');
  assert.equal(captured[0].headers.get('Idempotency-Key'), 'demo-verif-123');
  assert.deepEqual(captured[0].body.to, ['allowed@example.test']);
  assert.equal(captured[0].body.html, '<p>Code: 123456</p>');
});

test('Phase 3: processDueBillingReminders sends allowlisted reminders, hashes recipients, and skips non-allowlisted recipients without logging', async () => {
  const logged: Array<{ academyId: string; templateKey: string; recipientHash: string; status: string; dedupeKey: string }> = [];
  const transport: typeof fetch = async () => Response.json({ id: 'resend_reminder_001' });

  const result = await processDueBillingReminders(
    [
      {
        academyId: ACADEMY_ID,
        academyName: 'Apex Club',
        templateKey: 'coverage_expiring',
        recipientEmail: 'ALLOWED@example.test',
        dedupeKey: `coverage_expiring:${ACADEMY_ID}:2026-12-10:7`,
        periodEnd: '2026-12-10',
        amountMinor: 150000,
      },
      {
        academyId: ACADEMY_ID,
        academyName: 'Apex Club',
        templateKey: 'invoice_due',
        recipientEmail: 'outside@example.test',
        dedupeKey: `invoice_due:inv-1:2026-12-08`,
        dueOn: '2026-12-08',
        amountMinor: 150000,
      },
    ],
    {
      env: VALID_STAGING_EMAIL_ENV,
      recordNotification: async entry => {
        logged.push({
          academyId: entry.academyId,
          templateKey: entry.templateKey,
          recipientHash: entry.recipientHash,
          status: entry.status,
          dedupeKey: entry.dedupeKey,
        });
      },
      transport,
    },
  );

  assert.deepEqual(result, { remindersChecked: 2, remindersSent: 1, remindersSkipped: 1 });
  assert.equal(logged.length, 1);
  assert.equal(logged[0].templateKey, 'coverage_expiring');
  assert.equal(logged[0].status, 'sent');
  assert.equal(logged[0].recipientHash, hashRecipientEmail('allowed@example.test'));
  assert.match(logged[0].recipientHash, /^[a-f0-9]{64}$/);
});

test('Phase 3: platformCommerceRequest validates demo_issue_verification, demo_confirm_verification, and convert_demo', () => {
  assert.deepEqual(
    platformCommerceRequest({
      action: 'demo_issue_verification',
      academy: ACADEMY_ID.toUpperCase(),
      operation: OPERATION_ID.toUpperCase(),
      purpose: 'demo_convert',
      email: '  Prospect@Example.Invalid  ',
      tokenHash: TOKEN_HASH,
    }),
    {
      rpc: 'x30_demo_issue_verification_v1',
      args: {
        p_demo_academy_id: ACADEMY_ID,
        p_purpose: 'demo_convert',
        p_email: 'prospect@example.invalid',
        p_token_hash: TOKEN_HASH,
        p_operation_id: OPERATION_ID,
      },
    },
  );

  assert.deepEqual(
    platformCommerceRequest({
      action: 'demo_confirm_verification',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      tokenHash: TOKEN_HASH,
    }),
    {
      rpc: 'x30_demo_confirm_verification_v1',
      args: {
        p_demo_academy_id: ACADEMY_ID,
        p_token_hash: TOKEN_HASH,
      },
    },
  );

  for (const language of ['en', 'ar'] as const) {
    assert.deepEqual(
      platformCommerceRequest({
        action: 'convert_demo',
        academy: ACADEMY_ID,
        operation: OPERATION_ID,
        tokenHash: TOKEN_HASH,
        academyName: '  Real Academy  ',
        language,
        sport: '  Football  ',
      }),
      {
        rpc: 'x30_convert_demo_v2',
        args: {
          p_demo_academy_id: ACADEMY_ID,
          p_token_hash: TOKEN_HASH,
          p_academy_name: 'Real Academy',
          p_language: language,
          p_sport: 'Football',
          p_operation_id: OPERATION_ID,
        },
      },
    );
  }

  for (const invalid of [
    {
      action: 'demo_issue_verification',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      purpose: 'demo_convert',
      email: 'prospect@example.invalid',
      tokenHash: 'short-hash',
    },
    {
      action: 'demo_issue_verification',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      purpose: 'demo_convert',
      email: 'prospect@example.invalid',
      tokenHash: TOKEN_HASH.toUpperCase(),
    },
    {
      action: 'demo_issue_verification',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      purpose: 'unknown_purpose',
      email: 'prospect@example.invalid',
      tokenHash: TOKEN_HASH,
    },
    {
      action: 'demo_issue_verification',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      purpose: 'demo_reauth',
      email: 'not-an-email',
      tokenHash: TOKEN_HASH,
    },
    {
      action: 'demo_confirm_verification',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      tokenHash: 'z'.repeat(64),
    },
    {
      action: 'convert_demo',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      tokenHash: 'bad-sha256',
      academyName: 'Real Academy',
      language: 'en',
      sport: 'Football',
    },
    {
      action: 'convert_demo',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      tokenHash: TOKEN_HASH,
      academyName: 'Real Academy',
      language: 'fr',
      sport: 'Football',
    },
    {
      action: 'convert_demo',
      academy: ACADEMY_ID,
      operation: OPERATION_ID,
      tokenHash: TOKEN_HASH,
      academyName: 'Real Academy',
      language: 'en',
      sport: 'Football',
      extra: true,
    },
  ]) {
    assert.throws(() => platformCommerceRequest(invalid), CommerceInputError);
  }
});

test('Phase 3: onboarding-gateway permits verification and convert_demo_v2 RPCs as mutating writes', () => {
  for (const rpc of [
    'x30_demo_issue_verification_v1',
    'x30_demo_confirm_verification_v1',
    'x30_convert_demo_v2',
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

test('Phase 4: buildPaymobPlanPayload locks 30-day frequency, omits retrial_days, and validates bounds', () => {
  assert.equal(PAYMOB_BILLING_CYCLE_DAYS, 30);
  const payload = buildPaymobPlanPayload({
    name: '  Monthly Pro EGP  ',
    amountCents: 100000,
    motoIntegrationId: 424242,
    webhookUrl: 'https://academy.nahr.dev/api/platform-commerce-webhook?provider=paymob',
  });

  assert.equal(payload.frequency, 30);
  assert.equal((payload as Record<string, unknown>).retrial_days, undefined);
  assert.equal('retrial_days' in payload, false);
  assert.deepEqual(payload, {
    frequency: 30,
    name: 'Monthly Pro EGP',
    amount_cents: 100000,
    integration: 424242,
    webhook_url: 'https://academy.nahr.dev/api/platform-commerce-webhook?provider=paymob',
    is_active: true,
    plan_type: 'rent',
  });

  for (const invalid of [
    { name: 'Plan', amountCents: 0, motoIntegrationId: 100, webhookUrl: 'https://example.test' },
    { name: 'Plan', amountCents: -500, motoIntegrationId: 100, webhookUrl: 'https://example.test' },
    { name: 'Plan', amountCents: 12.5, motoIntegrationId: 100, webhookUrl: 'https://example.test' },
    { name: 'Plan', amountCents: 1000, motoIntegrationId: 0, webhookUrl: 'https://example.test' },
    { name: 'Plan', amountCents: 1000, motoIntegrationId: -1, webhookUrl: 'https://example.test' },
    { name: 'Plan', amountCents: 1000, motoIntegrationId: 1.5, webhookUrl: 'https://example.test' },
  ]) {
    assert.throws(() => buildPaymobPlanPayload(invalid));
  }
});

test('Phase 4: verifyPaymobSubscriptionWebhook validates HMAC-SHA512 and rejects tampering or missing fields', () => {
  const secret = 'paymob_synthetic_hmac_secret_123456';
  const triggerType = 'successful_transaction';
  const subscriptionId = 987654;
  const hmac = createHmac('sha512', secret)
    .update(`${triggerType}${subscriptionId}`, 'utf8')
    .digest('hex');

  const rawBody = JSON.stringify({
    hmac,
    trigger_type: triggerType,
    paymob_request_id: 'req_paymob_001',
    subscription_data: {
      id: subscriptionId,
      updated_at: '2026-12-01T12:00:00Z',
    },
  });

  const verified = verifyPaymobSubscriptionWebhook(rawBody, secret, 'test');
  assert.deepEqual(verified, {
    provider: 'paymob',
    mode: 'test',
    externalEventId: 'req_paymob_001',
    eventType: 'successful_transaction',
    academyId: null,
    externalSubscriptionId: '987654',
    occurredAt: '2026-12-01T12:00:00Z',
    issuedBy: 'academyos_paymob',
    payloadSha256: createHash('sha256').update(rawBody, 'utf8').digest('hex'),
  });

  assert.throws(
    () => verifyPaymobSubscriptionWebhook(rawBody, 'wrong_secret_value_12345', 'test'),
    /invalid_signature/,
  );

  const tamperedBody = JSON.stringify({
    hmac: '0'.repeat(128),
    trigger_type: triggerType,
    subscription_data: { id: subscriptionId },
  });
  assert.throws(
    () => verifyPaymobSubscriptionWebhook(tamperedBody, secret, 'test'),
    /invalid_signature/,
  );

  for (const missing of [
    JSON.stringify({ trigger_type: triggerType, subscription_data: { id: subscriptionId } }),
    JSON.stringify({ hmac, subscription_data: { id: subscriptionId } }),
    JSON.stringify({ hmac, trigger_type: triggerType, subscription_data: {} }),
  ]) {
    assert.throws(
      () => verifyPaymobSubscriptionWebhook(missing, secret, 'test'),
      /missing_signature_fields/,
    );
  }

  assert.throws(() => verifyPaymobSubscriptionWebhook('{not-json', secret, 'test'), /invalid_json/);
});

test('Phase 5: verifyWhopWebhook validates Standard Webhooks signature, timestamp window, and academy metadata', () => {
  const rawSecretBytes = Buffer.from('0123456789abcdef0123456789abcdef', 'utf8');
  const secret = `whsec_${rawSecretBytes.toString('base64')}`;
  const nowSeconds = 1796136000;
  const webhookId = 'msg_whop_evt_100';
  const timestamp = String(nowSeconds - 30);

  const rawBody = JSON.stringify({
    type: 'payment.succeeded',
    data: {
      id: 'pay_12345',
      membership_id: 'mem_abc123',
      metadata: {
        academy_id: ACADEMY_ID.toUpperCase(),
      },
    },
  });

  const sigBase64 = createHmac('sha256', rawSecretBytes)
    .update(`${webhookId}.${timestamp}.${rawBody}`, 'utf8')
    .digest('base64');

  const verified = verifyWhopWebhook(
    rawBody,
    { id: webhookId, timestamp, signature: `v1,${sigBase64}` },
    secret,
    'test',
    nowSeconds,
  );

  assert.deepEqual(verified, {
    provider: 'whop',
    mode: 'test',
    externalEventId: webhookId,
    eventType: 'payment.succeeded',
    academyId: ACADEMY_ID,
    externalSubscriptionId: 'mem_abc123',
    occurredAt: new Date(Number(timestamp) * 1000).toISOString(),
    issuedBy: 'whop',
    payloadSha256: createHash('sha256').update(rawBody, 'utf8').digest('hex'),
  });

  // Expired timestamp (>300s)
  const expiredTs = String(nowSeconds - 301);
  const expiredSig = createHmac('sha256', rawSecretBytes)
    .update(`${webhookId}.${expiredTs}.${rawBody}`, 'utf8')
    .digest('base64');
  assert.throws(
    () =>
      verifyWhopWebhook(
        rawBody,
        { id: webhookId, timestamp: expiredTs, signature: `v1,${expiredSig}` },
        secret,
        'test',
        nowSeconds,
      ),
    /expired_signature_timestamp/,
  );

  // Wrong signature
  assert.throws(
    () =>
      verifyWhopWebhook(
        rawBody,
        { id: webhookId, timestamp, signature: `v1,${Buffer.from('tampered').toString('base64')}` },
        secret,
        'test',
        nowSeconds,
      ),
    /invalid_signature/,
  );

  // Missing headers
  assert.throws(
    () =>
      verifyWhopWebhook(
        rawBody,
        { id: null, timestamp, signature: `v1,${sigBase64}` },
        secret,
        'test',
        nowSeconds,
      ),
    /missing_signature_headers/,
  );

  // Whop native `ws_` 64-char hex secret (literal UTF-8 bytes, never base64-decoded) + nested v1 objects
  const wsSecret = `ws_${'9370b1a2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a94374076'}`;
  const v1NestedBody = JSON.stringify({
    type: 'payment.succeeded',
    data: {
      id: 'pay_nested_1',
      membership: { id: 'mem_nested_42' },
      checkout_configuration: {
        metadata: { academy_id: ACADEMY_ID },
      },
    },
  });
  const wsSig = createHmac('sha256', Buffer.from(wsSecret, 'utf8'))
    .update(`msg_ws_hex_1.${timestamp}.${v1NestedBody}`, 'utf8')
    .digest('base64');
  const verifiedWs = verifyWhopWebhook(
    v1NestedBody,
    { id: 'msg_ws_hex_1', timestamp, signature: `v1,${wsSig}` },
    wsSecret,
    'test',
    nowSeconds,
  );
  assert.equal(verifiedWs.academyId, ACADEMY_ID);
  assert.equal(verifiedWs.externalSubscriptionId, 'mem_nested_42');
});

test('Phase 5: createWhopCheckoutConfiguration selects sandbox on staging and binds academy_id metadata', async () => {
  const calls: Array<{ url: string; headers: Headers; body: Record<string, unknown> }> = [];
  const transport: typeof fetch = async (url, init) => {
    calls.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return Response.json({
      id: 'ch_whop_sess_001',
      purchase_url: 'https://sandbox.whop.com/checkout/ch_whop_sess_001',
    });
  };

  const result = await createWhopCheckoutConfiguration(
    { APP_ENV: 'staging', WHOP_API_KEY: 'whop_test_key' },
    {
      academyId: ACADEMY_ID,
      planVersionId: PLAN_VERSION_ID,
      externalPlanId: 'plan_whop_monthly',
      operationId: OPERATION_ID,
      returnUrl: 'https://academy.nahr.dev/owner/plan',
    },
    transport,
  );

  assert.deepEqual(result, {
    provider: 'whop',
    checkoutUrl: 'https://sandbox.whop.com/checkout/ch_whop_sess_001',
    externalSessionId: 'ch_whop_sess_001',
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://sandbox-api.whop.com/api/v1/checkout_configurations');
  assert.equal(calls[0].headers.get('Authorization'), 'Bearer whop_test_key');
  assert.deepEqual(calls[0].body, {
    variant_id: 'plan_whop_monthly',
    redirect_url: 'https://academy.nahr.dev/owner/plan',
    metadata: {
      academy_id: ACADEMY_ID,
      plan_version_id: PLAN_VERSION_ID,
      operation_id: OPERATION_ID,
      env: 'staging',
    },
  });

  await createWhopCheckoutConfiguration(
    { APP_ENV: 'production', WHOP_API_KEY: 'whop_live_key' },
    {
      academyId: ACADEMY_ID,
      planVersionId: PLAN_VERSION_ID,
      externalPlanId: 'plan_whop_monthly',
      operationId: OPERATION_ID,
      returnUrl: 'https://academy.nahr.dev/owner/plan',
    },
    transport,
  );
  assert.equal(calls[1].url, 'https://api.whop.com/api/v1/checkout_configurations');

  await assert.rejects(
    createWhopCheckoutConfiguration(
      { APP_ENV: 'staging' },
      {
        academyId: ACADEMY_ID,
        planVersionId: PLAN_VERSION_ID,
        externalPlanId: 'plan_whop_monthly',
        operationId: OPERATION_ID,
        returnUrl: 'https://academy.nahr.dev/owner/plan',
      },
      transport,
    ),
    /whop_not_configured/,
  );
});
