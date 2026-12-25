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

export function opsRequest(input: unknown): { rpc: string; args: Record<string, unknown>; mutating: boolean } {
  const b = obj(input);
  const a = id(b.academy);
  switch (b.action) {
    case 'readiness':
      return { rpc: 'o2_readiness_v1', args: { a }, mutating: false };
    default:
      throw new OpsInputError();
  }
}
