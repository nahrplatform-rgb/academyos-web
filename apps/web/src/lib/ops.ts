import { isCivilDay } from './experience-format';
import { uuidPattern } from './onboarding';

export class OpsInputError extends Error {}

function obj(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new OpsInputError();
  return v as Record<string, unknown>;
}
function id(v: unknown): string {
  if (typeof v !== 'string' || !uuidPattern.test(v)) throw new OpsInputError();
  return v.toLowerCase();
}
function optId(v: unknown): string | null {
  return v == null || v === '' ? null : id(v);
}
function str(v: unknown, min: number, max: number): string {
  if (typeof v !== 'string' || /[\u0000-\u001f\u007f]/.test(v)) throw new OpsInputError();
  const s = v.trim();
  if (s.length < min || s.length > max) throw new OpsInputError();
  return s;
}
function optStr(v: unknown, max: number): string {
  return v == null ? '' : str(v, 0, max);
}
function int(v: unknown, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max) throw new OpsInputError();
  return v;
}
function day(v: unknown): string {
  if (!isCivilDay(v)) throw new OpsInputError();
  return v;
}
function hhmm(v: unknown): string {
  if (typeof v !== 'string' || !/^\d{2}:\d{2}$/.test(v)) throw new OpsInputError();
  return v;
}

export function opsRequest(input: unknown): { rpc: string; args: Record<string, unknown>; mutating: boolean } {
  const b = obj(input);
  const a = id(b.academy);

  switch (b.action) {
    case 'readiness':
      return { rpc: 'o2_readiness_v1', args: { a }, mutating: false };

    case 'ops_context':
      return {
        rpc: 'o2_ops_context_v1',
        args: {
          a,
          p_from: b.from == null || b.from === '' ? null : day(b.from),
          p_to: b.to == null || b.to === '' ? null : day(b.to),
        },
        mutating: false,
      };

    case 'save_branch':
      return {
        rpc: 'o2_save_branch_v1',
        args: {
          a,
          op: id(b.op),
          p_id: optId(b.id),
          p_name: str(b.name, 1, 120),
          p_address: optStr(b.address, 240),
          p_phone: optStr(b.phone, 40),
          p_maps_url: optStr(b.maps_url, 300),
          p_active: typeof b.active === 'boolean' ? b.active : true,
        },
        mutating: true,
      };

    case 'save_facility':
      return {
        rpc: 'o2_save_facility_v1',
        args: {
          a,
          op: id(b.op),
          p_id: optId(b.id),
          p_branch: id(b.branch),
          p_name: str(b.name, 1, 120),
          p_sport: optStr(b.sport, 80),
          p_capacity: b.capacity == null ? 20 : int(b.capacity, 1, 500),
          p_active: typeof b.active === 'boolean' ? b.active : true,
        },
        mutating: true,
      };

    case 'save_extra_session': {
      const kind = b.kind;
      if (kind !== 'makeup' && kind !== 'friendly_match' && kind !== 'private' && kind !== 'trial') {
        throw new OpsInputError();
      }
      const startTime = hhmm(b.start_time);
      const endTime = hhmm(b.end_time);
      if (endTime <= startTime) throw new OpsInputError();
      return {
        rpc: 'o2_save_extra_session_v1',
        args: {
          a,
          op: id(b.op),
          p_branch: id(b.branch),
          p_facility: optId(b.facility),
          p_program: optId(b.program),
          p_trainer: optId(b.trainer),
          p_title: str(b.title, 1, 160),
          p_kind: kind,
          p_day: day(b.day),
          p_start_time: startTime,
          p_end_time: endTime,
          p_notes: optStr(b.notes, 500),
          p_payable: typeof b.payable === 'boolean' ? b.payable : true,
        },
        mutating: true,
      };
    }

    case 'cancel_extra_session':
      return {
        rpc: 'o2_cancel_extra_session_v1',
        args: {
          a,
          op: id(b.op),
          p_id: id(b.id),
        },
        mutating: true,
      };

    default:
      throw new OpsInputError();
  }
}
