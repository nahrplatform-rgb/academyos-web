const CLERK_HOST_SUFFIXES = ['.clerk.accounts.dev', '.clerk.com', '.clerk.dev'];

export function isClerkAuthOrigin(origin, configuredAuthOrigin = '') {
  let parsed;
  try { parsed = new URL(origin); }
  catch { return false; }
  if (parsed.protocol !== 'https:' || parsed.origin !== origin) return false;
  if (configuredAuthOrigin && parsed.origin === configuredAuthOrigin) return true;
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  return CLERK_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
    || hostname === 'clerk.accounts.dev'
    || hostname === 'clerk.com'
    || hostname === 'clerk.dev';
}

export function isAllowedBrowserOrigin(origin, { appOrigin, authOrigin = '', resourceOrigins = new Set() }) {
  return origin === appOrigin || isClerkAuthOrigin(origin, authOrigin) || resourceOrigins.has(origin);
}
