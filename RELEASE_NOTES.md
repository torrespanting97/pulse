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

## v1.2.0 — Pago REAL con Pey (contrato docs.pey.mx v. 2026-10-20)
- BUG CORREGIDO: v1.0-1.1 enviaba a /codi/pn campos inventados (celularCliente/monto/...) y esperaba un webhook inventado (referenciaNumerica/ACREDITADO). Por eso solo funcionaba simulando.
- Real: POST /codi/pn {amount, phoneNumber, concept, numRef, expiration:360} -> {transactionId, codiId}; POST /codi/qr real como respaldo; webhook real {type: codi.pn.payment_received, numRef, transactionId, amount} + confirmación GET /transaction/{id} (PAID + mismo monto) antes de ejecutar; rechazo por monto distinto.
- Sin PEY_API_KEY no hay QR falso: la UI dice MODO SIMULADO y muestra transactionId/codiId cuando el push es real.
- Nuevos: GET /api/config/status (diagnóstico), GET /api/webhooks/log, POST /api/orders/:ref/qr. Docs en docs/PEY_REAL.md (key, cuenta ACTIVE, URL pública/túnel ngrok, prueba $1 — Pey no tiene sandbox).
- Tests: 10/10 (3 nuevos de contrato Pey + 2 de webhook real/mismatch/QR simulado).

## v1.2.1 — Correcciones CoDi QR (docs.pey.mx)
- Webhook anidado real `{type, data: {numRef, transactionId, codiQrId, amount}}` (el plano sigue como fallback; legacy curl también).
- Verificación Standard Webhooks con PEY_WEBHOOK_SECRET (HMAC-SHA256, tolerancia 5 min; firma mala -> 400, verificado en vivo) + idempotencia por webhook-id.
- Metadata como customData1..customData5 (deviceId, orderId, dato del usuario).
- QR con expiration 1800 s (30 min): un QR CoDi se puede pagar varias veces; sin expiración, doble pago infinito. Se guarda codiQrId en la orden y el webhook lo valida.
- Simular ya no finge un webhook de Pey: POST /api/demo/simulate ejecuta por el mismo camino.
- Tests: 12/12 (webhook anidado + webhook-id, simulate, metadata customData, QR expiration).

## v1.2.2 — Public URL para el webhook
- Nueva guía docs/PUBLIC_URL.md: túnel rápido (ngrok / Cloudflare) vs despliegue permanente en Render.
- render.yaml incluido: Render detecta el backend (Dockerfile, plan Free, /health).
- Sin esto Pey no puede llamar al webhook: localhost no es alcanzable desde internet.

## v1.2.3 — Dockerfile multi-stage para Render
- El despliegue en Render fallaba: `npm install --omit=dev` + `npm run build` → `tsc: not found`.
- Dockerfile ahora en dos etapas: build instala todo (incl. TypeScript) y compila; runtime instala solo producción y copia el dist.

## v1.2.4 — Firma Standard Webhooks: secreto whsec_ es base64
- Bug detectado en vivo: Pey firma con la clave = bytes base64-decodificados del
  secreto `whsec_...`; el backend usaba el texto literal y TODOS los webhooks
  reales fallaban con "firma inválida". Ahora `webhookVerify.ts` decodifica el
  secreto (secretos sin prefijo se usan tal cual). Verificado en vivo en local:
  firma con clave decodificada -> 200 y orden EXECUTED.
- Tests: 14/14 (2 nuevos de verificación whsec_).
