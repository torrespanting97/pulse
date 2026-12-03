# Arquitectura

## Contratos
- `config/devices.json` es la única fuente de verdad. Backend y frontend la leen; el firmware solo necesita el `DEVICE_ID` y el topic `pulso/{DEVICE_ID}/cmd`.
- Tipos compartidos: `backend/src/types.ts` y `frontend/src/types.ts` (mismo shape; el JSON es el contrato en runtime, validable con `config/devices.schema.json`).

## Flujo
Cliente → `POST /api/checkout` → Pey `/codi/pn` (push) → banco aprueba → Pey `POST /webhooks/pey` → idempotencia (`PENDING` → `EXECUTED`, una sola vez) → `dispatcher.ts` (MQTT/WEBHOOK/NONE) → SSE `/api/stream/:numericRef` → UI + monitor.

## Decisiones
- **Hono + SSE, no WebSockets:** menos infraestructura, suficiente para notificar en milisegundos a una pantalla y a un monitor.
- **Store en memoria:** migrable a SQLite/Turso con `UNIQUE(numericRef)`; el resto del código no cambia.
- **MQTT opcional:** sin broker, el dispatch se registra como `simulated` y el flujo se puede validar end-to-end sin hardware.
- **Frontend estático con hash routing:** `/` Landing, `#/app` App funcional. Despliegue en Vercel/Pages sin servidor.
