# Pulso v1.0.0 — Release notes

Pasarela universal CoDi (Pey) -> hardware físico, sin comisiones ni registro.

## Qué incluye
- Backend Hono + SSE + webhook Pey con idempotencia + dispatcher MQTT/WEBHOOK/CLOUD_ONLY
- Frontend: Landing (/) + App dual (#/app) con DynamicCheckout y monitor en vivo
- Firmware ESP32 universal (un sketch, cualquier relevador)
- `config/devices.json`: 4 verticales (Plaza, Locker, Parquímetro, Cargador EV)

## Validación (scripts/validate.sh — OK)
- Backend: 5/5 tests (catálogo, validación, ejecución, idempotencia, TIMER/CLOUD_ONLY)
- Frontend: typecheck + build Vite OK (dist/index.html)
- Smoke: checkout -> webhook ACREDITADO -> EXECUTED; 2º webhook idempotente
- SSE: replay de PAYMENT_CONFIRMED verificado con curl (EV TIMER 15 s)

## Despliegue pendiente (fuera del repo)
- Frontend: Vercel (`vercel.json` incluido) con VITE_API_URL al backend
- Backend: Render/Railway/Fly o Raspberry Pi (`docker compose up`)
- Demo video: grabar con docs/DEMO_VIDEO_SCRIPT.md y subir como no listado

## v1.1.0 — Interfaces distintas y configurables
- Cada dispositivo trae `ui` en config/devices.json: variant (barrier|locker|meter|charger|generic), theme, cta, successTitle/Body, idle/activeLabel, features, visual.
- VerticalVisual: pluma a rayas que sube, rejilla de lockers (solo #04 se abre), parquímetro con display de placas y contador, cargador con batería/kW/tiempo restante.
- Botones, tarifas, selector y éxito usan el color y textos de cada dispositivo; Landing lee /api/devices y pinta cada tarjeta con su tema.
- Vender a un cliente nuevo = copiar un bloque en devices.json (variant reutilizable), sin tocar React ni el flujo de pagos.
