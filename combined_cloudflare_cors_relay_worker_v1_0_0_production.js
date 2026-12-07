/**
 * Big O's Pro Picks (v1.0.0 PRODUCTION) — Combined Cloudflare Worker CORS Relay
 * Solves browser CORS blocks for BettingPros v3 & SharpAPI v1, normalizes
 * duplicated/shorthand paths to prevent 404s, supports /health checks, and
 * exposes rate-limit headers.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, X-API-Key',
  'Access-Control-Expose-Headers': 'x-requests-remaining, x-ratelimit-remaining, x-ratelimit-limit, x-ratelimit-reset, x-data-delay, retry-after',
  'Access-Control-Max-Age': '86400'
};

function resolveUpstreamTarget(rawPath) {
  let p = String(rawPath || '/').replace(/\/{2,}/g, '/');
  if (p.includes('..')) return null;

  // Normalize BettingPros v3 paths (collapse duplicated /v3/v3/)
  while (p.startsWith('/v3/v3/')) p = p.replace('/v3/v3/', '/v3/');
  if (p.startsWith('/v3/')) {
    return { base: 'https://api.bettingpros.com', path: p };
  }

  // Normalize SharpAPI v1 paths (collapse duplicated /api/v1/api/v1/ or /v1/)
  while (p.startsWith('/api/v1/api/v1/')) p = p.replace('/api/v1/api/v1/', '/api/v1/');
  if (p.startsWith('/api/v1/')) {
    return { base: 'https://api.sharpapi.io', path: p };
  }
  if (p.startsWith('/v1/')) {
    return { base: 'https://api.sharpapi.io', path: `/api${p}` };
  }

  const sharpRoots = ['/odds', '/events', '/splits', '/sports', '/leagues', '/sportsbooks', '/markets', '/teams', '/opportunities', '/account'];
  if (sharpRoots.some((root) => p === root || p.startsWith(`${root}/`))) {
    return { base: 'https://api.sharpapi.io', path: `/api/v1${p}` };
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
          relay: 'BigOsProPicks Combined CORS Relay (v1.0.0 PRODUCTION)',
          usage: 'Routes /v3/* -> BettingPros v3 and /api/v1/* (or /v1/*) -> SharpAPI v1.'
        }),
        { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const target = resolveUpstreamTarget(incomingUrl.pathname);
    if (!target) {
      return new Response(
        JSON.stringify({
          error: 'Unsupported relay path',
          received: incomingUrl.pathname,
          expected: '/v3/* (BettingPros) or /api/v1/* (SharpAPI)'
        }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const upstreamUrl = `${target.base}${target.path}${incomingUrl.search}`;

    const forwardHeaders = new Headers({
      Accept: 'application/json',
      'User-Agent': 'BigOsProPicks-Relay/1.0.0'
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
          error: isTimeout ? 'Upstream timeout (10s)' : 'Upstream fetch failed',
          detail: String(err?.message || err)
        }),
        { status: isTimeout ? 504 : 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }
  }
};