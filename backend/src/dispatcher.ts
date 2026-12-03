import mqtt from 'mqtt';
import { MQTT_BROKER, MQTT_ENABLED } from './config.js';
import { logDispatch } from './store.js';
import type { CommandPayload, DeviceConfig, DispatchResult, Order } from './types.js';

let client: ReturnType<typeof mqtt.connect> | null = null;
let connected = false;

if (MQTT_ENABLED) {
  try {
    client = mqtt.connect(MQTT_BROKER, { connectTimeout: 3000, reconnectPeriod: 5000 });
    client.on('connect', () => { connected = true; console.log(`[mqtt] conectado a ${MQTT_BROKER}`); });
    client.on('error', (e) => console.warn('[mqtt] error (se sigue en modo simulado):', (e as Error).message));
    client.on('offline', () => { connected = false; });
  } catch (e) {
    console.warn('[mqtt] no se pudo iniciar, modo simulado:', (e as Error).message);
  }
} else {
  console.log('[mqtt] deshabilitado (sin MQTT_BROKER). Los dispatch se registran como simulated/cloud-only.');
}

export function mqttConnected() { return connected; }

/**
 * Despacho modular. Agregar un vertical nuevo NO toca este archivo
 * salvo que su protocolo sea nuevo: el dispositivo ya trae protocol/topic.
 * - MQTT: publica pulso/{DEVICE}/cmd con el payload JSON.
 * - TIMER: publica ON y programa OFF a los durationSec (mismo topic, action OFF).
 * - WEBHOOK: POST al url del dispositivo.
 * - NONE / CLOUD_ONLY: no hay hardware; queda registrado como cloud-only.
 * Si el broker no está conectado, se registra como simulated (el monitor
 * reacciona igual al mismo evento SSE) y NO se pierde la orden.
 */
export async function dispatch(deviceId: string, device: DeviceConfig, order: Order): Promise<DispatchResult> {
  const payload: CommandPayload = {
    orderId: order.orderId,
    numericRef: order.numericRef,
    action: order.actionType,
    durationSec: order.durationSec,
    pulseMs: device.hardware?.pulseMs || 1500,
    metadata: order.metadata,
  };
  const at = new Date().toISOString();
  let result: DispatchResult;

  if (device.hardware?.protocol === 'MQTT' && device.hardware.topic) {
    if (client && connected) {
      client.publish(device.hardware.topic, JSON.stringify(payload));
      if (order.actionType === 'TIMER' && order.durationSec > 0) {
        setTimeout(() => {
          client?.publish(device.hardware.topic!, JSON.stringify({ ...payload, action: 'OFF' as never }));
        }, order.durationSec * 1000);
      }
      result = { deviceId, protocol: 'MQTT', topic: device.hardware.topic, delivered: true, mode: 'mqtt', payload, detail: `Publicado en ${device.hardware.topic}`, at };
    } else {
      result = { deviceId, protocol: 'MQTT', topic: device.hardware.topic, delivered: false, mode: 'simulated', payload, detail: `Broker no conectado; comando registrado como simulado en ${device.hardware.topic}`, at };
    }
  } else if (device.hardware?.protocol === 'WEBHOOK' && device.hardware.url) {
    try {
      const res = await fetch(device.hardware.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      result = { deviceId, protocol: 'WEBHOOK', delivered: res.ok, mode: 'webhook', payload, detail: `POST ${device.hardware.url} -> ${res.status}`, at };
    } catch (e) {
      result = { deviceId, protocol: 'WEBHOOK', delivered: false, mode: 'simulated', payload, detail: `Webhook falló: ${(e as Error).message}`, at };
    }
  } else {
    result = { deviceId, protocol: device.hardware?.protocol || 'NONE', delivered: true, mode: 'cloud-only', payload, detail: 'CLOUD_ONLY: activación registrada en nube, sin hardware físico', at };
  }
  logDispatch(result);
  return result;
}
