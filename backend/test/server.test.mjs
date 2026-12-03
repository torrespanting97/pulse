import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { serve } from '@hono/node-server';
import { app } from '../dist/server.js';

const PORT = 3456;
const BASE = `http://127.0.0.1:${PORT}`;
let server;

before(() => { server = serve({ fetch: app.fetch, port: PORT }); });
after(() => server.close());

async function checkout(deviceId = 'PLAZA-OUT-01', tierId = 'std') {
  const r = await fetch(`${BASE}/api/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId, tierId, customerPhone: '8112345678', metadata: { ticketId: 'B-4821' } }) });
  const txt = await r.text();
  assert.equal(r.status, 200, txt);
  return JSON.parse(txt);
}

describe('pulso backend', () => {
  test('GET /api/devices trae las 4 verticales', async () => {
    const d = await (await fetch(`${BASE}/api/devices`)).json();
    assert.deepEqual(Object.keys(d).sort(), ['EV-CHARGER-02', 'LOCKER-04', 'PARQ-MTY-12', 'PLAZA-OUT-01']);
  });
  test('checkout rechaza teléfono inválido y dispositivo inválido', async () => {
    const badPhone = await fetch(`${BASE}/api/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'PLAZA-OUT-01', customerPhone: '123' }) });
    assert.equal(badPhone.status, 400);
    const badDevice = await fetch(`${BASE}/api/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'NOPE', customerPhone: '8112345678' }) });
    assert.equal(badDevice.status, 404);
  });
  test('checkout -> webhook ACREDITADO ejecuta y el 2º webhook es idempotente', async () => {
    const order = await checkout();
    assert.equal(order.amount, 1);
    assert.match(order.numericRef, /^\d{7}$/);
    const hook = (ref) => fetch(`${BASE}/webhooks/pey`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ referenciaNumerica: ref, estatus: 'ACREDITADO' }) });
    const first = await (await hook(order.numericRef)).json();
    assert.equal(first.ok, true);
    assert.equal(first.executed.action, 'PULSE');
    const second = await (await hook(order.numericRef)).json();
    assert.equal(second.idempotent, true);
    assert.equal(second.status, 'EXECUTED');
    const stored = await (await fetch(`${BASE}/api/orders/${order.numericRef}`)).json();
    assert.equal(stored.status, 'EXECUTED');
    assert.ok(stored.executedAt);
  });
  test('webhook con estatus no pagado no ejecuta; orden desconocida 404', async () => {
    const order = await checkout('LOCKER-04', 'open');
    const pending = await (await fetch(`${BASE}/webhooks/pey`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ referenciaNumerica: order.numericRef, estatus: 'PENDIENTE' }) })).json();
    assert.equal(pending.ignoredStatus, 'PENDIENTE');
    const missing = await fetch(`${BASE}/webhooks/pey`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ referenciaNumerica: '0000000', estatus: 'ACREDITADO' }) });
    assert.equal(missing.status, 404);
  });
  test('TIMER (EV) y CLOUD_ONLY (parquímetro) despachan sin MQTT', async () => {
    const ev = await checkout('EV-CHARGER-02', 'demo15');
    const evHook = await (await fetch(`${BASE}/webhooks/pey`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ referenciaNumerica: ev.numericRef, estatus: 'LIQUIDADO' }) })).json();
    assert.equal(evHook.executed.action, 'TIMER');
    assert.equal(evHook.executed.durationSec, 15);
    const parq = await checkout('PARQ-MTY-12', '30m');
    const parqHook = await (await fetch(`${BASE}/webhooks/pey`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ referenciaNumerica: parq.numericRef, estatus: 'PAID' }) })).json();
    assert.equal(parqHook.dispatch.mode, 'cloud-only');
  });
});
