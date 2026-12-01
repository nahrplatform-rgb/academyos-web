export type CommercialTelemetryEvent = {
  route: 'platform-commerce' | 'platform-commerce-webhook';
  action: string;
  academyId?: string | null;
  operationId?: string | null;
  httpStatus: number;
  errorCode?: string | null;
  latencyMs: number;
};

/**
 * Emits sanitized structured telemetry for commercial API and webhook routes.
 * Never logs PII, emails, transfer references, proof bytes, or credentials.
 */
export function recordCommercialTelemetry(event: CommercialTelemetryEvent): void {
  const payload = {
    event: 'academyos.commercial.request',
    route: event.route,
    action: event.action.slice(0, 64),
    academyId: event.academyId ?? null,
    operationId: event.operationId ?? null,
    httpStatus: event.httpStatus,
    errorCode: event.errorCode ?? null,
    latencyMs: Math.max(0, Math.round(event.latencyMs)),
  };
  if (event.httpStatus >= 500) {
    console.error(JSON.stringify(payload));
  } else if (event.httpStatus >= 400) {
    console.warn(JSON.stringify(payload));
  } else if (process.env.COMMERCIAL_TELEMETRY_VERBOSE === '1') {
    console.info(JSON.stringify(payload));
  }
}
