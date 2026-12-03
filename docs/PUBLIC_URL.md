# Public URL para el webhook de Pey — sin PUBLIC_URL no hay pago real

Pey solo puede avisar del pago haciendo POST a una URL **pública HTTPS**.
`localhost:3000` no le sirve: tu backend está en tu máquina, Pey está en internet.

## Opción A (rápida, para probar hoy): túnel — 2 minutos
El túnel expone tu `localhost:3000` en una URL pública temporal. El backend
sigue corriendo en tu máquina; solo cambia la URL que ve Pey.

### A1. ngrok (gratis con cuenta — el más fiable)
```powershell
winget install ngrok.ngrok
ngrok config add-authtoken TU_TOKEN   # lo sacas de dashboard.ngrok.com
ngrok http 3000
```
Te dará `https://xxxx.ngrok-free.app`. Con cuenta gratuita la URL también
cambia al reiniciar (en plan de pago puede ser fija).

### A2. Cloudflare Tunnel (gratis, sin cuenta)
En PowerShell (Windows):
```powershell
winget install Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:3000
```
Te dará una URL como `https://algo-trycloudflare.com`. **Déjala corriendo**
> Nota: en redes restringidas el túnel rápido de Cloudflare a veces falla al
> crear la URL; si te da error, usa ngrok (A1).
en esa ventana mientras pruebas. Cada vez que la reinicias, la URL cambia.

### Después del túnel (en ambos casos)
1. Copia la URL https del túnel.
2. En `backend/.env` (o en la terminal donde corres el backend):
   ```bash
   PUBLIC_URL=https://tu-url-del-tunel
   PEY_API_KEY=tu_key_ya_configurada
   ```
3. Reinicia el backend y verifica:
   ```bash
   curl http://localhost:3000/api/config/status
   # debe mostrar "webhookUrl": "https://tu-url-del-tunel/webhooks/pey"
   ```
4. En el portal de Pey → Configuración → Webhooks registra:
   `https://tu-url-del-tunel/webhooks/pey`
5. Prueba real de $1.00: si el pago se confirma, en `GET /api/webhooks/log`
   debe aparecer el evento `codi.pn.payment_received` o `codi.qr.payment_received`.
   Si el log está vacío, Pey no está llamando a tu URL (revisa el paso 4).

> El túnel es temporal: si cierras la ventana o reinicias, la URL muere y hay
> que registrar la nueva en Pey. Para el hackatón/jueces usa la Opción B.

## Opción B (permanente, para jueces y venta): Render — gratis
1. Sube el repo a GitHub (`git remote add origin … && git push -u origin main --tags`).
2. En https://dashboard.render.com → New → Web Service → conecta el repo.
3. Render detecta `render.yaml` (ya incluido en el repo): usa el Dockerfile
   del backend, puerto 3000, plan Free.
4. En Render → Environment, agrega:
   `PEY_API_KEY`, `PEY_BANK_ACCOUNT_ID` (opcional),
   `PEY_WEBHOOK_SECRET` (opcional), `PUBLIC_URL=https://pulso-backend.onrender.com`
   (pon aquí la URL que te dé Render) y `MQTT_BROKER` si usas ESP32 remoto.
5. En Pey registra `https://pulso-backend.onrender.com/webhooks/pey`.
6. Nota del plan Free: el servicio se duerme tras ~15 min sin uso y tarda
   ~30-60 s en despertar con la primera petición. Para la demo, abre primero
   `https://pulso-backend.onrender.com/health` y espera a que responda.

## Qué NO funciona
- Poner `PUBLIC_URL=http://localhost:3000` o tu IP local (192.168.x.x): Pey
  no puede resolverla.
- Registrar el webhook sin reiniciar el backend con la `PUBLIC_URL` nueva:
  `/api/config/status` te dice la URL que el backend cree tener.
- Probar el pago real solo con el botón *Simular*: ese botón no pasa por Pey.
