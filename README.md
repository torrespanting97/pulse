# Pulso — Paga con CoDi, activa al instante

> **Una sola pasarela para activar equipos físicos y servicios urbanos con CoDi, sin comisiones, sin registro y sin app que instalar.**

Pluma de plaza, locker, parquímetro o cargador EV: el mismo motor. Cobro por push CoDi vía Pey (`/codi/pn`), confirmación por webhook con candado de idempotencia y activación física por MQTT a un ESP32.

**Demo en 30 segundos — sin registro:** abre la app → elige una vertical → celular a 10 dígitos → *Enviar cobro* → *Simular Webhook Pey* → el monitor derecho muestra el relevador ejecutándose.

| Campo | Valor |
|---|---|
| **product** | https://pulso-codi.vercel.app — aterriza en la Landing; *Probar ahora* abre `#/app` directo al selector de verticales + monitor en vivo |
| **demo** | Video 60–90 s — ver `docs/DEMO_VIDEO_SCRIPT.md` (guion y tomas listas para grabar) |
| **Instrucciones** | Ver `SUBMISSION.md` — guía de 4 pasos lista para copiar y pegar |

## Cómo funciona

```mermaid
flowchart LR
    U[Usuario: celular 10 dígitos] --> F[Frontend React #/app]
    F -->|POST /api/checkout| B[Backend Hono]
    B -->|POST /codi/pn| P[Pey / CoDi push]
    P -->|Aprueba en su banco| U
    P -->|Webhook ACREDITADO| B
    B -->|Idempotencia: 2º webhook no re-ejecuta| B
    B -->|SSE en vivo| F
    B -->|MQTT pulso/{DEVICE}/cmd| E[ESP32 + relevador]
```

1. **Checkout** — `POST /api/checkout` valida dispositivo, tarifa y celular (10 dígitos), crea la orden `PENDING` con `numericRef` de 7 dígitos y dispara el push CoDi vía `pey.ts`. Sin `PEY_API_KEY` corre en modo simulado con QR de respaldo.
2. **Webhook** — `POST /webhooks/pey` acepta `ACREDITADO` / `LIQUIDADO` / `PAID`. Si la orden ya no está `PENDING`, responde `{ idempotent: true }` y **no vuelve a ejecutar**.
3. **Dispatch** — `dispatcher.ts` publica el comando según el protocolo del dispositivo (`MQTT` / `WEBHOOK` / `NONE`). `TIMER` programa el `OFF` a los `durationSec`. Sin broker conectado, se registra como `simulated` y el monitor reacciona igual.
4. **Tiempo real** — SSE en `/api/stream/:numericRef` actualiza la pantalla del usuario y el monitor del juez en milisegundos.

## Estructura

```
pulso-codi/
├── config/devices.json          # ÚNICA fuente de verdad: verticales, tarifas, hardware
├── backend/  Hono + Node.js     # server.ts · pey.ts · dispatcher.ts · store.ts
├── frontend/ React + Vite + Tailwind  # Landing (/) + App dual (#/app)
├── firmware/esp32_universal.ino # Un sketch para cualquier relevador
├── SUBMISSION.md                # Los 3 campos del formulario, listos para pegar
└── docs/DEMO_VIDEO_SCRIPT.md    # Guion del video 60–90 s
```

## Agregar una vertical en 1 minuto

Solo agrega un bloque en `config/devices.json` — sin tocar React ni el flujo de pagos:

```json
{ "GYM-01": { "vertical": "Acceso a Gimnasio", "title": "Torniquete Gimnasio",
  "actionType": "PULSE", "hardware": { "protocol": "MQTT", "topic": "pulso/GYM-01/cmd", "pulseMs": 1500 },
  "inputField": null, "pricing": [{ "id": "day", "label": "Pase de día", "amount": 1.00, "durationSec": 0 }] } }
```

## Desarrollo local

```bash
npm install
npm run dev:backend   # :3000 — Hono
npm run dev:frontend  # :5173 — Vite (proxy /api -> :3000)
# Producción real: PEY_API_KEY=... MQTT_BROKER=mqtt://broker.hivemq.com npm run dev:backend
```

## Validación

```bash
bash scripts/validate.sh   # typecheck + tests backend + build frontend + smoke checkout→webhook→idempotencia
npm --workspace pulso-backend test   # 5 tests: catálogo, validación, ejecución, idempotencia, TIMER/CLOUD_ONLY
```

## Despliegue

- **Frontend (estático):** Vercel / Cloudflare Pages — `cd frontend && npm run build` → `dist/` (ver `vercel.json`). Define `VITE_API_URL` con la URL del backend.
- **Backend:** Render / Railway / Fly.io / Raspberry Pi — `docker compose up` (backend + Mosquitto) o `cd backend && npm start`.
- **Firmware:** Arduino IDE, librerías PubSubClient + ArduinoJson, cambia `DEVICE_ID` / WiFi / broker y flashea.

## Licencia

MIT.
