import type { DeviceConfig } from '../types';

export type HardwareState = 'IDLE' | 'ACTIVE';

interface Props {
  device: DeviceConfig;
  deviceId: string;
  state: HardwareState;
  inputValue: string;
  logs: string[];
  lastPayload: unknown;
  remainingSec: number | null;
}

export default function HardwareMonitor({ device, deviceId, state, inputValue, logs, lastPayload, remainingSec }: Props) {
  const active = state === 'ACTIVE';
  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
      <div>
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Monitor en vivo — Estado del actuador / servicio</h3>
        <div className={`p-6 rounded-xl border-2 transition-all text-center ${active ? 'border-emerald-400 bg-emerald-500/20 shadow-lg shadow-emerald-500/10' : 'border-slate-800 bg-slate-950'}`}>
          <div className="text-xs font-mono text-slate-400 mb-1">
            PROTOCOLO: {device.hardware.protocol} {device.hardware.topic ? `(${device.hardware.topic})` : ''}
          </div>
          <div className="text-2xl font-black tracking-wide">{active ? '🟢 ACCIÓN EJECUTADA' : '⚪ EN ESPERA DE COBRO'}</div>
          {active && device.actionType === 'TIMER' && remainingSec !== null && (
            <div className="mt-2 text-emerald-300 font-mono">CARGANDO: {remainingSec}s restantes</div>
          )}
          {active && device.actionType === 'PULSE' && <div className="mt-2 text-emerald-300 font-mono">Relevador: CERRADO → ABIERTO (pulso {device.hardware.pulseMs || 1500} ms)</div>}
          {inputValue && <div className="mt-2 text-sm text-emerald-300 font-mono">Target: {inputValue}</div>}
          <div className="mt-2 text-xs text-slate-500">{deviceId} · {device.actionType}</div>
        </div>
        {lastPayload !== null && (
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-400 mb-2">Último payload (Webhook Pey → Dispatcher)</div>
            <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-emerald-300 overflow-x-auto">{JSON.stringify(lastPayload, null, 2)}</pre>
          </div>
        )}
      </div>
      <div className="mt-6">
        <div className="text-xs font-semibold text-slate-400 mb-2">Stream de eventos (Pey API → Webhook → MQTT)</div>
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 h-40 overflow-y-auto font-mono text-xs text-emerald-400 space-y-1">
          {logs.length === 0 ? <span className="text-slate-600">Esperando transacción…</span> : logs.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      </div>
    </section>
  );
}
