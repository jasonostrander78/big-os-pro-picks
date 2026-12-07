/**
 * Big O's Pro Picks (v1.0.0 PRODUCTION) — Dedicated SharpAPI v1 CORS Relay Worker
 * Forwards GET requests to https://api.sharpapi.io/api/v1/* with CORS headers,
 * automatic path normalization (prevents 404s from /v1/* or duplicated /api/v1/api/v1/*),
 * root/health checks, and a 10s upstream timeout.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, X-API-Key',
  'Access-Control-Expose-Headers': 'x-requests-remaining, x-ratelimit-remaining, x-ratelimit-limit, x-ratelimit-reset, x-data-delay, retry-after',
  'Access-Control-Max-Age': '86400'
};

/**
 * Normalizes incoming paths so shorthand or duplicated prefixes never trigger upstream 404s:
 *  - /api/v1/api/v1/odds -> /api/v1/odds
 *  - /v1/odds            -> /api/v1/odds
 *  - /odds, /events, etc -> /api/v1/odds, /api/v1/events
 */
function normalizeSharpPath(rawPath) {
  let p = String(rawPath || '/').replace(/\/{2,}/g, '/');
  if (p.includes('..')) return null;

  // Collapse accidentally duplicated /api/v1 prefixes
  while (p.startsWith('/api/v1/api/v1/')) {
    p = p.replace('/api/v1/api/v1/', '/api/v1/');
  }

  if (p.startsWith('/api/v1/')) return p;
  if (p.startsWith('/v1/')) return `/api${p}`;

  const knownRoots = [
    '/odds',
    '/events',
    '/splits',
    '/sports',
    '/leagues',
    '/sportsbooks',
    '/markets',
    '/teams',
    '/opportunities',
    '/account'
  ];
  if (knownRoots.some((root) => p === root || p.startsWith(`${root}/`))) {
    return `/api/v1${p}`;
  }

  return null;
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method !== 'GET') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    const incomingUrl = new URL(request.url);
    if (incomingUrl.pathname === '/' || incomingUrl.pathname === '' || incomingUrl.pathname === '/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          relay: 'BigOsProPicks SharpAPI v1 Relay (v1.0.0 PRODUCTION)',
          upstream: 'https://api.sharpapi.io/api/v1/*'
        }),
        { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const normalizedPath = normalizeSharpPath(incomingUrl.pathname);
    if (!normalizedPath) {
      return new Response(
        JSON.stringify({
          error: 'Invalid SharpAPI v1 endpoint path',
          received: incomingUrl.pathname,
          expected: '/api/v1/odds or /api/v1/odds/best'
        }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const upstreamUrl = `https://api.sharpapi.io${normalizedPath}${incomingUrl.search}`;

    const forwardHeaders = new Headers({
      Accept: 'application/json',
      'User-Agent': 'BigOsProPicks-Sharp-Relay/1.0.0'
    });

    const apiKey = request.headers.get('x-api-key') || request.headers.get('X-API-Key');
    const authHeader = request.headers.get('Authorization');
    if (apiKey) forwardHeaders.set('X-API-Key', apiKey);
    if (authHeader) forwardHeaders.set('Authorization', authHeader);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const upstreamResp = await fetch(upstreamUrl, {
        method: 'GET',
        headers: forwardHeaders,
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const respHeaders = new Headers({
        ...CORS_HEADERS,
        'Content-Type': upstreamResp.headers.get('Content-Type') || 'application/json'
      });

      [
        'x-requests-remaining',
        'x-ratelimit-remaining',
        'x-ratelimit-limit',
        'x-ratelimit-reset',
        'x-data-delay',
        'retry-after'
      ].forEach((hdr) => {
        const val = upstreamResp.headers.get(hdr);
        if (val !== null) respHeaders.set(hdr, val);
      });

      const body = await upstreamResp.text();
      return new Response(body, {
        status: upstreamResp.status,
        headers: respHeaders
      });
    } catch (err) {
      clearTimeout(timeoutId);
      const isTimeout = err?.name === 'AbortError';
      return new Response(
        JSON.stringify({
          error: isTimeout ? 'SharpAPI upstream timeout (10s)' : 'SharpAPI upstream fetch failed',
          detail: String(err?.message || err)
        }),
        { status: isTimeout ? 504 : 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }
  }
};