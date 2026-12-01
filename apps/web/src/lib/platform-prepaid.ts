import { isCivilDay } from './experience-format';
import { uuidPattern } from './onboarding';
import { prepaidMonths, type PrepaidMonths, paymentProofBytes } from './platform-prepaid-contract';

export const paymentProofWireLimit = Math.ceil(paymentProofBytes / 3) * 4 + 8192;

export class PrepaidInputError extends Error {
  constructor(public readonly code = 'invalid') { super(code); }
}

function identifier(value: unknown) {
  if (typeof value !== 'string' || !uuidPattern.test(value)) throw new PrepaidInputError();
  return value.toLowerCase();
}

function view(value: unknown) {
  if (value !== 'owner' && value !== 'platform') throw new PrepaidInputError();
  return value;
}

function shortText(value: unknown, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\u0000-\u001f\u007f]/.test(value))
    throw new PrepaidInputError();
  return value.trim();
}

function integer(value: unknown, max: number) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > max)
    throw new PrepaidInputError();
  return value;
}

function term(value: unknown) {
  if (!prepaidMonths.includes(value as PrepaidMonths)) throw new PrepaidInputError();
  return value as PrepaidMonths;
}

export function isPrepaidRequest(input: unknown): input is Record<string, unknown> {
  return Boolean(input && typeof input === 'object' && 'action' in input &&
    typeof input.action === 'string' && input.action.startsWith('prepaid_'));
}

export function prepaidRequest(input: Record<string, unknown>) {
  const { action, academy } = input;
  function allow(...extra: string[]) {
    if (Object.keys(input).some(key => !['action', 'academy', ...extra].includes(key))) throw new PrepaidInputError();
  }
  const a = identifier(academy);
  if (action === 'prepaid_context') {
    allow('view', 'invoice');
    const scope = view(input.view);
    return { rpc: 'x23_context_v1', args: { a,
      v: `prepaid_${scope}${input.invoice === undefined ? '' : `_${identifier(input.invoice)}`}` },
    };
  }
  if (action === 'prepaid_quote') {
    allow('months');
    return { rpc: 'x23_context_v1', args: { a, v: `prepaid_quote_${term(input.months)}` } };
  }
  if (action === 'prepaid_history') {
    allow('view', 'section', 'cursor');
    const scope = view(input.view);
    const { section, cursor } = input;
    if (section !== 'invoices' && section !== 'audit') throw new PrepaidInputError();
    let key = 'start';
    if (cursor !== undefined) {
      if (section === 'invoices') key = identifier(cursor);
      else {
        if (typeof cursor !== 'string' || !/^[1-9][0-9]{0,18}$/.test(cursor) ||
            BigInt(cursor) > 9223372036854775807n) throw new PrepaidInputError();
        key = cursor;
      }
    }
    return { rpc: 'x23_context_v1', args: { a, v: `prepaid_history_${scope}_${section}_${key}` } };
  }
  if (action === 'prepaid_document') {
    allow('view', 'invoice', 'locale', 'kind');
    const { kind, locale } = input;
    if ((kind !== 'invoice' && kind !== 'receipt') || (locale !== 'en' && locale !== 'ar')) throw new PrepaidInputError();
    const invoiceId = identifier(input.invoice);
    return { rpc: 'x23_context_v1', args: { a, v: `prepaid_document_${view(input.view)}_${kind}_${invoiceId}` },
      document: { kind, locale, invoiceId } as const };
  }

  const op = identifier(input.operation);
  let payload: Record<string, unknown>;
  let image: { type: string; data: string } | undefined;
  switch (action) {
    case 'prepaid_issue':
      allow('operation', 'months', 'revision');
      if (typeof input.revision !== 'string' || !/^[a-f0-9]{64}$/.test(input.revision)) throw new PrepaidInputError();
      payload = { months: term(input.months), revision: input.revision };
      break;
    case 'prepaid_cycle':
      allow('operation', 'view');
      payload = { view: view(input.view) };
      break;
    case 'prepaid_claim': {
      allow('operation', 'invoice', 'amount', 'reference', 'transferredOn', 'sender', 'method', 'proof', 'proofType');
      if (!isCivilDay(input.transferredOn) || input.transferredOn < '2020-01-01' ||
        (input.method !== 'instapay' && input.method !== 'wallet')) throw new PrepaidInputError();
      if ((input.proofType !== 'image/png' && input.proofType !== 'image/jpeg') ||
        typeof input.proof !== 'string' || !input.proof || input.proof.length > Math.ceil(paymentProofBytes / 3) * 4)
        throw new PrepaidInputError('invalid_proof');
      image = { type: input.proofType, data: input.proof };
      payload = { invoice: identifier(input.invoice), amount: integer(input.amount, 1_000_000_000),
        reference: shortText(input.reference, 120), transferredOn: input.transferredOn,
        sender: shortText(input.sender, 100), method: input.method };
      break;
    }
    case 'prepaid_review':
      allow('operation', 'claim', 'version', 'decision', 'reason', 'credited');
      if ((input.decision !== 'accepted' && input.decision !== 'rejected') ||
        input.credited !== (input.decision === 'accepted')) throw new PrepaidInputError();
      payload = { claim: identifier(input.claim), version: integer(input.version, 2_147_483_647),
        decision: input.decision, reason: shortText(input.reason, 300), credited: input.credited };
      break;
    case 'prepaid_proof':
      allow('operation', 'claim', 'view');
      payload = { claim: identifier(input.claim), view: view(input.view) };
      break;
    case 'prepaid_purge_proof':
      allow('operation', 'claim');
      payload = { claim: identifier(input.claim) };
      break;
    case 'prepaid_apply_credit':
      allow('operation', 'creditSettlementId', 'targetInvoiceId', 'amount');
      payload = {
        creditSettlementId: identifier(input.creditSettlementId),
        targetInvoiceId: identifier(input.targetInvoiceId),
        amount: integer(input.amount, 1_000_000_000_000),
      };
      break;
    case 'prepaid_record_refund': {
      allow('operation', 'sourceType', 'creditSettlementId', 'invoiceId', 'amount', 'method', 'reference', 'reason');
      if (input.sourceType !== 'overpayment_credit' && input.sourceType !== 'annual_cancellation' && input.sourceType !== 'goodwill')
        throw new PrepaidInputError();
      if (input.method !== 'instapay' && input.method !== 'wallet' && input.method !== 'bank_transfer')
        throw new PrepaidInputError();
      const creditSettlementId = input.creditSettlementId === undefined || input.creditSettlementId === null
        ? null : identifier(input.creditSettlementId);
      const invoiceId = input.invoiceId === undefined || input.invoiceId === null
        ? null : identifier(input.invoiceId);
      if ((input.sourceType === 'overpayment_credit') !== (creditSettlementId !== null)
          || (input.sourceType !== 'overpayment_credit') !== (invoiceId !== null))
        throw new PrepaidInputError();
      payload = {
        sourceType: input.sourceType,
        creditSettlementId,
        invoiceId,
        amount: integer(input.amount, 1_000_000_000_000),
        method: input.method,
        reference: shortText(input.reference, 120),
        reason: shortText(input.reason, 300),
      };
      break;
    }
    default:
      throw new PrepaidInputError();
  }
  return { rpc: 'x23_command_v1', args: { a, op, act: action, payload }, image };
}
