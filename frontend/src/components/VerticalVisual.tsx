import type { DeviceConfig } from '../types';

export type HardwareState = 'IDLE' | 'ACTIVE';

interface Props {
  device: DeviceConfig;
  state: HardwareState;
  inputValue: string;
  remainingSec: number | null;
  selectedDurationSec: number;
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')} min` : `${s} s`;
}

/**
 * Visual por variante — TODO lo que ves aquí viene de `device.ui` en
 * config/devices.json (variant + theme + labels). Cambiar de vertical
 * es cambiar de bloque en el JSON, no de componente: un gimnasio puede
 * reutilizar `locker`, una cancha `meter`, etc. sin tocar código.
 */
export default function VerticalVisual({ device, state, inputValue, remainingSec, selectedDurationSec }: Props) {
  const ui = device.ui;
  const variant = ui?.variant || 'generic';
  const primary = ui?.theme?.primary || '#10b981';
  const accent = ui?.theme?.accent || '#6ee7b7';
  const active = state === 'ACTIVE';
  const label = active ? ui?.activeLabel || 'ACTIVO' : ui?.idleLabel || 'EN ESPERA';
  const shownSec = remainingSec ?? selectedDurationSec;

  const shell = (children: React.ReactNode) => (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono text-slate-400">{ui?.visual?.unit || device.vertical.toUpperCase()}</span>
        <span className="text-[11px] font-bold px-2 py-1 rounded-full" style={{ background: active ? primary : '#1e293b', color: active ? '#0f172a' : '#cbd5e1' }}>
          {active ? '● ACTIVO' : '○ EN ESPERA'}
        </span>
      </div>
      <div className="mt-3">{children}</div>
      <div className="mt-3 text-center text-sm font-black tracking-wide" style={{ color: active ? primary : '#e2e8f0' }}>{label}</div>
      {ui?.visual?.hint && <p className="text-center text-xs text-slate-500 mt-1">{ui.visual.hint}</p>}
    </div>
  );

  if (variant === 'barrier') {
    return shell(
      <div>
        <div className="relative h-24">
          <div className="absolute left-2 bottom-0 w-3 h-20 rounded" style={{ background: '#334155' }} />
          <div className="absolute left-2 top-2 w-3 h-3 rounded-full" style={{ background: active ? primary : '#ef4444' }} />
          <div
            className="absolute left-5 top-4 h-4 rounded origin-left transition-transform duration-700"
            style={{
              width: '82%', transform: active ? 'rotate(-32deg)' : 'rotate(0deg)',
              background: 'repeating-linear-gradient(90deg, #facc15 0 22px, #0f172a 22px 44px)',
              border: '1px solid #78350f',
            }}
          />
          <div className="absolute bottom-0 left-0 right-0 h-6 rounded bg-slate-800 flex items-center justify-center text-[11px] font-mono text-slate-300">
            {inputValue ? `BOLETO ${inputValue}` : 'CARRIL DE SALIDA'}
          </div>
        </div>
        <p className="text-center text-xs text-slate-400 mt-2">{active ? 'Pase libre — la pluma ya subió.' : 'La pluma sube sola al confirmar el pago.'}</p>
      </div>
    );
  }

  if (variant === 'locker') {
    const doors = [1, 2, 3, 4, 5, 6];
    return shell(
      <div>
        <div className="grid grid-cols-3 gap-2">
          {doors.map((n) => {
            const mine = n === 4;
            const open = mine && active;
            return (
              <div key={n} className="relative h-16 rounded-lg border overflow-hidden" style={{ borderColor: mine ? primary : '#334155', background: mine ? '#1e1b4b' : '#0f172a' }}>
                <div className="absolute inset-y-0 left-0 transition-all duration-500 rounded-r" style={{ width: open ? '12%' : '100%', background: mine ? primary : '#1e293b', opacity: mine ? 0.9 : 1 }} />
                <span className="absolute inset-0 flex items-center justify-center text-sm font-black" style={{ color: mine ? '#fff' : '#94a3b8' }}>
                  {mine ? (open ? '🔓 #04' : '🔒 #04') : `#0${n}`}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-center text-xs text-slate-400 mt-2">{active ? 'Puerta #04 desbloqueada.' : 'Solo se abre la puerta #04, la tuya.'}</p>
      </div>
    );
  }

  if (variant === 'meter') {
    return shell(
      <div className="flex flex-col items-center">
        <div className="w-40 rounded-t-3xl rounded-b-xl border-2 p-3 text-center" style={{ borderColor: primary, background: '#0f172a' }}>
          <div className="text-[10px] tracking-widest text-slate-400">PARQUÍMETRO · CAJÓN 12</div>
          <div className="mt-2 bg-black rounded-lg py-2 font-mono text-lg font-bold tracking-widest" style={{ color: accent }}>
            {inputValue ? inputValue.toUpperCase() : 'SXY-___-_'}
          </div>
          <div className="mt-2 bg-black rounded-lg py-2 font-mono text-2xl font-black" style={{ color: active ? primary : '#f59e0b' }}>
            {active ? fmt(shownSec) : selectedDurationSec > 0 ? fmt(selectedDurationSec) : '0:00'}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">{active ? 'TIEMPO CORRIENDO' : 'ELIGE UNA TARIFA ABAJO'}</div>
        </div>
        <div className="w-3 h-8 bg-slate-700" />
        <div className="w-24 h-2 bg-slate-700 rounded" />
      </div>
    );
  }

  if (variant === 'charger') {
    const total = selectedDurationSec || 15;
    const pct = active && remainingSec !== null ? Math.max(0, Math.round(((total - remainingSec) / total) * 100)) : active ? 100 : 0;
    return shell(
      <div>
        <div className="flex items-center justify-center gap-3">
          <div className="text-3xl" style={{ color: active ? primary : '#64748b' }}>🔌</div>
          <div className="flex-1">
            <div className="flex justify-between text-xs font-mono text-slate-400"><span>7.4 kW · NIVEL 2</span><span>{active ? `${pct}%` : '0%'}</span></div>
            <div className="h-5 rounded-full bg-slate-800 overflow-hidden mt-1">
              <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${active ? Math.max(pct, 8) : 4}%`, background: `linear-gradient(90deg, ${primary}, ${accent})` }} />
            </div>
          </div>
          <span className="font-mono font-black text-xl" style={{ color: primary }}>{active ? '⚡' : '○'}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3 text-center">
          <div className="bg-slate-900 rounded-lg py-2"><div className="text-[10px] text-slate-400">CONECTOR</div><div className="font-mono font-bold text-sm">{inputValue || 'J1772-B'}</div></div>
          <div className="bg-slate-900 rounded-lg py-2"><div className="text-[10px] text-slate-400">RESTAN</div><div className="font-mono font-bold text-sm">{active ? fmt(shownSec) : selectedDurationSec > 0 ? fmt(selectedDurationSec) : '—'}</div></div>
        </div>
        <p className="text-center text-xs text-slate-400 mt-2">{active ? 'Energía suministrada. Se apaga sola al cumplir el tiempo.' : 'El contactor se cierra al confirmar el pago.'}</p>
      </div>
    );
  }

  return shell(<p className="text-center text-slate-300 py-6">{device.title}</p>);
}
