import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';

// Verifica que pey.ts envía EXACTAMENTE los campos reales de docs.pey.mx,
// interceptando fetch antes de importar el módulo (la key se lee al importar).
process.env.PEY_API_KEY = 'test-key-123';
process.env.PEY_BANK_ACCOUNT_ID = '01BANKACC';
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  calls.push({ url, body: JSON.parse(opts.body) });
  return { ok: true, json: async () => ({ transactionId: '01TXN', codiId: '12345678901234567890' }) };
};
const { sendCodiPush, createCodiQr } = await import('../dist/pey.js');

describe('pey.ts contrato real', () => {
  test('POST /codi/pn usa amount/phoneNumber/concept/numRef (no celularCliente/monto)', async () => {
    const r = await sendCodiPush({ amount: 1, phoneNumber: '8112345678', concept: 'Salida Principal - Plaza Paseo', numRef: '1234567', metadata: { deviceId: 'PLAZA-OUT-01', orderId: 'order-1', ticketId: 'B-4821' } });
    assert.equal(r.simulated, false);
    assert.equal(r.transactionId, '01TXN');
    assert.equal(r.codiId, '12345678901234567890');
    const call = calls[0];
    assert.equal(call.url, 'https://api.pey.mx/codi/pn');
    assert.deepEqual(Object.keys(call.body).sort(), ['amount', 'bankAccountId', 'concept', 'expiration', 'metadata', 'numRef', 'phoneNumber']);
    assert.deepEqual(call.body.metadata, { customData1: 'PLAZA-OUT-01', customData2: 'order-1', customData3: 'B-4821' });
    assert.equal(call.body.phoneNumber, '8112345678');
    assert.equal(call.body.numRef, '1234567');
    assert.equal(call.body.expiration, 360);
  });
  test('POST /codi/qr devuelve qrString real de Pey', async () => {
    globalThis.fetch = async (url, opts) => { calls.push({ url, body: JSON.parse(opts.body) }); return { ok: true, json: async () => ({ id: 'AB12CD34', qrString: '{"TYP":1,"IDC":"AB12CD34"}', qrImage: null }) }; };
    const r = await createCodiQr({ amount: 1, concept: 'Test', numRef: '7654321' });
    assert.equal(r.qrString, '{"TYP":1,"IDC":"AB12CD34"}');
    const qrCall = calls[calls.length - 1];
    assert.equal(qrCall.body.expiration, 1800); // QR con expiración: se puede pagar varias veces
  });
  test('error de Pey se propaga (checkout debe devolver 502, no fingir espera)', async () => {
    globalThis.fetch = async () => ({ ok: false, json: async () => ({ error: { message: 'Missing phoneNumber', type: 'INCOMPLETE_PARAMETERS' } }) });
    await assert.rejects(() => sendCodiPush({ amount: 1, phoneNumber: '8112345678', concept: 'x', numRef: '1' }), /INCOMPLETE_PARAMETERS/);
  });
});
after(() => { globalThis.fetch = realFetch; });
