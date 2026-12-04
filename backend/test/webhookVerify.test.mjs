import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyWebhookSignature, webhookSigningKey } from '../dist/webhookVerify.js';

function sign(secret, body, id = 'wh-test-1', ts = String(Math.floor(Date.now() / 1000))) {
  const sig = crypto.createHmac('sha256', webhookSigningKey(secret)).update(`${id}.${ts}.${body}`).digest('base64');
  return { 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': `v1,${sig}` };
}

describe('verificación Standard Webhooks', () => {
  test('secreto whsec_ usa la clave base64 decodificada, no el texto', () => {
    const rawKey = Buffer.from('clave-secreta-de-prueba-1234');
    const secret = 'whsec_' + rawKey.toString('base64');
    assert.deepEqual(webhookSigningKey(secret), rawKey);
    const body = '{"type":"codi.pn.payment_received"}';
    assert.equal(verifyWebhookSignature(secret, body, sign(secret, body)), 'ok');
    // Firmar con el texto literal (el bug de v1.2.3) debe FALLAR
    const literalSig = crypto.createHmac('sha256', Buffer.from(secret)).update(`wh-test-1.${sign(secret, body)['webhook-timestamp']}.${body}`).digest('base64');
    assert.equal(verifyWebhookSignature(secret, body, { 'webhook-id': 'wh-test-1', 'webhook-timestamp': sign(secret, body)['webhook-timestamp'], 'webhook-signature': `v1,${literalSig}` }), 'fail');
  });
  test('secreto sin prefijo se usa tal cual; sin secreto no se verifica', () => {
    const body = '{}';
    assert.equal(verifyWebhookSignature('test-secret-123', body, sign('test-secret-123', body)), 'ok');
    assert.equal(verifyWebhookSignature('test-secret-123', body, { 'webhook-id': 'x', 'webhook-timestamp': '1', 'webhook-signature': 'v1,AAAA' }), 'fail');
    assert.equal(verifyWebhookSignature(undefined, body, {}), 'not-configured');
  });
});
