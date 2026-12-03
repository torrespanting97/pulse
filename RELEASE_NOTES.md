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
