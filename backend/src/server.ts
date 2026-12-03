import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { streamSSE } from 'hono/streaming';
import crypto from 'node:crypto';
import { DEVICES, PEY_API_KEY, PEY_BANK_ACCOUNT_ID, PEY_WEBHOOK_SECRET, PORT, PUBLIC_URL } from './config.js';
import { dispatch, mqttConnected } from './dispatcher.js';
import { createCodiQr, getTransaction, sendCodiPush } from './pey.js';
import { dispatchLog, logWebhook, orders, seenWebhookIds, webhookLog } from './store.js';
import type { Order } from './types.js';

export const app = new Hono();
app.use('/*', cors());

const subscribers = new Map<string, Set<(data: string) => void>>();
function notifyClients(numericRef: string, payload: object) {
  const subs = subscribers.get(numericRef);
  if (!subs) return;
  const msg = JSON.stringify(payload);
  subs.forEach((send) => { try { send(msg); } catch { /* cliente desconectado */ } });
}

// Formato REAL de Pey (docs.pey.mx): type codi.pn.payment_received / codi.qr.payment_received.
// Se mantiene el formato legacy {referenciaNumerica, estatus: ACREDITADO} solo para
// pruebas manuales con curl; el botón "Simular" del frontend ya usa el formato real.
const REAL_PAID_TYPES = ['codi.pn.payment_received', 'codi.qr.payment_received'];
const LEGACY_PAID = ['ACREDITADO', 'LIQUIDADO', 'PAID'];

app.get('/', (c) => c.json({ service: 'pulso-codi', version: '1.2.0', status: 'ok', devices: Object.keys(DEVICES).length, mqtt: mqttConnected(), peyConfigured: Boolean(PEY_API_KEY) }));
app.get('/health', (c) => c.json({ ok: true, mqtt: mqttConnected(), devices: Object.keys(DEVICES), peyConfigured: Boolean(PEY_API_KEY) }));

/** Diagnóstico en 1 llamada: ¿por qué el pago real no llega? Ver docs/PEY_REAL.md */
app.get('/api/config/status', (c) => c.json({
  peyConfigured: Boolean(PEY_API_KEY),
  bankAccountConfigured: Boolean(PEY_BANK_ACCOUNT_ID),
  webhookSecretConfigured: Boolean(PEY_WEBHOOK_SECRET),
  webhookUrl: PUBLIC_URL ? `${PUBLIC_URL}/webhooks/pey` : '(sin PUBLIC_URL: Pey no puede llamar a localhost — despliega o usa un túnel)',
  mqtt: mqttConnected(),
  hint: !PEY_API_KEY
    ? 'MODO SIMULADO: sin PEY_API_KEY no se envía ningún push real. Crea la key en portal.mipey.mx/developers.'
    : 'Pey configurado. El push real expira a los 360 s; el webhook debe llegar a una URL pública HTTPS.',
}));
app.get('/api/devices', (c) => c.json(DEVICES));
app.get('/api/devices/:id', (c) => {
  const d = DEVICES[c.req.param('id')];
  return d ? c.json(d) : c.json({ error: 'Dispositivo no válido' }, 404);
});
app.get('/api/orders/:numericRef', (c) => {
  const o = orders.get(c.req.param('numericRef'));
  return o ? c.json(o) : c.json({ error: 'Orden no encontrada' }, 404);
});
app.get('/api/dispatch-log', (c) => c.json(dispatchLog.slice(0, 20)));
app.get('/api/webhooks/log', (c) => c.json(webhookLog.slice(0, 20)));

app.post('/api/checkout', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { deviceId, tierId, customerPhone, metadata } = body as Record<string, unknown>;
  const device = typeof deviceId === 'string' ? DEVICES[deviceId] : undefined;
  if (!device) return c.json({ error: 'Dispositivo no válido' }, 404);
  if (typeof customerPhone !== 'string' || !/^\d{10}$/.test(customerPhone)) {
    return c.json({ error: 'customerPhone debe ser 10 dígitos' }, 400);
  }
  const tier = device.pricing.find((p) => p.id === tierId) || device.pricing[0];
  const numericRef = Math.floor(1000000 + Math.random() * 9000000).toString();
  const orderId = crypto.randomUUID();
  const order: Order = {
    orderId, numericRef, deviceId: deviceId as string, amount: tier.amount,
    status: 'PENDING', actionType: device.actionType, durationSec: tier.durationSec,
    metadata: (metadata as Record<string, string>) || {}, createdAt: new Date().toISOString(),
  };
  orders.set(numericRef, order);
  // Si Pey falla (key inválida, CoDi no habilitado, teléfono inválido…), NO se finge
  // una pantalla de espera: se borra la orden y se devuelve el error real de Pey.
  let pey;
  try {
    pey = await sendCodiPush({
      amount: tier.amount,
      phoneNumber: customerPhone,
      concept: device.title.slice(0, 40),
      numRef: numericRef,
      metadata: { deviceId: deviceId as string, orderId, ...(order.metadata || {}) },
    });
  } catch (e) {
    orders.delete(numericRef);
    return c.json({ error: `Pey rechazó el cobro: ${(e as Error).message}`, simulated: false }, 502);
  }
  order.peyTransactionId = pey.transactionId;
  order.codiId = pey.codiId;
  return c.json({
    orderId, numericRef, amount: tier.amount, simulated: pey.simulated,
    transactionId: pey.transactionId ?? null, codiId: pey.codiId ?? null,
    qrFallback: null, // sin QR inventado: el QR real se genera con POST /api/orders/:ref/qr
  });
});

/** QR CoDi REAL de respaldo para una orden existente (POST /codi/qr). */
app.post('/api/orders/:numericRef/qr', async (c) => {
  const order = orders.get(c.req.param('numericRef'));
  if (!order) return c.json({ error: 'Orden no encontrada' }, 404);
  if (order.status !== 'PENDING') return c.json({ error: `Orden ya ${order.status}` }, 409);
  const device = DEVICES[order.deviceId];
  let qr;
  try {
    qr = await createCodiQr({ amount: order.amount, concept: device.title.slice(0, 40), numRef: order.numericRef, generateImage: true, metadata: { deviceId: order.deviceId, orderId: order.orderId, ...(order.metadata || {}) } });
  if (qr.id) order.codiQrId = qr.id;
  } catch (e) {
    return c.json({ error: `Pey rechazó el QR: ${(e as Error).message}` }, 502);
  }
  return c.json({ simulated: qr.simulated, qrId: qr.id ?? null, qrString: qr.qrString ?? null, qrImage: qr.qrImage ?? null, numericRef: order.numericRef, amount: order.amount, qrExpiresInSec: qr.simulated ? null : 1800 });
});

/**
 * Webhook Pey + candado de idempotencia. Segundo envío con la misma ref NO re-ejecuta.
 *
 * Formato REAL según docs.pey.mx/docs/webhooks/codi/qr/ y /codi/pn/ (anidado):
 *   { type: "codi.pn.payment_received" | "codi.qr.payment_received",
 *     data: { numRef, transactionId, codiQrId?, amount, concept, datePaid, bankAccountId?, metadata? } }
 * Se acepta también el formato plano { type, numRef, transactionId, amount } (OpenAPI de
 * ejemplo) y el legacy { referenciaNumerica, estatus } solo para curl manual.
 *
 * Verificación Standard Webhooks (docs.pey.mx/docs/webhooks/introduction/): si hay
 * PEY_WEBHOOK_SECRET, se verifica `webhook-signature: v1,<base64 HMAC-SHA256>`
 * sobre `${webhook-id}.${webhook-timestamp}.${rawBody}` con tolerancia de 5 min.
 * Sin secreto, se acepta el webhook y se registra la advertencia (modo demo).
 * Además, cada `webhook-id` se procesa una sola vez (reintentos de Pey hasta 3 días).
 * Si hay API key y transactionId, se confirma en Pey (GET /transaction/{id} debe ser
 * PAID y con el mismo monto) antes de ejecutar.
 */
function verifyWebhookSignature(rawBody: string, headers: Record<string, string | undefined>): 'ok' | 'not-configured' | 'fail' {
  if (!PEY_WEBHOOK_SECRET) return 'not-configured';
  const id = headers['webhook-id'];
  const ts = headers['webhook-timestamp'];
  const sigHeader = headers['webhook-signature'];
  if (!id || !ts || !sigHeader) return 'fail';
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return 'fail';
  const signed = `${id}.${ts}.${rawBody}`;
  const expected = crypto.createHmac('sha256', PEY_WEBHOOK_SECRET).update(signed).digest('base64');
  for (const part of sigHeader.split(' ')) {
    const [, sig] = part.split(',');
    if (!sig) continue;
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return 'ok';
  }
  return 'fail';
}

async function executePaidOrder(order: Order, transactionId: string | undefined, source: string) {
  order.status = 'EXECUTED';
  order.executedAt = new Date().toISOString();
  if (transactionId) order.peyTransactionId = transactionId;
  const device = DEVICES[order.deviceId];
  const executed = await dispatch(order.deviceId, device, order);
  notifyClients(order.numericRef, { event: 'PAYMENT_CONFIRMED', order, commandPayload: executed.payload, dispatch: executed });
  return executed;
}

app.post('/webhooks/pey', async (c) => {
  const rawBody = await c.req.text();
  const body = (rawBody ? JSON.parse(rawBody) : {}) as Record<string, unknown>;
  const data = (body.data as Record<string, unknown> | undefined) ?? body;
  const type = typeof body.type === 'string' ? body.type : '';
  const numericRef = String(data.numRef ?? body.referenciaNumerica ?? body.numericRef ?? '');
  const transactionId = typeof data.transactionId === 'string' ? data.transactionId : undefined;
  const codiQrId = typeof data.codiQrId === 'string' ? data.codiQrId : undefined;
  const amount = typeof data.amount === 'number' ? data.amount : undefined;
  const legacyStatus = body.estatus ?? body.status;
  const webhookId = c.req.header('webhook-id');
  const isRealPaid = REAL_PAID_TYPES.includes(type);
  const isLegacyPaid = typeof legacyStatus === 'string' && LEGACY_PAID.includes(legacyStatus.toUpperCase());
  const log = (accepted: boolean, detail: string) => logWebhook({ at: new Date().toISOString(), type: type || String(legacyStatus ?? 'sin-type'), numRef: numericRef, transactionId, amount, accepted, detail, raw: body });

  const sig = verifyWebhookSignature(rawBody, { 'webhook-id': webhookId, 'webhook-timestamp': c.req.header('webhook-timestamp'), 'webhook-signature': c.req.header('webhook-signature') });
  if (sig === 'fail') { log(false, 'Firma Standard Webhooks inválida'); return c.json({ ok: false, reason: 'Firma de webhook inválida' }, 400); }
  if (sig === 'not-configured') console.warn('[webhook] sin PEY_WEBHOOK_SECRET: firma no verificada (solo demo)');
  if (webhookId) {
    if (seenWebhookIds.has(webhookId)) { const dupOrder = orders.get(numericRef); log(true, `Idempotente por webhook-id ${webhookId}`); return c.json({ ok: true, idempotent: true, by: 'webhook-id', status: dupOrder?.status }); }
    seenWebhookIds.add(webhookId);
  }
  const order = orders.get(numericRef);
  if (!order) { log(false, 'Orden no encontrada para este numRef'); return c.json({ ok: false, reason: 'Orden no encontrada' }, 404); }
  if (order.status !== 'PENDING') { log(true, `Idempotente: orden ya ${order.status}, no se re-ejecuta`); return c.json({ ok: true, idempotent: true, status: order.status }); }
  if (!isRealPaid && !isLegacyPaid) { log(false, `Tipo/estatus no es pago: ${type || legacyStatus}`); return c.json({ ok: true, ignoredType: type || legacyStatus }); }
  if (amount !== undefined && amount !== order.amount) { log(false, `Monto no coincide: webhook ${amount} vs orden ${order.amount}`); return c.json({ ok: false, reason: 'Monto no coincide con la orden' }, 400); }
  if (codiQrId && order.codiQrId && codiQrId !== order.codiQrId) { log(false, `codiQrId no coincide: webhook ${codiQrId} vs orden ${order.codiQrId}`); return c.json({ ok: false, reason: 'QR no corresponde a la orden' }, 400); }
  if (PEY_API_KEY && transactionId && !transactionId.startsWith('SIM-')) {
    const txn = await getTransaction(transactionId);
    if (!txn || txn.status !== 'PAID' || txn.amount !== order.amount) {
      log(false, `Pey no confirma PAID para ${transactionId} (status=${txn?.status ?? '?'})`);
      return c.json({ ok: true, ignoredStatus: 'not-confirmed-by-pey', peyStatus: txn?.status ?? null });
    }
  }
  const executed = await executePaidOrder(order, transactionId, 'webhook');
  log(true, `Ejecutado: ${executed.mode} ${executed.detail}`);
  return c.json({ ok: true, executed: executed.payload, dispatch: executed });
});

// Atajo de demo: ejecuta directamente (sin fingir una firma de Pey) por el mismo
// camino de ejecución que el webhook, con su propia entrada en el log.
app.post('/api/demo/simulate', async (c) => {
  const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const numericRef = String(body.numericRef ?? body.numRef ?? '');
  const order = orders.get(numericRef);
  if (!order) return c.json({ ok: false, reason: 'Orden no encontrada' }, 404);
  if (order.status !== 'PENDING') return c.json({ ok: true, idempotent: true, status: order.status });
  const executed = await executePaidOrder(order, `SIM-${numericRef}`, 'demo-simulate');
  logWebhook({ at: new Date().toISOString(), type: 'demo-simulate', numRef: numericRef, transactionId: `SIM-${numericRef}`, amount: order.amount, accepted: true, detail: `Simulación demo: ${executed.mode}`, raw: body });
  return c.json({ ok: true, executed: executed.payload, dispatch: executed, simulated: true });
});

app.get('/api/stream/:numericRef', (c) => {
  const numericRef = c.req.param('numericRef');
  return streamSSE(c, async (stream) => {
    const send = (data: string) => stream.writeSSE({ data });
    if (!subscribers.has(numericRef)) subscribers.set(numericRef, new Set());
    subscribers.get(numericRef)!.add(send);
    const existing = orders.get(numericRef);
    if (existing?.status === 'EXECUTED') {
      await send(JSON.stringify({ event: 'PAYMENT_CONFIRMED', order: existing }));
    }
    stream.onAbort(() => { subscribers.get(numericRef)?.delete(send); });
    while (true) await stream.sleep(15000);
  });
});

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('/server.js') || process.argv[1]?.endsWith('server.ts')) {
  serve({ fetch: app.fetch, port: PORT });
  console.log(`Pulso Gateway corriendo en puerto ${PORT} — ${Object.keys(DEVICES).length} dispositivos — Pey: ${PEY_API_KEY ? 'configurado' : 'MODO SIMULADO (sin PEY_API_KEY)'}`);
}
