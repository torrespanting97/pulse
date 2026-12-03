import type { DeviceConfig } from '../types';
import VerticalVisual from './VerticalVisual';

export type HardwareState = 'IDLE' | 'ACTIVE';

interface Props {
  device: DeviceConfig;
  deviceId: string;
  state: HardwareState;
  inputValue: string;
  logs: string[];
  lastPayload: unknown;
  remainingSec: number | null;
  selectedDurationSec: number;
}

export default function HardwareMonitor({ device, deviceId, state, inputValue, logs, lastPayload, remainingSec, selectedDurationSec }: Props) {
  const active = state === 'ACTIVE';
  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
      <div>
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Monitor en vivo — Estado del actuador / servicio</h3>
        <VerticalVisual device={device} state={state} inputValue={inputValue} remainingSec={remainingSec} selectedDurationSec={selectedDurationSec} />
        <div className="text-xs font-mono text-slate-400 mt-3 text-center">
          PROTOCOLO: {device.hardware.protocol} {device.hardware.topic ? `(${device.hardware.topic})` : ''}
        </div>
        {device.ui?.features && (
          <ul className="mt-3 space-y-1">
            {device.ui.features.map((f) => (
              <li key={f} className="text-xs text-slate-400 flex gap-2"><span style={{ color: device.ui?.theme?.primary || '#10b981' }}>✓</span>{f}</li>
            ))}
          </ul>
        )}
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
