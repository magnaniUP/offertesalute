const crypto = require('crypto');

const TOKEN = 'cb7e7905db30679d356620aa1de3bd07';
const ENDPOINT_1 = 'https://api.webvork.com/v1/new-lead';
const ENDPOINT_2 = 'https://api2.webvork.com/v1/new-lead';

function getIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) {
    return String(xff).split(',')[0].trim();
  }
  if (req.headers['x-real-ip']) {
    return String(req.headers['x-real-ip']).trim();
  }
  return (req.socket && req.socket.remoteAddress) || '';
}

async function parseBody(req) {
  if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
    return req.body;
  }
  if (typeof req.body === 'string' && req.body.length > 0) {
    return Object.fromEntries(new URLSearchParams(req.body));
  }
  if (req.readable) {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    if (raw) {
      return Object.fromEntries(new URLSearchParams(raw));
    }
  }
  return {};
}

async function sendToEndpoints(endpoints, data) {
  const params = new URLSearchParams(data);
  const requestId = crypto
    .createHash('sha1')
    .update(String(Math.floor(Date.now() / 1000)) + params.toString())
    .digest('hex');

  params.set('requestId', requestId);
  const body = params.toString();

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0'
        },
        body,
        signal: controller.signal
      });
      clearTimeout(timeout);

      const text = await response.text();
      console.log(`[Webvork] ${endpoint} -> HTTP ${response.status}: ${text}`);

      if (response.ok) {
        try {
          const json = JSON.parse(text);
          if (json && json.status && json.status !== 'error') {
            return true;
          }
        } catch (_) {
          // Try next endpoint if response is not valid JSON
        }
      }
    } catch (err) {
      console.error(`[Webvork] ${endpoint} error:`, err && err.message ? err.message : err);
    }
  }
  return false;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(200).json({ status: 'ok', message: 'Sedamin lead endpoint ready' });
    return;
  }

  const body = await parseBody(req);
  const trim = (val) => (val ? String(val).trim() : '');

  console.log('[Lead] Incoming POST:', {
    offer_id: trim(body.offer_id),
    country: trim(body.country),
    lang: trim(body.lang),
    hasName: Boolean(trim(body.name)),
    hasPhone: Boolean(trim(body.phone)),
    tokenSuffix: TOKEN.slice(-4)
  });

  const pageUrl = trim(body.url);
  const data = {
    token: TOKEN,
    offer_id: trim(body.offer_id),
    name: trim(body.name),
    phone: trim(body.phone),
    country: trim(body.country),
    lang: trim(body.lang),
    utm_source: trim(body.utm_source),
    utm_medium: trim(body.utm_medium),
    utm_campaign: trim(body.utm_campaign),
    utm_content: trim(body.utm_content),
    utm_term: trim(body.utm_term),
    ip: getIp(req)
  };

  const refererHeader = req.headers.referer || '/';
  const referer = refererHeader.includes('order.php') ? '/' : refererHeader.split('?')[0];

  if (!data.offer_id) {
    res.writeHead(302, { Location: `${referer}?error=offer` });
    res.end();
    return;
  }
  if (!data.phone) {
    res.writeHead(302, { Location: `${referer}?error=phone` });
    res.end();
    return;
  }
  if (!data.country) {
    res.writeHead(302, { Location: `${referer}?error=country` });
    res.end();
    return;
  }

  const endpoints = [ENDPOINT_1, ENDPOINT_2];

  for (let attempt = 0; attempt < 3; attempt++) {
    const ok = await sendToEndpoints(endpoints, data);
    if (ok) break;
  }

  const qIndex = pageUrl.indexOf('?');
  const queryString = qIndex !== -1 ? pageUrl.slice(qIndex) : '';

  res.writeHead(302, { Location: `/sedamin/sedaminsuccess.html${queryString}` });
  res.end();
};
