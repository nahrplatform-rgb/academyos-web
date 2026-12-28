export class SquadRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
    throw new SquadRequestError(res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable', res.status);
  }
  return json.data as T;
}

type MutationReceipt = { error?: string; cancelled?: boolean };
export type SquadOperation = { id?: string };
export class UnknownSquadOutcome extends Error {}

export async function squadMutation<T extends MutationReceipt>(
  url: '/api/planning' | '/api/publication',
  body: Record<string, unknown>,
  operation: SquadOperation,
): Promise<T> {
  const reconcile = async (op: string): Promise<T> => {
    try {
      const receipt = await postJson<T>(url, { action: 'reconcile', academy: body.academy, op });
      operation.id = undefined;
      return receipt;
    } catch {
      throw new UnknownSquadOutcome();
    }
  };
  if (operation.id) {
    const receipt = await reconcile(operation.id);
    if (!receipt.cancelled) return receipt;
  }

  const op = crypto.randomUUID();
  operation.id = op;
  try {
    const receipt = await postJson<T>(url, { ...body, op });
    operation.id = undefined;
    return receipt;
  } catch (error) {
    if (error instanceof SquadRequestError && [400, 401, 403, 404, 409, 413, 422, 429].includes(error.status)) {
      operation.id = undefined;
      throw error;
    }
    return reconcile(op);
  }
}
