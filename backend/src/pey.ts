import { PEY_API_KEY, PEY_BANK_ACCOUNT_ID, PEY_BASE_URL } from './config.js';

/**
 * Cliente Pey — contrato REAL según https://docs.pey.mx/openapi.json (v. 2026-10-20).
 * La v1.0 enviaba campos inventados (celularCliente/monto/concepto/referenciaNumerica)
 * que Pey rechaza con 400 INCOMPLETE_PARAMETERS. Los campos reales son:
 *
 *   POST /codi/pn  { amount, phoneNumber, concept, numRef, expiration?, bankAccountId?, metadata? }
 *     -> 200 { transactionId (ULID), codiId (folio Banxico, 20 dígitos) }
 *   POST /codi/qr  { amount, concept, numRef, expiration?, generateImage?, bankAccountId?, metadata? }
 *     -> 201 { id (IDC Banxico), qrString, qrImage? }
 *   GET  /transaction/{id} -> { id, status: PENDING|PAID, amount, paymentMethod: CODI, payableType: API_CODI_PN|API_CODI_QR }
 *
 * Webhook real (header `webhook-signature: v1,…`):
 *   { type: "codi.pn.payment_received" | "codi.qr.payment_received",
 *     numRef, transactionId, amount, concept, datePaid, apiKeyId, codiQrId? }
 * No hay sandbox en Pey: las pruebas reales son en producción con montos pequeños ($0.01–$1).
 * Sin PEY_API_KEY NO se llama a la red y se devuelve simulated:true — nunca un QR falso.
 */

export interface PeyPushRequest {
  amount: number;
  phoneNumber: string;
  concept: string;
  numRef: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface PeyPushResponse {
  simulated: boolean;
  transactionId?: string;
  codiId?: string;
  raw?: unknown;
}

/**
 * La documentación de Pey muestra la metadata como customData1..customData5
 * (strings de hasta 100 caracteres). Mapeamos nuestros pares clave/valor a
 * customData1..5 en orden, truncando a 100 caracteres; lo demás se descarta.
 */
export function toPeyMetadata(input?: Record<string, string | number | boolean>): Record<string, string> | undefined {
  if (!input) return undefined;
  const out: Record<string, string> = {};
  Object.values(input).slice(0, 5).forEach((v, i) => { out[`customData${i + 1}`] = String(v).slice(0, 100); });
  return Object.keys(out).length ? out : undefined;
}

export interface PeyQrResponse {
  simulated: boolean;
  id?: string;
  qrString?: string;
  qrImage?: string | null;
  raw?: unknown;
}

async function peyFetch(path: string, body: unknown): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(`${PEY_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${PEY_API_KEY}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = (raw as { error?: { message?: string; type?: string } }).error;
      throw new Error(`Pey ${res.status}: ${err?.message || JSON.stringify(raw).slice(0, 300)} (${err?.type || 'unknown'})`);
    }
    return raw;
  } finally {
    clearTimeout(t);
  }
}

export async function sendCodiPush(req: PeyPushRequest): Promise<PeyPushResponse> {
  if (!PEY_API_KEY) return { simulated: true };
  const body: Record<string, unknown> = {
    amount: req.amount,
    phoneNumber: req.phoneNumber,
    concept: req.concept.slice(0, 40),
    numRef: req.numRef,
    expiration: 360, // mínimo permitido por Pey para /codi/pn
    ...(PEY_BANK_ACCOUNT_ID ? { bankAccountId: PEY_BANK_ACCOUNT_ID } : {}),
    ...(toPeyMetadata(req.metadata) ? { metadata: toPeyMetadata(req.metadata) } : {}),
  };
  const raw = (await peyFetch('/codi/pn', body)) as { transactionId?: string; codiId?: string };
  return { simulated: false, transactionId: raw.transactionId, codiId: raw.codiId, raw };
}

export async function createCodiQr(req: { amount: number; concept: string; numRef: string; generateImage?: boolean; metadata?: Record<string, string | number | boolean> }): Promise<PeyQrResponse> {
  if (!PEY_API_KEY) return { simulated: true };
  const raw = (await peyFetch('/codi/qr', {
    amount: req.amount,
    concept: req.concept.slice(0, 40),
    numRef: req.numRef,
    expiration: 1800, // 30 min: un QR CoDi se puede pagar VARIAS veces; sin expiración la ventana de doble pago es infinita. 0 = no expira (no usar en Pulso).
    generateImage: req.generateImage ?? false,
    ...(PEY_BANK_ACCOUNT_ID ? { bankAccountId: PEY_BANK_ACCOUNT_ID } : {}),
    ...(toPeyMetadata(req.metadata) ? { metadata: toPeyMetadata(req.metadata) } : {}),
  })) as { id?: string; qrString?: string; qrImage?: string | null };
  return { simulated: false, id: raw.id, qrString: raw.qrString, qrImage: raw.qrImage, raw };
}

/** Confirmación en Pey antes de ejecutar: un webhook avisa, GET /transaction/{id} prueba. */
export async function getTransaction(id: string): Promise<{ status: string; amount: number } | null> {
  if (!PEY_API_KEY) return null;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(`${PEY_BASE_URL}/transaction/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${PEY_API_KEY}` },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as { status?: string; amount?: number };
    return { status: raw.status || '', amount: raw.amount ?? 0 };
  } finally {
    clearTimeout(t);
  }
}
