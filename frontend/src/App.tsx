import { useEffect, useRef, useState } from 'react';
import type { DevicesConfig, OrderResponse } from './types';
import Landing from './pages/Landing';
import DynamicCheckout from './components/DynamicCheckout';
import HardwareMonitor, { type HardwareState } from './components/HardwareMonitor';

const API_URL = import.meta.env.VITE_API_URL || '';

function useHashRoute() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

export default function App() {
  const hash = useHashRoute();
  const isDemo = hash.startsWith('#/app');
  const [devices, setDevices] = useState<DevicesConfig>({});
  const [selectedId, setSelectedId] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [activeOrder, setActiveOrder] = useState<OrderResponse | null>(null);
  const [hardwareState, setHardwareState] = useState<HardwareState>('IDLE');
  const [logs, setLogs] = useState<string[]>([]);
  const [lastPayload, setLastPayload] = useState<unknown>(null);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [simulated, setSimulated] = useState(false);
  const [qrData, setQrData] = useState<{ qrString?: string | null; qrImage?: string | null; simulated?: boolean } | null>(null);
  const [qrError, setQrError] = useState('');
  const [selectedDurationSec, setSelectedDurationSec] = useState(0);
  const sseRef = useRef<EventSource | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const addLog = (msg: string) => setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 9)]);

  useEffect(() => {
    fetch(`${API_URL}/api/devices`).then((r) => r.json()).then((data: DevicesConfig) => {
      setDevices(data);
      const first = Object.keys(data)[0];
      if (first) { setSelectedId(first); setSelectedDurationSec(data[first].pricing[0]?.durationSec || 0); }
    }).catch(() => addLog('No se pudo cargar /api/devices — ¿backend en :3000?'));
    return () => { sseRef.current?.close(); if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const device = devices[selectedId];

  function handleSelectDevice(id: string) {
    sseRef.current?.close();
    setSelectedId(id); setInputValue(''); setActiveOrder(null); setHardwareState('IDLE');
    setLastPayload(null); setRemainingSec(null); setSimulated(false); setSelectedDurationSec(devices[id]?.pricing[0]?.durationSec || 0);
  }

  function handleOrder(order: OrderResponse) {
    setActiveOrder(order); setSimulated(order.simulated); setQrData(null); setQrError('');
    const sse = new EventSource(`${API_URL}/api/stream/${order.numericRef}`);
    sseRef.current = sse;
    sse.onmessage = (ev) => {
      const parsed = JSON.parse(ev.data);
      if (parsed.event === 'PAYMENT_CONFIRMED') {
        setHardwareState('ACTIVE');
        setLastPayload(parsed.dispatch?.payload || parsed.commandPayload || parsed.order);
        addLog(`WEBHOOK PEY -> ACREDITADO. Ejecutando ${parsed.commandPayload?.action || parsed.dispatch?.payload?.action} · idempotencia: 2º webhook no re-ejecuta`);
        sse.close();
        const action = parsed.dispatch?.payload?.action as string | undefined;
        const dur = parsed.dispatch?.payload?.durationSec as number | undefined;
        if (action === 'PULSE') setTimeout(() => setHardwareState('IDLE'), 4000);
        if (action === 'TIMER' && dur) {
          setRemainingSec(dur);
          let left = dur;
          timerRef.current = setInterval(() => {
            left -= 1; setRemainingSec(left);
            if (left <= 0) { if (timerRef.current) clearInterval(timerRef.current); setHardwareState('IDLE'); setRemainingSec(null); addLog('TIMER -> OFF (duración cumplida)'); }
          }, 1000);
        }
      }
    };
    sse.onerror = () => { /* EventSource reintenta solo */ };
  }

  async function generateRealQr() {
    if (!activeOrder) return;
    setQrError('');
    const res = await fetch(`${API_URL}/api/orders/${activeOrder.numericRef}/qr`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) { setQrError(data.error || 'No se pudo generar el QR'); return; }
    setQrData(data);
    addLog(data.simulated ? 'QR solicitado en modo simulado (sin PEY_API_KEY)' : `QR CoDi real generado (IDC: ${data.qrId})`);
  }

  async function simulateWebhook() {
    if (!activeOrder) return;
    addLog('Simular Webhook Pey -> POST /api/demo/simulate (ejecuta por el mismo camino que el webhook real)');
    await fetch(`${API_URL}/api/demo/simulate`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numericRef: activeOrder.numericRef }),
    });
  }

  if (!isDemo) return <Landing onOpenDemo={() => { window.location.hash = '#/app'; }} />;

  if (!device) return <div className="p-8 font-sans bg-slate-950 text-slate-100 min-h-screen">Cargando módulos de Pulso… (¿backend en http://localhost:3000?)</div>;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <button onClick={() => { window.location.hash = '#/'; }} className="text-2xl font-bold tracking-tight text-emerald-400">PULSO <span className="text-slate-400 font-normal text-base">| Pasarela CoDi + Pey</span></button>
            <p className="text-sm text-slate-400">Una sola infraestructura para activar equipos físicos y servicios urbanos sin comisiones.</p>
          </div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Verticales">
            {Object.entries(devices).map(([id, dev]) => (
              <button key={id} onClick={() => handleSelectDevice(id)} style={selectedId === id ? { background: dev.ui?.theme?.primary || '#10b981', color: '#0f172a' } : undefined}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${selectedId === id ? '' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>{dev.vertical}</button>
            ))}
          </div>
        </header>

        <main className="grid md:grid-cols-2 gap-8 mt-8">
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <span className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">{selectedId} • {device.actionType}</span>
            <h2 className="text-xl font-bold mt-1">{device.title}</h2>
            <p className="text-sm text-slate-400 mb-6">{device.subtitle}</p>
            {!activeOrder ? (
              <DynamicCheckout key={selectedId} deviceId={selectedId} device={device} onLog={addLog} onOrder={handleOrder} onInputChange={setInputValue} onTierChange={(d) => setSelectedDurationSec(d)} />
            ) : (
              <div className="text-center space-y-4 py-4">
                {hardwareState === 'IDLE' ? (
                  <>
                    <div className="inline-block px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold">Esperando aprobación en tu app bancaria…</div>
                    <p className="text-sm text-slate-300">Aprueba la notificación push por <strong>${activeOrder.amount.toFixed(2)} MXN</strong> en tu app bancaria.</p>
                    {simulated ? (
                      <div className="bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs rounded-xl p-3 text-left">
                        <strong>MODO SIMULADO — no se envió ningún push real.</strong><br />Sin PEY_API_KEY el backend no llama a Pey. Para el pago real sigue docs/PEY_REAL.md (API key + cuenta bancaria + URL pública).
                      </div>
                    ) : (
                      <div className="bg-slate-950 border border-slate-700 text-xs rounded-xl p-3 text-left font-mono break-all">
                        Push CoDi enviado vía Pey.<br />transactionId: {activeOrder.transactionId}<br />codiId (Banxico): {activeOrder.codiId}<br />Expira en 360 s.
                      </div>
                    )}
                    {qrData?.qrImage && <img src={`data:image/png;base64,${qrData.qrImage}`} alt="QR CoDi real" className="mx-auto w-48 rounded-xl bg-white p-2" />}
                    {qrData && !qrData.simulated && <p className="text-xs text-slate-400">QR real · expira en 30 min (un QR CoDi se puede pagar varias veces).</p>}
                    {qrData?.qrString && <div className="bg-white text-slate-950 font-mono text-[10px] p-3 rounded-xl break-all text-left">{qrData.qrString}</div>}
                    {qrData?.simulated && <p className="text-xs text-amber-300">QR en modo simulado: sin PEY_API_KEY no hay QR real.</p>}
                    {qrError && <p className="text-xs text-red-400">{qrError}</p>}
                    <p className="text-xs text-slate-500">Ref: {activeOrder.numericRef}</p>
                    <div className="pt-2 flex flex-col gap-2 items-center">
                      <button onClick={generateRealQr} className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg border border-slate-700">Generar QR CoDi real (respaldo)</button>
                      <button onClick={simulateWebhook} className="text-xs bg-slate-800 hover:bg-slate-700 text-emerald-400 px-4 py-2 rounded-lg border border-slate-700">⚡ Simular Webhook Pey (Modo Juez / Sandbox)</button>
                      <p className="text-xs text-slate-500 mt-2">Sin saldo bancario: dispara el webhook de prueba con candado de idempotencia.</p>
                    </div>
                  </>
                ) : (
                  <div className="py-6 space-y-2">
                    <div className="text-4xl">✅</div>
                    <h3 className="text-xl font-bold" style={{ color: device.ui?.theme?.primary || "#10b981" }}>{device.ui?.successTitle || "¡Pago Confirmado!"}</h3>
                    <p className="text-sm text-slate-300">{device.ui?.successBody || `Dispositivo ${selectedId} activado sin comisiones.`}</p>
                    <button onClick={() => { sseRef.current?.close(); setActiveOrder(null); setHardwareState('IDLE'); setRemainingSec(null); }} className="mt-4 text-xs text-slate-400 underline">Hacer otra operación</button>
                  </div>
                )}
              </div>
            )}
          </section>
          <HardwareMonitor device={device} deviceId={selectedId} state={hardwareState} inputValue={inputValue} logs={logs} lastPayload={lastPayload} remainingSec={remainingSec} selectedDurationSec={selectedDurationSec} />
        </main>
        <p className="text-center text-xs text-slate-500 mt-8">Pulso v1.0.0 · Prueba en 30 s: elige vertical → celular 10 dígitos → “Enviar cobro” → “Simular Webhook Pey”.</p>
      </div>
    </div>
  );
}
