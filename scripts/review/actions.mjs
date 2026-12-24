import { createHash } from 'node:crypto';

export function sanitizeActionName(value) {
  return String(value ?? '').replace(/\s+/g, ' ')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\b(?:\+?\d[\d ()-]{7,}\d)\b/g, '[redacted-number]')
    .replace(/\b[a-f0-9]{8}-[a-f0-9-]{27,}\b/gi, '[redacted-id]')
    .replace(/\b(?:eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g, '[redacted-token]')
    .slice(0, 160);
}

export function actionKey(action) {
  const values = [
    action.routeId,
    action.locale,
    action.viewport,
    action.theme,
    action.index,
    action.tag,
    action.role ?? '',
    sanitizeActionName(action.name).trim().toLocaleLowerCase(),
  ];
  return createHash('sha256').update(JSON.stringify(values)).digest('hex').slice(0, 20);
}

export const ACTION_REVIEW_STATUSES = [
  'visual_only',
  'covered_by_existing_verified_check',
  'not_safely_exercised',
];
