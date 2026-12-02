import { isCivilDay } from './experience-format';
import { uuidPattern } from './onboarding';

export class CommerceInputError extends Error {}

function uuid(value: unknown) {
  if (typeof value !== 'string' || !uuidPattern.test(value)) throw new CommerceInputError();
  return value.toLowerCase();
}

function text(value: unknown, max: number) {
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u001f\u007f]/.test(value) || !value.trim())
    throw new CommerceInputError();
  return value.trim();
}

function positiveInteger(value: unknown, max: number) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > max)
    throw new CommerceInputError();
  return value;
}

export function platformCommerceRequest(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new CommerceInputError();
  const request = input as Record<string, unknown>;
  const common = ['action', 'academy'];
  const command = [...common, 'operation'];
  function allow(fields: string[], extra: string[] = []) {
    if (Object.keys(request).some(key => !fields.includes(key) && !extra.includes(key))) throw new CommerceInputError();
  }

  const a = request.academy === undefined ? null : uuid(request.academy);
  if (request.action === 'context') {
    allow(common, ['view']);
    if (request.view !== 'platform' && (request.view !== 'owner' || !a)) throw new CommerceInputError();
    return { rpc: 'x23_context_v1', args: { a, v: request.view } };
  }
  if (request.action === 'platform_overview' || request.action === 'platform_catalog') {
    allow(['action']);
    return { rpc: 'x23_context_v1', args: { a: null, v: request.action } };
  }

  if (request.action === 'demo_context') {
    allow(['action']);
    return { rpc: 'x30_demo_context', args: {} };
  }
  if (request.action === 'demo_preview') {
    allow(common);
    if (!a) throw new CommerceInputError();
    return { rpc: 'x23_context_v1', args: { a, v: 'demo_preview' } };
  }
  if (request.action === 'plan_change_context') {
    allow(['action', 'academy']);
    if (!a) throw new CommerceInputError();
    return { rpc: 'x30_plan_change_context', args: { p_academy_id: a } };
  }
  if (request.action === 'benefit_migration_list') {
    allow(['action', 'academy', 'operation']);
    if (!a) throw new CommerceInputError();
    return { rpc: 'x30_benefit_migration_context', args: { p_academy_id: a } };
  }
  if (request.action === 'commercial_completion_context') {
    allow(['action', 'academy']);
    if (!a) throw new CommerceInputError();
    return { rpc: 'x30_commercial_completion_context', args: { p_academy_id: a } };
  }
  if (request.action === 'owner_settings_context' || request.action === 'platform_receivables' || request.action === 'owner_export_status') {
    allow(common);
    if (!a) throw new CommerceInputError();
    return { rpc: 'x23_context_v1', args: { a, v: request.action === 'owner_settings_context' ? 'owner_settings' : request.action } };
  }
  if (request.action === 'platform_finance_summary') {
    allow(['action', 'academy']);
    return { rpc: 'x23_context_v1', args: { a, v: 'platform_finance_summary' } };
  }
  if (request.action === 'commercial_audit') {
    allow(['action', 'academy', 'before', 'filter']);
    if (request.before !== undefined && (typeof request.before !== 'number' || !Number.isSafeInteger(request.before) || request.before < 1))
      throw new CommerceInputError();
    if (request.filter !== undefined && (typeof request.filter !== 'string' || !/^[a-z0-9_.]{1,80}$/.test(request.filter)))
      throw new CommerceInputError();
    return { rpc: 'x30_commercial_audit', args: {
      p_academy: request.academy === undefined ? null : uuid(request.academy),
      p_before: request.before ?? null, p_action: request.filter ?? null,
    } };
  }

  const op = uuid(request.operation);
  const act = typeof request.action === 'string' ? request.action : '';
  if (act === 'operation') {
    allow(command);
    return { rpc: 'x23_operation_v1', args: { a, op } };
  }
  if (act === 'catalog_save' || act === 'catalog_publish' || act === 'catalog_retire') {
    if (a !== null) throw new CommerceInputError();
    const fields = ['id', 'revision'];
    const item = request.id === undefined && request.revision === undefined && act === 'catalog_save' ? {}
      : { id: uuid(request.id), revision: positiveInteger(request.revision, 2147483647) };
    if (act !== 'catalog_save') {
      allow(['action', 'operation', ...fields]);
      return { rpc: 'x23_command_v1', args: { a: null, op, act, payload: item } };
    }
    allow(['action', 'operation', ...fields, 'kind', 'family', 'name', 'price', 'programLimit',
      'storageBytes', 'playerLimit', 'branchLimit', 'staffLimit', 'unit', 'eligibleFrom', 'effectiveOn']);
    if (request.kind !== 'plan' && request.kind !== 'addon') throw new CommerceInputError();
    const family = text(request.family, 40);
    if (!/^[a-z][a-z0-9_]*$/.test(family) || !isCivilDay(request.effectiveOn)
        || request.effectiveOn < '2020-01-01' || request.effectiveOn > '9998-12-31') throw new CommerceInputError();
    if (request.unit !== 'programs' && request.unit !== 'storage_gb' && request.unit !== 'flat')
      throw new CommerceInputError();
    const limits = (['playerLimit', 'branchLimit', 'staffLimit'] as const).reduce<Record<string, number>>((fields, key) => {
      if (request[key] !== undefined && request[key] !== null) fields[key] = positiveInteger(request[key], 1000000);
      return fields;
    }, {});
    return { rpc: 'x23_command_v1', args: { a: null, op, act, payload: {
      ...item, kind: request.kind, family, name: text(request.name, 120), price: positiveInteger(request.price, 1000000000),
      programLimit: positiveInteger(request.programLimit, 1000000), storageBytes: positiveInteger(request.storageBytes, 1000000000000),
      unit: request.unit, eligibleFrom: positiveInteger(request.eligibleFrom, 1000000), effectiveOn: request.effectiveOn, ...limits,
    } } };
  }

  if (act === 'publish_plan' && a !== null) throw new CommerceInputError();
  if (a === null && !['publish_plan', 'create_demo', 'use_invitation', 'prepare_demo_delivery', 'set_demo_delivery', 'catalog_set_provider_ids'].includes(act)) throw new CommerceInputError();
  if (act === 'create_demo' && a !== null) throw new CommerceInputError();
  if (act === 'use_invitation' && a !== null) throw new CommerceInputError();
  if (['prepare_demo_delivery', 'set_demo_delivery'].includes(act) && a !== null) throw new CommerceInputError();
  if (['plan_change_propose', 'plan_change_accept', 'plan_change_decline', 'plan_change_reconcile',
    'benefit_migration_apply', 'benefit_migration_list'].includes(act) && a === null) throw new CommerceInputError();
  if (['renew', 'addon_add', 'addon_remove', 'payment_method_add', 'payment_method_remove', 'storage_usage_record'].includes(act) && a === null) throw new CommerceInputError();
  if (['hold_demo', 'delete_demo'].includes(act) && a === null) throw new CommerceInputError();
  if (act === 'apply_benefit_migration' && a === null) throw new CommerceInputError();
  if (act === 'benefit_migrations' && a === null) throw new CommerceInputError();
  let payload: Record<string, unknown>;
  switch (act) {
    case 'platform_grant_capacity_exception':
      allow(command, ['resource', 'limit', 'expiresOn', 'reason']);
      if (!['program', 'player', 'branch', 'staff'].includes(request.resource as string)) throw new CommerceInputError();
      payload = { resource: request.resource, limit: positiveInteger(request.limit, 999999999),
        expiresOn: request.expiresOn, reason: text(request.reason, 300) };
      if (!isCivilDay(payload.expiresOn) || payload.expiresOn > '9998-12-31') throw new CommerceInputError();
      break;
    case 'platform_grant_program_exception':
      allow(command, ['programLimit', 'expiresOn', 'reason']);
      if (!isCivilDay(request.expiresOn) || request.expiresOn > '9998-12-31') throw new CommerceInputError();
      payload = { programLimit: positiveInteger(request.programLimit, 999999999),
        expiresOn: request.expiresOn, reason: text(request.reason, 300) };
      break;
    case 'owner_settings_save':
    case 'owner_cancel_renewal': {
      allow(command, act === 'owner_settings_save' ? ['revision', 'profile', 'preferences'] : ['revision']);
      if (typeof request.revision !== 'number' || !Number.isSafeInteger(request.revision) ||
          request.revision < 0 || request.revision > 999999999) throw new CommerceInputError();
      payload = { revision: request.revision };
      if (act === 'owner_settings_save') {
        const profile = request.profile as Record<string, unknown> | null;
        const preferences = request.preferences as Record<string, unknown> | null;
        if (!profile || !preferences || Object.keys(profile).length !== 2 || Object.keys(preferences).length !== 1 ||
          typeof preferences.billingReminders !== 'boolean') throw new CommerceInputError();
        const billingEmail = text(profile.billingEmail, 200);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) throw new CommerceInputError();
        payload.profile = { billingName: text(profile.billingName, 120), billingEmail };
        payload.preferences = { billingReminders: preferences.billingReminders };
      }
      break;
    }
    case 'publish_plan':
      allow(command, ['version']);
      if (request.version !== undefined && request.version !== 2) throw new CommerceInputError();
      payload = request.version === 2 ? { version: 2 } : {};
      break;
    case 'assign':
      allow(command, ['plan', 'start']);
      if (!isCivilDay(request.start) || request.start < '2020-01-01' || request.start > '9998-01-01')
        throw new CommerceInputError();
      payload = { plan: uuid(request.plan), start: request.start };
      break;
    case 'issue':
      allow(command, ['subscription']);
      payload = { subscription: uuid(request.subscription) };
      break;
    case 'claim':
      allow(command, ['invoice', 'amount', 'reference']);
      payload = { invoice: uuid(request.invoice), amount: positiveInteger(request.amount, 1_000_000_000),
        reference: text(request.reference, 120) };
      break;
    case 'review':
      allow(command, ['claim', 'version', 'decision', 'reason']);
      if (request.decision !== 'accepted' && request.decision !== 'rejected') throw new CommerceInputError();
      payload = { claim: uuid(request.claim), version: positiveInteger(request.version, 2_147_483_647),
        decision: request.decision, reason: text(request.reason, 300) };
      break;
    case 'create_demo':
      allow(command, ['name', 'email', 'phone']);
      payload = { name: text(request.name ?? 'Demo Academy', 120), email: request.email ? text(request.email, 200) : null, phone: request.phone ? text(request.phone, 40) : null };
      break;
    case 'use_invitation':
      allow(command, ['token']);
      payload = { token: text(request.token, 200) };
      break;
    case 'prepare_demo_delivery':
      allow(command, ['invitation']);
      payload = { invitation: uuid(request.invitation) };
      break;
    case 'set_demo_delivery':
      allow(command, ['invitation', 'status', 'providerMessageId', 'failureCode']);
      if (!['sent', 'failed', 'lost', 'recovered'].includes(request.status as string)) throw new CommerceInputError();
      payload = {
        invitation: uuid(request.invitation), status: request.status,
        providerMessageId: request.providerMessageId === undefined ? null : text(request.providerMessageId, 200),
        failureCode: request.failureCode === undefined ? null : text(request.failureCode, 120),
      };
      break;
    case 'hold_demo':
    case 'delete_demo':
    case 'reactivate_demo':
      allow(command);
      payload = {};
      break;
    case 'plan_change_propose':
      allow(command, ['toPlan', 'effectiveOn']);
      payload = { toPlan: uuid(request.toPlan), effectiveOn: request.effectiveOn };
      if (!isCivilDay(payload.effectiveOn) || payload.effectiveOn < '2020-01-01' || payload.effectiveOn > '9998-01-01') throw new CommerceInputError();
      break;
    case 'plan_change_accept':
    case 'plan_change_decline':
    case 'plan_change_reconcile':
      allow(command, ['changeId']);
      payload = { changeId: uuid(request.changeId) };
      break;
    case 'benefit_migration_apply':
      allow(command, ['fromVersion', 'toVersion', 'benefit', 'effectiveOn', 'approved']);
      payload = {
        fromVersion: positiveInteger(request.fromVersion, 100), toVersion: positiveInteger(request.toVersion, 100),
        benefit: text(request.benefit, 200), effectiveOn: request.effectiveOn, approved: request.approved,
      };
      if (!isCivilDay(payload.effectiveOn) || payload.effectiveOn < '2020-01-01' || payload.effectiveOn > '9998-01-01' || request.approved !== true) throw new CommerceInputError();
      break;
    case 'benefit_migration_list':
      allow(command);
      payload = {};
      break;
    case 'renew':
      allow(command);
      payload = {};
      break;
    case 'addon_add':
      allow(command, ['code', 'quantity', 'effectiveOn']);
      payload = { code: text(request.code, 80), quantity: positiveInteger(request.quantity, 1000), effectiveOn: request.effectiveOn };
      if (!isCivilDay(payload.effectiveOn) || payload.effectiveOn < '2020-01-01' || payload.effectiveOn > '9998-01-01') throw new CommerceInputError();
      break;
    case 'addon_remove':
      allow(command, ['code', 'effectiveOn']);
      payload = { code: text(request.code, 80), effectiveOn: request.effectiveOn };
      if (!isCivilDay(payload.effectiveOn) || payload.effectiveOn < '2020-01-01' || payload.effectiveOn > '9998-01-01') throw new CommerceInputError();
      break;
    case 'payment_method_add':
      allow(command, ['type', 'label', 'last4']);
      if (!['bank_transfer', 'manual_card', 'cash'].includes(request.type as string)) throw new CommerceInputError();
      if (request.last4 !== undefined && (typeof request.last4 !== 'string' || !/^\d{4}$/.test(request.last4))) throw new CommerceInputError();
      payload = { type: request.type, label: text(request.label, 120), last4: request.last4 ?? null };
      break;
    case 'payment_method_remove':
      allow(command, ['methodId']);
      payload = { methodId: uuid(request.methodId) };
      break;
    case 'storage_usage_record':
      allow(command, ['storageBytes', 'measuredOn', 'source']);
      if (typeof request.storageBytes !== 'number' || !Number.isSafeInteger(request.storageBytes) || request.storageBytes < 0 || request.storageBytes > 1_000_000_000_000) throw new CommerceInputError();
      payload = { storageBytes: request.storageBytes, measuredOn: request.measuredOn, source: request.source };
      if (!isCivilDay(payload.measuredOn) || !['synthetic_measurement', 'media_variants', 'manual_reconciliation'].includes(request.source as string)) throw new CommerceInputError();
      break;
    case 'apply_benefit_migration':
      allow(command, ['academy', 'fromVersion', 'toVersion', 'benefit']);
      payload = {
        academy: uuid(request.academy),
        fromVersion: positiveInteger(request.fromVersion, 100),
        toVersion: positiveInteger(request.toVersion, 100),
        benefit: text(request.benefit, 200),
      };
      break;
    case 'benefit_migrations':
      allow(command, ['academy']);
      payload = { academy: uuid(request.academy) };
      break;
    case 'owner_request_export': {
      allow(command, ['scopes']);
      const allowedScopes = ['players', 'guardians', 'attendance', 'schedules', 'billing', 'staff', 'notes', 'media_manifest'];
      if (!Array.isArray(request.scopes) || request.scopes.length < 1 || request.scopes.length > 8
          || request.scopes.some(s => typeof s !== 'string' || !allowedScopes.includes(s)))
        throw new CommerceInputError();
      payload = { scopes: Array.from(new Set(request.scopes as string[])) };
      break;
    }
    case 'platform_advance_retention':
      allow(command, ['nextState', 'effectiveOn']);
      if (!['active', 'read_only', 'retention_window', 'archived', 'deleted'].includes(request.nextState as string)
          || !isCivilDay(request.effectiveOn) || request.effectiveOn < '2020-01-01' || request.effectiveOn > '9998-12-31')
        throw new CommerceInputError();
      payload = { nextState: request.nextState, effectiveOn: request.effectiveOn };
      break;
    case 'demo_issue_verification': {
      allow(command, ['purpose', 'email', 'tokenHash']);
      const email = text(request.email, 200).toLowerCase();
      if ((request.purpose !== 'demo_reauth' && request.purpose !== 'demo_convert')
          || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
          || typeof request.tokenHash !== 'string' || !/^[a-f0-9]{64}$/.test(request.tokenHash))
        throw new CommerceInputError();
      payload = { purpose: request.purpose, email, tokenHash: request.tokenHash };
      break;
    }
    case 'demo_confirm_verification':
      allow(command, ['tokenHash']);
      if (typeof request.tokenHash !== 'string' || !/^[a-f0-9]{64}$/.test(request.tokenHash))
        throw new CommerceInputError();
      payload = { tokenHash: request.tokenHash };
      break;
    case 'convert_demo':
      allow(command, ['tokenHash', 'academyName', 'language', 'sport']);
      if (typeof request.tokenHash !== 'string' || !/^[a-f0-9]{64}$/.test(request.tokenHash)
          || (request.language !== 'en' && request.language !== 'ar'))
        throw new CommerceInputError();
      payload = {
        tokenHash: request.tokenHash,
        academyName: text(request.academyName, 120),
        language: request.language,
        sport: text(request.sport, 40),
      };
      break;
    case 'owner_download_export':
      allow(command, ['exportId']);
      payload = { exportId: uuid(request.exportId) };
      break;
    case 'catalog_set_provider_ids': {
      allow(['action', 'operation', 'catalogId', 'paymobPlanId', 'whopPlanId']);
      const paymobPlanId = request.paymobPlanId === undefined || request.paymobPlanId === null || request.paymobPlanId === ''
        ? null : positiveInteger(request.paymobPlanId, 2_147_483_647);
      const whopPlanId = request.whopPlanId === undefined || request.whopPlanId === null || request.whopPlanId === ''
        ? null : text(request.whopPlanId, 120);
      payload = { catalogId: uuid(request.catalogId), paymobPlanId, whopPlanId };
      break;
    }
    default:
      throw new CommerceInputError();
  }
  if (act === 'create_demo') {
    return { rpc: 'x30_create_demo', args: { p_name: payload.name, p_email: payload.email, p_phone: payload.phone } };
  }
  if (act === 'use_invitation') {
    return { rpc: 'x30_use_invitation', args: { p_token_hash: payload.token } };
  }
  if (act === 'prepare_demo_delivery') {
    return { rpc: 'x30_prepare_demo_delivery', args: { p_invitation_id: payload.invitation } };
  }
  if (act === 'set_demo_delivery') {
    return { rpc: 'x30_set_demo_delivery', args: {
      p_invitation_id: payload.invitation, p_status: payload.status, p_operation_id: op,
      p_provider_message_id: payload.providerMessageId, p_failure_code: payload.failureCode,
    } };
  }
  if (act === 'hold_demo' || act === 'delete_demo' || act === 'reactivate_demo') {
    return { rpc: 'x30_demo_lifecycle_v1', args: { p_academy_id: a, p_operation_id: op, p_action: act.slice(0, -5) } };
  }
  if (act === 'demo_issue_verification') {
    return { rpc: 'x30_demo_issue_verification_v1', args: {
      p_demo_academy_id: a, p_purpose: payload.purpose, p_email: payload.email,
      p_token_hash: payload.tokenHash, p_operation_id: op,
    } };
  }
  if (act === 'demo_confirm_verification') {
    return { rpc: 'x30_demo_confirm_verification_v1', args: {
      p_demo_academy_id: a, p_token_hash: payload.tokenHash,
    } };
  }
  if (act === 'convert_demo') {
    return { rpc: 'x30_convert_demo_v2', args: {
      p_demo_academy_id: a, p_token_hash: payload.tokenHash, p_academy_name: payload.academyName,
      p_language: payload.language, p_sport: payload.sport, p_operation_id: op,
    } };
  }
  if (act === 'owner_download_export') {
    return { rpc: 'x30_build_export_payload_v1', args: { p_academy_id: a, p_export_id: payload.exportId } };
  }
  if (act === 'catalog_set_provider_ids') {
    return { rpc: 'x30_set_catalog_provider_ids_v1', args: {
      p_catalog_id: payload.catalogId, p_paymob_plan_id: payload.paymobPlanId,
      p_whop_plan_id: payload.whopPlanId, p_operation_id: op,
    } };
  }
  if (act.startsWith('plan_change_')) {
    return { rpc: 'x30_plan_change_v1', args: { p_academy_id: a, p_operation_id: op,
      p_action: act.slice('plan_change_'.length), p_payload: payload } };
  }
  if (act === 'benefit_migration_apply' || act === 'benefit_migration_list') {
    return { rpc: 'x30_benefit_migration_v1', args: { p_academy_id: a, p_operation_id: op,
      p_action: act === 'benefit_migration_apply' ? 'apply' : 'list', p_payload: payload } };
  }
  if (['renew', 'addon_add', 'addon_remove', 'payment_method_add', 'payment_method_remove', 'storage_usage_record'].includes(act)) {
    return { rpc: 'x30_commercial_completion_v1', args: {
      p_academy_id: a, p_operation_id: op, p_action: act, p_payload: payload,
    } };
  }
  if (act === 'apply_benefit_migration') {
    return { rpc: 'x30_apply_benefit_migration', args: {
      p_academy_id: payload.academy,
      p_from_version: payload.fromVersion,
      p_to_version: payload.toVersion,
      p_benefit: payload.benefit,
    } };
  }
  if (act === 'benefit_migrations') {
    return { rpc: 'x30_benefit_migrations', args: { p_academy_id: payload.academy } };
  }
  return { rpc: 'x23_command_v1', args: { a, op, act, payload } };
}

// Dunning management helpers
export type DunningState = 'none' | 'grace' | 'read_only' | 'retention' | 'archived';

export function dunningStateLabel(state: DunningState, locale: 'en' | 'ar'): string {
  const labels: Record<DunningState, { en: string; ar: string }> = {
    none: { en: 'Current', ar: 'حالية' },
    grace: { en: 'Grace period', ar: 'فترة السماح' },
    read_only: { en: 'Read-only', ar: 'للقراءة فقط' },
    retention: { en: 'Retention', ar: 'احتفاظ' },
    archived: { en: 'Archived', ar: 'مؤرشفة' },
  };
  return labels[state][locale];
}
