import type { DispatchResult, Order } from './types.js';

// Almacén en memoria con candado de idempotencia.
// Migración a SQLite/Turso: sustituir este Map por una tabla orders
// con UNIQUE(numericRef) y status CHECK; el resto del código no cambia.
export const orders = new Map<string, Order>();
export const dispatchLog: DispatchResult[] = [];
export interface WebhookLogEntry { at: string; type: string; numRef: string; transactionId?: string; amount?: number; accepted: boolean; detail: string; raw: unknown }
export const webhookLog: WebhookLogEntry[] = [];
export const seenWebhookIds = new Set<string>();
export function logWebhook(e: WebhookLogEntry) { webhookLog.unshift(e); if (webhookLog.length > 50) webhookLog.pop(); }

export function logDispatch(r: DispatchResult) {
  dispatchLog.unshift(r);
  if (dispatchLog.length > 100) dispatchLog.pop();
}
