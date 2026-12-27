// Only opaque operation IDs survive a reload. The signed RPC checks original intent.
type ProofCommand =
  | { action: 'submit_proof'; player: string; link?: string; method: string; amount: number; reference: string; note: string; proof_url: string }
  | { action: 'review_proof'; proof: string; decision: 'approved' | 'rejected'; note: string };

const inFlight = new Set<string>();

export async function sendProof(subject: string, academy: string, body: ProofCommand) {
  const target = body.action === 'review_proof' ? body.proof : [body.player, body.link ?? null];
  const key = 'academyos:proof:' + JSON.stringify([subject, academy, body.action, target]);
  if (!subject || subject === 'anonymous' || inFlight.has(key)) return false;
  inFlight.add(key);
  try {
    const saved = sessionStorage.getItem(key);
    const op = saved ?? crypto.randomUUID();
    if (!saved) sessionStorage.setItem(key, op);
    const response = await fetch('/api/billing-desk', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
      signal: AbortSignal.timeout(15000), body: JSON.stringify({ ...body, academy, op }),
    });
    const result = await response.json();
    if (!response.ok) {
      // Only a definitive rejection of a new request can safely release its ID.
      if ((!saved && [400, 403, 422].includes(response.status)) || result.error === 'already_reviewed') {
        sessionStorage.removeItem(key);
      }
      throw new Error(result.error ?? 'unavailable');
    }
    const proof = result.data;
    if (!proof?.id || (body.action === 'review_proof'
      ? proof.id !== body.proof || proof.status !== body.decision
      : proof.player_id !== body.player || proof.status !== 'pending')) {
      throw new Error('unconfirmed');
    }
    sessionStorage.removeItem(key);
    return true;
  } finally {
    inFlight.delete(key);
  }
}
