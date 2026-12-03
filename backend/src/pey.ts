import { PEY_API_KEY, PEY_API_URL } from './config.js';

export interface PeyPushRequest {
  celularCliente: string;
  monto: number;
  concepto: string;
  referenciaNumerica: string;
}

export interface PeyPushResponse {
  simulated: boolean;
  qrString?: string;
  raw?: unknown;
}

/**
 * Cliente aislado para Pey /codi/pn.
 * Sin PEY_API_KEY devuelve modo simulado (QR de respaldo) y NO llama a la red:
 * así los jueces pueden probar el flujo completo sin saldo ni credenciales.
 * Con clave, hace POST real con timeout de 10 s.
 */
export async function sendCodiPush(req: PeyPushRequest): Promise<PeyPushResponse> {
  const qrString = `CODI|${req.referenciaNumerica}|${req.monto.toFixed(2)}`;
  if (!PEY_API_KEY) return { simulated: true, qrString };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(PEY_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${PEY_API_KEY}` },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    });
    const raw = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Pey ${res.status}: ${JSON.stringify(raw).slice(0, 300)}`);
    const r = raw as Record<string, unknown>;
    return { simulated: false, qrString: typeof r.qrString === 'string' ? r.qrString : qrString, raw };
  } finally {
    clearTimeout(t);
  }
}
