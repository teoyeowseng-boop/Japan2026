const STATE_KEY = 'trip_state_v1';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate'
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/state') {
      if (!env.TRIP_KV) {
        return jsonResponse({
          ok: false,
          needsBinding: true,
          message: 'Bind a KV namespace named TRIP_KV in Cloudflare Workers Settings -> Bindings.'
        }, 200);
      }

      if (request.method === 'GET') {
        const raw = await env.TRIP_KV.get(STATE_KEY);
        if (!raw) {
          return jsonResponse({ ok: true, state: null, updatedAt: null });
        }
        try {
          const parsed = JSON.parse(raw);
          return jsonResponse({
            ok: true,
            state: parsed.state || null,
            updatedAt: parsed.updatedAt || null
          });
        } catch {
          return jsonResponse({ ok: true, state: null, updatedAt: null });
        }
      }

      if (request.method === 'POST') {
        let incoming = {};
        try {
          incoming = await request.json();
        } catch {
          return jsonResponse({ ok: false, error: 'Invalid JSON payload' }, 400);
        }

        let existing = {};
        const raw = await env.TRIP_KV.get(STATE_KEY);
        if (raw) {
          try {
            existing = JSON.parse(raw).state || {};
          } catch {
            existing = {};
          }
        }

        const allowedKeys = ['plannedSpots', 'activeKivMap', 'checklistDone', 'expenses', 'settledTransfers'];
        const merged = { ...existing };
        for (const key of allowedKeys) {
          if (incoming[key] !== undefined) {
            merged[key] = incoming[key];
          }
        }

        const updatedAt = new Date().toISOString();
        await env.TRIP_KV.put(STATE_KEY, JSON.stringify({ state: merged, updatedAt }));
        return jsonResponse({ ok: true, state: merged, updatedAt });
      }

      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
    }

    // Serve static app assets from ./public
    return env.ASSETS.fetch(request);
  }
};
