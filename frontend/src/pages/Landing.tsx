import { useEffect, useState } from 'react';
import type { DevicesConfig } from '../types';

const API_URL = import.meta.env.VITE_API_URL || '';
const VARIANT_ICON: Record<string, string> = { barrier: '🚧', locker: '🔒', meter: '🚗', charger: '⚡', generic: '📦' };

export default function Landing({ onOpenDemo }: { onOpenDemo: () => void }) {
  const [devices, setDevices] = useState<DevicesConfig | null>(null);
  useEffect(() => {
    fetch(`${API_URL}/api/devices`).then((r) => r.json()).then(setDevices).catch(() => {});
  }, []);
  const steps = [
    { n: '1', t: 'Elige el servicio', d: 'Pluma, locker, parquímetro o cargador. Sin registro, sin app que instalar.' },
    { n: '2', t: 'Paga con CoDi — $1.00 MXN', d: 'Escribe tu celular a 10 dígitos. Pey dispara el push /codi/pn a tu banco.' },
    { n: '3', t: 'Se activa al instante', d: 'El webhook confirma el pago, el candado de idempotencia evita duplicados y MQTT enciende el equipo.' },
  ];
  const verticals = devices
    ? Object.entries(devices).map(([id, d]) => ({ id, icon: VARIANT_ICON[d.ui?.variant || 'generic'] || '📦', name: d.vertical, desc: d.subtitle, primary: d.ui?.theme?.primary || '#10b981', cta: d.ui?.cta || 'Probar ahora' }))
    : [
        { id: 'PLAZA-OUT-01', icon: '🚧', name: 'Plaza Comercial', desc: 'Levanta la pluma con tu folio de boleto.', primary: '#f59e0b', cta: 'Levantar la pluma' },
        { id: 'LOCKER-04', icon: '🔒', name: 'Smart Locker', desc: 'Abre tu casillero sin monedas ni apps.', primary: '#8b5cf6', cta: 'Abrir casillero #04' },
        { id: 'PARQ-MTY-12', icon: '🚗', name: 'Parquímetro Digital', desc: 'Activa tiempo por placas, en la nube.', primary: '#0ea5e9', cta: 'Activar mi tiempo' },
        { id: 'EV-CHARGER-02', icon: '⚡', name: 'Cargador EV', desc: 'Energía por tiempo, con apagado automático.', primary: '#10b981', cta: 'Iniciar carga' },
      ];
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="max-w-5xl mx-auto flex items-center justify-between px-4 py-5">
        <div className="text-xl font-bold tracking-tight"><span className="text-emerald-400">PULSO</span> <span className="text-slate-400 font-normal text-sm">| CoDi + Pey</span></div>
        <button onClick={onOpenDemo} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm">Probar ahora →</button>
      </header>
      <main className="max-w-5xl mx-auto px-4 pb-16">
        <section className="text-center py-12 md:py-16">
          <p className="text-emerald-400 font-semibold text-sm uppercase tracking-wider">Sin comisiones · Sin registro · Sin app que instalar</p>
          <h1 className="text-4xl md:text-5xl font-black leading-tight mt-4">Paga con CoDi.<br />El equipo se activa solo.</h1>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto mt-4">
            Una sola pasarela para plumas de plaza, lockers, parquímetros y cargadores EV.
            Cobro por push CoDi vía Pey, confirmación por webhook y activación física por MQTT.
          </p>
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            <button onClick={onOpenDemo} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-6 py-3 rounded-xl">Abrir Demo — 30 segundos</button>
            <a href="#como-funciona" className="bg-slate-800 hover:bg-slate-700 px-6 py-3 rounded-xl font-semibold">Cómo funciona</a>
          </div>
          <p className="text-xs text-slate-500 mt-4">Modo Sandbox incluido: prueba el flujo completo sin saldo bancario.</p>
        </section>

        <section id="como-funciona" className="grid md:grid-cols-3 gap-4">
          {steps.map((s) => (
            <div key={s.n} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="text-emerald-400 font-black text-2xl">{s.n}</div>
              <h3 className="font-bold mt-2">{s.t}</h3>
              <p className="text-sm text-slate-400 mt-1">{s.d}</p>
            </div>
          ))}
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold">4 verticales, un solo motor</h2>
          <p className="text-slate-400 text-sm mt-1">Agregar una quinta vertical son 10 líneas en <code className="text-emerald-300">config/devices.json</code>. Sin tocar la UI ni el flujo de pagos.</p>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4 mt-5">
            {verticals.map((v) => (
              <button key={v.name} onClick={onOpenDemo} className="text-left bg-slate-900 border border-slate-800 rounded-2xl p-5 transition hover:-translate-y-0.5" style={{ borderTop: `4px solid ${v.primary}` }}>
                <div className="text-3xl">{v.icon}</div>
                <h3 className="font-bold mt-3">{v.name}</h3>
                <p className="text-sm text-slate-400 mt-1">{v.desc}</p>
                <span className="inline-block mt-3 text-xs font-bold px-2 py-1 rounded-full" style={{ background: v.primary, color: '#0f172a' }}>{v.cta} →</span>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-12 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h2 className="font-bold">Para jueces y técnicos — qué verificar</h2>
          <ul className="text-sm text-slate-300 mt-3 space-y-2 list-disc pl-5">
            <li><strong>Flujo real:</strong> <code>/codi/pn</code> → webhook → idempotencia → MQTT → ESP32.</li>
            <li><strong>Sin saldo:</strong> botón “Simular Webhook Pey” en la pantalla de espera.</li>
            <li><strong>Reutilizable:</strong> el catálogo completo vive en <code>config/devices.json</code>.</li>
            <li><strong>Código abierto:</strong> backend Hono, frontend estático y firmware ESP32 en el mismo repo.</li>
          </ul>
          <button onClick={onOpenDemo} className="mt-5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm">Abrir Demo →</button>
        </section>
      </main>
      <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-500">Pulso v1.0.0 — CoDi (Banxico) vía Pey · Hono + React + ESP32 · MIT</footer>
    </div>
  );
}
