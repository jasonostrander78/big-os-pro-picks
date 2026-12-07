/**
 * Big O's Pro Picks (v1.0.0 PRODUCTION) — Dedicated BettingPros v3 CORS Relay Worker
 * Forwards GET requests to https://api.bettingpros.com/v3/* with CORS headers,
 * duplicated /v3/v3/ path normalization, root/health checks, and a 10s upstream timeout.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, X-API-Key',
  'Access-Control-Expose-Headers': 'x-requests-remaining, x-ratelimit-remaining, x-ratelimit-limit, x-ratelimit-reset, retry-after',
  'Access-Control-Max-Age': '86400'
};

function normalizeBettingProsPath(rawPath) {
  let p = String(rawPath || '/').replace(/\/{2,}/g, '/');
  if (p.includes('..')) return null;
  while (p.startsWith('/v3/v3/')) {
    p = p.replace('/v3/v3/', '/v3/');
  }
  return p.startsWith('/v3/') ? p : null;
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
          relay: 'BigOsProPicks BettingPros v3 Relay (v1.0.0 PRODUCTION)',
          upstream: 'https://api.bettingpros.com/v3/*'
        }),
        { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const normalizedPath = normalizeBettingProsPath(incomingUrl.pathname);
    if (!normalizedPath) {
      return new Response(
        JSON.stringify({
          error: 'Invalid BettingPros v3 endpoint path',
          received: incomingUrl.pathname,
          expected: '/v3/*'
        }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const upstreamUrl = `https://api.bettingpros.com${normalizedPath}${incomingUrl.search}`;

    const forwardHeaders = new Headers({
      Accept: 'application/json',
      'User-Agent': 'BigOsProPicks-BP-Relay/1.0.0'
    });

    const apiKey = request.headers.get('x-api-key') || request.headers.get('X-API-Key');
    const authHeader = request.headers.get('Authorization');
    if (apiKey) forwardHeaders.set('x-api-key', apiKey);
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

      ['x-requests-remaining', 'x-ratelimit-remaining', 'x-ratelimit-limit', 'x-ratelimit-reset', 'retry-after'].forEach((hdr) => {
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
          error: isTimeout ? 'BettingPros upstream timeout (10s)' : 'BettingPros upstream fetch failed',
          detail: String(err?.message || err)
        }),
        { status: isTimeout ? 504 : 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }
  }
};