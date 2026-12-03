import { useState } from 'react';
import type { DeviceConfig, OrderResponse } from '../types';

const API_URL = import.meta.env.VITE_API_URL || '';

interface Props {
  deviceId: string;
  device: DeviceConfig;
  onOrder: (order: OrderResponse, phone: string) => void;
  onLog: (msg: string) => void;
  onInputChange?: (v: string) => void;
  onTierChange?: (durationSec: number, tierId: string) => void;
}

export default function DynamicCheckout({ deviceId, device, onOrder, onLog, onInputChange, onTierChange }: Props) {
  const [tierId, setTierId] = useState(device.pricing[0].id);
  const [inputValue, setInputValue] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/checkout`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId, tierId, customerPhone: phone,
          metadata: device.inputField ? { [device.inputField.key]: inputValue } : {},
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
      onLog(`POST /codi/pn -> Push enviado a ${phone} (Ref: ${data.numericRef})${data.simulated ? ' [modo simulado, sin PEY_API_KEY]' : ''}`);
      onOrder(data, phone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el cobro');
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {device.inputField && (
        <div>
          <label className="block text-sm text-slate-300 mb-1">{device.inputField.label}</label>
          <input required value={inputValue} onChange={(e) => { setInputValue(e.target.value); onInputChange?.(e.target.value); }} placeholder={device.inputField.placeholder} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-white" />
        </div>
      )}
      <div>
        <label className="block text-sm text-slate-300 mb-1">Selecciona tarifa</label>
        <div className="grid grid-cols-2 gap-2">
          {device.pricing.map((p) => (
            <button type="button" key={p.id} onClick={() => { setTierId(p.id); onTierChange?.(p.durationSec, p.id); }}
                        style={tierId === p.id ? { borderColor: device.ui?.theme?.primary || '#10b981', background: `${device.ui?.theme?.primary || '#10b981'}1a` } : undefined}
                        className={`p-3 rounded-xl border text-left transition ${tierId === p.id ? '' : 'border-slate-800 bg-slate-950'}`}>
              <div className="text-sm font-medium">{p.label}</div>
              <div className="text-lg font-bold" style={{ color: device.ui?.theme?.primary || "#10b981" }}>${p.amount.toFixed(2)} MXN</div>
              {p.durationSec > 0 && <div className="text-xs text-slate-400">{p.durationSec >= 60 ? `${Math.round(p.durationSec / 60)} min` : `${p.durationSec} seg`}</div>}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="block text-sm text-slate-300 mb-1">Tu celular (10 dígitos ligado a CoDi)</label>
        <input required maxLength={10} pattern="\d{10}" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} placeholder="8112345678" inputMode="numeric" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-white tracking-widest" />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button type="submit" disabled={busy} className="w-full disabled:opacity-50 text-slate-950 font-bold py-3 rounded-xl transition" style={{ background: device.ui?.theme?.primary || '#10b981' }}>
        {busy ? 'Enviando cobro…' : (device.ui?.cta || 'Enviar cobro CoDi a mi banco')}
      </button>
      <p className="text-xs text-slate-500 text-center">Sin registro. El cobro llega como notificación push de tu banco vía Pey (/codi/pn).</p>
    </form>
  );
}
