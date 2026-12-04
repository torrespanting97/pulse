import crypto from 'node:crypto';

/**
 * Verificación Standard Webhooks (docs.pey.mx/docs/webhooks/introduction/).
 * El secreto de Pey viene como `whsec_<base64>` y la clave HMAC son los BYTES
 * decodificados, no el texto literal: usar el texto tal cual hace que TODOS
 * los webhooks reales fallen con "firma inválida" (detectado en vivo 3 dic 2026).
 * Secretos sin prefijo `whsec_` se usan tal cual (compatibilidad con pruebas).
 */
export function webhookSigningKey(secret: string): Buffer {
  if (secret.startsWith('whsec_')) {
    try {
      const decoded = Buffer.from(secret.slice('whsec_'.length), 'base64');
      if (decoded.length) return decoded;
    } catch { /* cae al uso literal */ }
  }
  return Buffer.from(secret, 'utf-8');
}

export function verifyWebhookSignature(secret: string | undefined, rawBody: string, headers: Record<string, string | undefined>): 'ok' | 'not-configured' | 'fail' {
  if (!secret) return 'not-configured';
  const id = headers['webhook-id'];
  const ts = headers['webhook-timestamp'];
  const sigHeader = headers['webhook-signature'];
  if (!id || !ts || !sigHeader) return 'fail';
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return 'fail';
  const signed = `${id}.${ts}.${rawBody}`;
  const expected = crypto.createHmac('sha256', webhookSigningKey(secret)).update(signed).digest('base64');
  for (const part of sigHeader.split(' ')) {
    const [, sig] = part.split(',');
    if (!sig) continue;
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return 'ok';
  }
  return 'fail';
}
