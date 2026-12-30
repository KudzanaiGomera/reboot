const firebaseConfig = {
  projectId: 'reboot-82a94'
};

const certCache = new Map();

function base64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - normalized.length % 4);
  return Uint8Array.from(atob(normalized + padding), c => c.charCodeAt(0));
}

function pemToDer(pem) {
  const encoded = pem.replace(/-----BEGIN CERTIFICATE-----/g, '')
    .replace(/-----END CERTIFICATE-----/g, '')
    .replace(/\s/g, '');
  return Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
}

async function verifyFirebaseToken(token) {
  const [encodedHeader, encodedPayload, encodedSignature] = token.split('.');
  if (!encodedHeader || !encodedPayload || !encodedSignature) throw new Error('Malformed token');
  const header = JSON.parse(new TextDecoder().decode(base64Url(encodedHeader)));
  const payload = JSON.parse(new TextDecoder().decode(base64Url(encodedPayload)));
  if (header.alg !== 'RS256' || payload.aud !== firebaseConfig.projectId ||
      payload.iss !== `https://securetoken.google.com/${firebaseConfig.projectId}` ||
      payload.exp * 1000 <= Date.now() || !payload.sub) {
    throw new Error('Invalid token claims');
  }
  let cert = certCache.get(header.kid);
  if (!cert) {
    const response = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken.google.com');
    if (!response.ok) throw new Error('Unable to load Firebase certificates');
    const certificates = await response.json();
    cert = certificates[header.kid];
    if (!cert) throw new Error('Unknown signing key');
    certCache.set(header.kid, cert);
  }
  const key = await crypto.subtle.importKey('x509', pemToDer(cert), {
    name:'RSASSA-PKCS1-v1_5',
    hash:'SHA-256'
  }, false, ['verify']);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    base64Url(encodedSignature),
    new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`)
  );
  if (!valid) throw new Error('Invalid signature');
  return payload;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers:{'Content-Type':'application/json','Cache-Control':'no-store'}
  });
}

async function authenticatedUser(request) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  try {
    return await verifyFirebaseToken(match[1]);
  } catch {
    return null;
  }
}

async function api(request, env, path) {
  const user = await authenticatedUser(request);
  if (!user) return json({error:'Authentication required'}, 401);
  if (path === '/api/me' && request.method === 'GET') {
    return json({authenticated:true, user:{id:user.sub, email:user.email || null}});
  }
  if (path === '/api/state' && request.method === 'GET') {
    const row = await env.DB.prepare(
      'SELECT state FROM user_state WHERE user_id = ?'
    ).bind(user.sub).first('state');
    return json({state:row ? JSON.parse(row) : null});
  }
  if (path === '/api/state' && request.method === 'PUT') {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({error:'Invalid JSON'}, 400);
    }
    if (!body || !body.state || typeof body.state !== 'object') {
      return json({error:'Invalid state'}, 400);
    }
    const serialized = JSON.stringify(body.state);
    if (serialized.length > 2_000_000) return json({error:'State is too large'}, 413);
    await env.DB.prepare(
      `INSERT INTO user_state (user_id, state, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET state=excluded.state, updated_at=CURRENT_TIMESTAMP`
    ).bind(user.sub, serialized).run();
    return json({saved:true});
  }
  return json({error:'Not found'}, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return api(request, env, url.pathname);
    }
    return env.ASSETS.fetch(request);
  }
};
