import { query, queryAll } from './db.js';
import { signPayload } from './cryptoUtils.js';

function isAllowedWebhookUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host === '0.0.0.0' ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function dispatchWebhooks(appId, event, data = {}, { forceWebhookId = null } = {}) {
  const hooks = forceWebhookId
    ? await queryAll('SELECT * FROM webhooks WHERE id = $1 AND app_id = $2', [forceWebhookId, appId])
    : await queryAll('SELECT * FROM webhooks WHERE app_id = $1 AND active = 1', [appId]);

  const results = [];
  for (const hook of hooks) {
    let events = [];
    try {
      events = JSON.parse(hook.events || '[]');
    } catch {
      events = [];
    }
    if (!forceWebhookId && !events.includes(event) && !events.includes('*')) {
      continue;
    }

    const bodyObj = {
      brand: 'ADAM CORP KEY AUTH',
      event,
      app_id: appId,
      timestamp: new Date().toISOString(),
      data
    };
    const payloadStr = JSON.stringify(bodyObj);

    if (!isAllowedWebhookUrl(hook.url)) {
      await query(
        `INSERT INTO webhook_deliveries (webhook_id, app_id, event, payload, status_code, response_text)
         VALUES ($1, $2, $3, $4, 0, 'Blocked: invalid or restricted destination URL')`,
        [hook.id, appId, event, payloadStr]
      );
      results.push({ id: hook.id, ok: false, status: 0, error: 'Restricted URL' });
      continue;
    }

    const signature = hook.secret ? signPayload(payloadStr, hook.secret) : '';
    let statusCode = 0;
    let responseText = '';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'AdamCorpKeyAuth-Webhook/1.3',
          'X-AdamCorp-Event': event,
          ...(signature ? { 'X-AdamCorp-Signature': `sha256=${signature}` } : {})
        },
        body: payloadStr,
        signal: controller.signal
      });
      clearTimeout(timeout);
      statusCode = res.status;
      responseText = (await res.text()).slice(0, 400);
    } catch (err) {
      statusCode = 0;
      responseText = String(err.name === 'AbortError' ? 'Request timed out (5s)' : err.message).slice(0, 400);
    }

    await query(
      `UPDATE webhooks SET last_status = $1, last_triggered = NOW() WHERE id = $2`,
      [statusCode, hook.id]
    );
    await query(
      `INSERT INTO webhook_deliveries (webhook_id, app_id, event, payload, status_code, response_text)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [hook.id, appId, event, payloadStr, statusCode, responseText]
    );

    results.push({ id: hook.id, ok: statusCode >= 200 && statusCode < 300, status: statusCode, response: responseText });
  }
  return results;
}
