import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { streamSSE } from 'hono/streaming';
import crypto from 'node:crypto';
import { DEVICES, PORT } from './config.js';
import { dispatch, mqttConnected } from './dispatcher.js';
import { sendCodiPush } from './pey.js';
import { dispatchLog, orders } from './store.js';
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

const PAID = ['ACREDITADO', 'LIQUIDADO', 'PAID'];
const isPaid = (s: unknown) => typeof s === 'string' && PAID.includes(s.toUpperCase());

app.get('/', (c) => c.json({ service: 'pulso-codi', version: '1.0.0', status: 'ok', devices: Object.keys(DEVICES).length, mqtt: mqttConnected() }));
app.get('/health', (c) => c.json({ ok: true, mqtt: mqttConnected(), devices: Object.keys(DEVICES) }));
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
  const pey = await sendCodiPush({
    celularCliente: customerPhone, monto: tier.amount,
    concepto: device.title.slice(0, 30), referenciaNumerica: numericRef,
  });
  return c.json({ orderId, numericRef, amount: tier.amount, simulated: pey.simulated, qrFallback: pey.qrString });
});

/** Webhook Pey + candado de idempotencia. Segundo envío con la misma ref NO re-ejecuta. */
app.post('/webhooks/pey', async (c) => {
  const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const numericRef = String(body.referenciaNumerica ?? body.numericRef ?? '');
  const status = body.estatus ?? body.status;
  const order = orders.get(numericRef);
  if (!order) return c.json({ ok: false, reason: 'Orden no encontrada' }, 404);
  if (order.status !== 'PENDING') {
    return c.json({ ok: true, idempotent: true, status: order.status });
  }
  if (!isPaid(status)) return c.json({ ok: true, ignoredStatus: status ?? null });
  order.status = 'EXECUTED';
  order.executedAt = new Date().toISOString();
  const device = DEVICES[order.deviceId];
  const executed = await dispatch(order.deviceId, device, order);
  notifyClients(numericRef, { event: 'PAYMENT_CONFIRMED', order, commandPayload: executed.payload, dispatch: executed });
  return c.json({ ok: true, executed: executed.payload, dispatch: executed });
});

// Atajo de demo: mismo código que el webhook, sin fingir que Pey lo envió.
app.post('/api/demo/simulate', async (c) => {
  const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const numericRef = String(body.numericRef ?? '');
  const order = orders.get(numericRef);
  if (!order) return c.json({ ok: false, reason: 'Orden no encontrada' }, 404);
  // Reutiliza la ruta del webhook para no duplicar la lógica de idempotencia.
  const res = await app.request('/webhooks/pey', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referenciaNumerica: numericRef, estatus: 'ACREDITADO' }),
  });
  const data = await res.json();
  return c.json(data, res.status === 404 ? 404 : 200);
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

// Solo arranca el servidor cuando se ejecuta directamente (tests importan `app` sin levantar puerto).
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('/server.js') || process.argv[1]?.endsWith('server.ts')) {
  serve({ fetch: app.fetch, port: PORT });
  console.log(`Pulso Gateway corriendo en puerto ${PORT} — ${Object.keys(DEVICES).length} dispositivos`);
}
