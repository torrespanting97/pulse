# Pago real con Pey / CoDi — por qué hoy solo funciona simulando

## El diagnóstico (v1.0–v1.1)
El flujo real **no podía** funcionar, por 3 razones juntas:
1. **Campos inventados:** el backend enviaba `{celularCliente, monto, concepto, referenciaNumerica}` a `/codi/pn`. El contrato real de Pey (https://docs.pey.mx/openapi.json, v. 2026-10-20) es `{amount, phoneNumber, concept, numRef, expiration}` y devuelve `{transactionId, codiId}`. Pey lo rechazaría con `400 INCOMPLETE_PARAMETERS`.
2. **Webhook inventado:** el backend esperaba `{referenciaNumerica, estatus: "ACREDITADO"}`. Pey envía `{type: "codi.pn.payment_received", numRef, transactionId, amount, concept, datePaid}` con header `webhook-signature: v1,…`. Ese webhook nunca coincidiría con ninguna orden.
3. **Sin llave y sin URL pública:** sin `PEY_API_KEY` el backend nunca llamaba a Pey (modo simulado, a propósito), y aunque la tuviera, Pey no puede hacer POST a `localhost:3000`.

Todo eso está corregido en v1.2.0. Lo que sigue es configuración tuya en el portal de Pey, no código.

## Checklist para el pago real (en orden)
1. **Cuenta Pey:** regístrate en https://portal.mipey.mx — agrega tu cuenta bancaria de cobro y verifica que su `codiStatus` sea `ACTIVE`.
2. **API key:** en https://portal.mipey.mx/developers crea una key. Pey **no tiene sandbox**: las pruebas son en producción con montos pequeños ($0.01–$1.00 MXN), como recomienda la propia documentación.
3. **Backend — `.env`:**
   ```bash
   PEY_API_KEY=tu_key
   PEY_BANK_ACCOUNT_ID=01H...        # opcional; sin él cobra a la cuenta ligada a la key
   PEY_WEBHOOK_SECRET=tu_secreto    # opcional por ahora; se registra en el portal
   PUBLIC_URL=https://tu-backend.onrender.com
   MQTT_BROKER=mqtt://broker.hivemq.com
   ```
4. **Despliega el backend** en Render/Railway/Fly o Raspberry Pi con HTTPS pública. En el portal de Pey registra el webhook: `https://tu-backend/webhooks/pey`.
5. **Prueba local con túnel (sin desplegar):** `ngrok http 3000` (o `cloudflared tunnel --url localhost:3000`) → pon esa URL https en `PUBLIC_URL` y regístrala temporalmente en el portal. Pey podrá llamar a tu laptop.
6. **Prueba real de $1.00:** en la app elige una vertical, pon tu celular CoDi (10 dígitos, el de tu banco), *Enviar cobro*. Debe llegarte el push de tu banco; aprueba con huella. El monitor debe cambiar sin tocar *Simular*.
7. **Si no llega nada, diagnostica en este orden:**
   - `GET /api/config/status` — ¿`peyConfigured: true`? ¿`webhookUrl` es pública?
   - Logs del backend — ¿`Pey rechazó el cobro: …`? (key inválida, CoDi no habilitado, cuenta sin `bankAccountId`).
   - `GET /api/webhooks/log` — ¿llegó algún webhook de Pey? Si está vacío, Pey no tiene tu URL o no la llamó: revisa el portal.
   - `GET /api/orders/:numRef` — ¿la orden quedó `PENDING` con `peyTransactionId` y `codiId`? Sin esos dos, el push nunca salió.

## Qué hace el backend con el pago real
- Checkout → `POST https://api.pey.mx/codi/pn` con los campos reales, `expiration: 360` (mínimo de Pey; el push caduca a los 6 min). Guarda `transactionId` y `codiId` en la orden.
- Webhook → busca la orden por `numRef`, rechaza si el `amount` no coincide, y si hay key + `transactionId` confirma con `GET /transaction/{id}` (`status` debe ser `PAID` y mismo monto) antes de ejecutar. El candado de idempotencia sigue: el 2º webhook no re-ejecuta.
- Respaldo → botón *Generar QR CoDi real* llama a `POST /codi/qr` y muestra el `qrString`/`qrImage` reales de Banxico (nunca un `CODI|ref|monto` inventado).
