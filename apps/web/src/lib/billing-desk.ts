import { isCivilDay } from './experience-format';
import { uuidPattern } from './onboarding';

export class BillingDeskInputError extends Error {}

function obj(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new BillingDeskInputError();
  return v as Record<string, unknown>;
}
function id(v: unknown): string {
  if (typeof v !== 'string' || !uuidPattern.test(v)) throw new BillingDeskInputError();
  return v.toLowerCase();
}
function optId(v: unknown): string | null {
  return v == null || v === '' ? null : id(v);
}
function str(v: unknown, min: number, max: number): string {
  if (typeof v !== 'string' || /[\u0000-\u001f\u007f]/.test(v)) throw new BillingDeskInputError();
  const s = v.trim();
  if (s.length < min || s.length > max) throw new BillingDeskInputError();
  return s;
}
function optStr(v: unknown, max: number): string {
  if (v == null) return '';
  return str(v, 0, max);
}
function int(v: unknown, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max) throw new BillingDeskInputError();
  return v;
}
function day(v: unknown): string {
  if (!isCivilDay(v)) throw new BillingDeskInputError();
  return v;
}

export function billingDeskRequest(input: unknown): { rpc: string; args: Record<string, unknown>; mutating: boolean } {
  const b = obj(input);
  const a = id(b.academy);

  switch (b.action) {
    case 'review_extras':
    case 'close_extras':
      return {rpc:'b21_program_v1',mutating:true,args:{a,act:b.action,body:{
        subscription:id(b.subscription),
        ...(b.action==='close_extras'? {quote:obj(b.quote),op:id(b.op)}:{})
      }}};
    case 'program_save': {
      const policy = obj(b.policy);
      if (!['scheduled','flat','attended'].includes(String(policy.basis)) ||
          !['days','sessions'].includes(String(policy.first))) throw new BillingDeskInputError();
      return { rpc:'b21_program_v1', mutating:true, args:{ a, act:'save', body:{
        op:id(b.op), name:str(b.name,1,120), amount:int(b.amount,1,1_000_000_000),
        policy:{ basis:policy.basis, first:policy.first, included:int(policy.included,1,500),
          rate:int(policy.rate,0,1_000_000_000), effective:policy.effective ? day(policy.effective) : null,
          next:policy.effective ? int(policy.next,1,1_000_000_000) : null }
      }}};
    }
    case 'program_preview':
    case 'program_issue': {
      const issue = b.action==='program_issue';
      if (b.payer!=='guardian' && b.payer!=='self') throw new BillingDeskInputError();
      return { rpc:'b21_program_v1', mutating:true, args:{a,act:issue?'issue':'preview',body:{
        player:id(b.player), plan:id(b.plan), program:id(b.program), start:day(b.start), payer:b.payer,
        ...(issue ? {quote:obj(b.quote),op:id(b.op)} : {})
      }}};
    }
    case 'desk_context':
      return { rpc: 'b21_desk_context_v1', args: { a }, mutating: false };

    case 'guardian_proofs':
      return { rpc: 'b21_guardian_proofs_v1', args: { a }, mutating: false };

    case 'save_plan': {
      const kind = b.kind;
      if (kind !== 'monthly_plan' && kind !== 'session_pack' && kind !== 'one_off_fee') throw new BillingDeskInputError();
      if (typeof b.active !== 'boolean') throw new BillingDeskInputError();
      const sessions = kind === 'session_pack' ? int(b.sessions, 1, 500) : null;
      return {
        rpc: 'b21_save_plan_v1',
        args: {
          a,
          op: id(b.op),
          p_id: optId(b.id),
          p_name: str(b.name, 1, 120),
          p_kind: kind,
          p_amount: int(b.amount, 1, 1_000_000_000),
          p_sessions: sessions,
          p_desc: optStr(b.description, 300),
          p_active: b.active,
        },
        mutating: true,
      };
    }

    case 'save_offer': {
      const type = b.discount_type;
      if (type !== 'percent' && type !== 'fixed_minor') throw new BillingDeskInputError();
      if (typeof b.auto_sibling !== 'boolean' || typeof b.active !== 'boolean') throw new BillingDeskInputError();
      const value = int(b.discount_value, 1, type === 'percent' ? 100 : 1_000_000_000);
      const code = b.code == null || String(b.code).trim() === '' ? null : str(b.code, 2, 40).toUpperCase();
      return {
        rpc: 'b21_save_offer_v1',
        args: {
          a,
          op: id(b.op),
          p_id: optId(b.id),
          p_name: str(b.name, 1, 120),
          p_code: code,
          p_type: type,
          p_value: value,
          p_auto_sibling: b.auto_sibling,
          p_active: b.active,
        },
        mutating: true,
      };
    }

    case 'set_self_pay': {
      if (typeof b.enabled !== 'boolean') throw new BillingDeskInputError();
      return {
        rpc: 'b21_set_self_pay_v1',
        args: { a, op: id(b.op), p_player: id(b.player), p_enabled: b.enabled },
        mutating: true,
      };
    }

    case 'assign_subscription': {
      const payerKind = b.payer_kind;
      if (payerKind !== 'guardian' && payerKind !== 'self') throw new BillingDeskInputError();
      const startsOn = day(b.starts_on);
      const endsOn = b.ends_on == null || b.ends_on === '' ? null : day(b.ends_on);
      if (endsOn && endsOn < startsOn) throw new BillingDeskInputError();
      return {
        rpc: 'b21_assign_subscription_v1',
        args: {
          a,
          op: id(b.op),
          p_player: id(b.player),
          p_plan: id(b.plan),
          p_payer_kind: payerKind,
          p_starts_on: startsOn,
          p_ends_on: endsOn,
          p_offer: optId(b.offer),
        },
        mutating: true,
      };
    }

    case 'freeze_subscription': {
      if (typeof b.freeze !== 'boolean') throw new BillingDeskInputError();
      const from = b.freeze ? day(b.from) : null;
      const to = b.freeze ? day(b.to) : null;
      if (from && to && to < from) throw new BillingDeskInputError();
      return {
        rpc: 'b21_freeze_subscription_v1',
        args: {
          a,
          op: id(b.op),
          p_sub: id(b.subscription),
          p_freeze: b.freeze,
          p_from: from,
          p_to: to,
          p_reason: optStr(b.reason, 240),
        },
        mutating: true,
      };
    }

    case 'submit_proof': {
      const method = b.method;
      if (method !== 'instapay' && method !== 'vodafone_cash' && method !== 'cash' && method !== 'bank_transfer') {
        throw new BillingDeskInputError();
      }
      return {
        rpc: 'b21_submit_proof_v1',
        args: {
          a,
          op: id(b.op),
          p_player: id(b.player),
          p_link: optId(b.link),
          p_method: method,
          p_amount: int(b.amount, 1, 1_000_000_000),
          p_ref: str(b.reference, 1, 120),
          p_note: optStr(b.note, 500),
          p_proof_url: optStr(b.proof_url, 500),
        },
        mutating: true,
      };
    }

    case 'review_proof': {
      const decision = b.decision;
      if (decision !== 'approved' && decision !== 'rejected') throw new BillingDeskInputError();
      return {
        rpc: 'b21_review_proof_v1',
        args: {
          a,
          op: id(b.op),
          p_proof: id(b.proof),
          p_decision: decision,
          p_note: optStr(b.note, 500),
        },
        mutating: true,
      };
    }

    case 'save_payment_settings':
      return {
        rpc: 'b21_save_payment_settings_v1',
        args: {
          a,
          op: id(b.op),
          p_instapay: optStr(b.instapay_handle, 120),
          p_vodafone: optStr(b.vodafone_cash, 40),
          p_iban: optStr(b.bank_iban, 64),
          p_instructions: optStr(b.payment_instructions, 500),
          p_grace_days: b.grace_days === undefined || b.grace_days === null ? 5 : int(b.grace_days, 0, 30),
        },
        mutating: true,
      };

    case 'manage_subscription': {
      const act = b.act ?? b.sub_action;
      const newPlan = b.new_plan ?? b.plan;
      if (act !== 'renew' && act !== 'change_plan' && act !== 'cancel' && act !== 'toggle_auto_renew') {
        throw new BillingDeskInputError();
      }
      if (act === 'change_plan' && !newPlan) throw new BillingDeskInputError();
      if (act === 'toggle_auto_renew' && typeof b.auto_renew !== 'boolean') throw new BillingDeskInputError();
      return {
        rpc: 'b21_manage_subscription_v1',
        args: {
          a,
          op: id(b.op),
          p_sub: id(b.subscription),
          p_act: act,
          p_new_plan: optId(newPlan),
          p_auto_renew: typeof b.auto_renew === 'boolean' ? b.auto_renew : null,
        },
        mutating: true,
      };
    }

    case 'direct_operation': {
      if (typeof b.cancel !== 'boolean') throw new BillingDeskInputError();
      return {
        rpc: 'b21_direct_operation_v1',
        args: { a, op: id(b.op), p_cancel: b.cancel },
        mutating: b.cancel,
      };
    }

    case 'direct_entry_checked':
    case 'direct_entry': {
      const kind = b.kind;
      const method = b.method ?? 'cash';
      if (kind !== 'charge' && kind !== 'receipt' && kind !== 'credit' && kind !== 'refund') {
        throw new BillingDeskInputError();
      }
      if (method !== 'instapay' && method !== 'vodafone_cash' && method !== 'cash' && method !== 'bank_transfer' && method !== 'ledger') {
        throw new BillingDeskInputError();
      }
      return {
        rpc: b.action === 'direct_entry_checked' ? 'b21_direct_entry_v2' : 'b21_direct_entry_v1',
        args: {
          a,
          op: id(b.op),
          p_player: id(b.player),
          p_kind: kind,
          p_amount: int(b.amount, 1, 1_000_000_000),
          p_method: method,
          p_ref: optStr(b.reference, 120),
          p_note: optStr(b.note, 500),
        },
        mutating: true,
      };
    }

    case 'bulk_renew_due':
      return {
        rpc: 'b21_bulk_renew_due_v1',
        args: {
          a,
          op: id(b.op),
          p_as_of: b.as_of === undefined || b.as_of === null ? null : day(b.as_of),
        },
        mutating: true,
      };

    default:
      throw new BillingDeskInputError();
  }
}
