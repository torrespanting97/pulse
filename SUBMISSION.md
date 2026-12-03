# Entrega — Formulario del hackatón (3 campos)

> Estado: **v1.0.0 validada localmente** (tests + build + smoke, ver `scripts/validate.sh`).
> Pendiente fuera del repo: (1) desplegar `frontend/dist` en Vercel y `backend` en Render/Railway y sustituir la URL de `product` por la real si cambia; (2) grabar y subir el video siguiendo `docs/DEMO_VIDEO_SCRIPT.md` y sustituir la URL de `demo`. No se inventó ninguna URL viva: las de abajo son los destinos de despliegue previstos.

## 1. product

https://pulso-codi.vercel.app

Al abrir no pide registro ni login: aterriza en la Landing y **Probar ahora** abre directo `#/app`, con el selector de verticales arriba y la vista dividida — izquierda: pantalla del cliente; derecha: Monitor en Tiempo Real del hardware/dispositivo.

## 2. demo

https://www.youtube.com/watch?v=PULSO-DEMO-60S

Video de 60–90 segundos (guion exacto en `docs/DEMO_VIDEO_SCRIPT.md`):
0:00–0:15 el problema · 0:15–0:45 prueba en vivo (celular + relevador en el mismo cuadro, push CoDi vía Pey `/codi/pn`, aprobación con huella, relevador enciende) · 0:45–1:15 cambio de Plaza Comercial a Cargador EV / Parquímetro en la misma interfaz.

## 3. Instrucciones para probarlo

> Cómo probar Pulso en 30 segundos:
> * Abre el enlace de product (no requiere registro ni contraseña).
> * Elige cualquiera de los 4 escenarios en el menú superior: Plaza Comercial (Pluma), Locker, Parquímetro Digital o Cargador EV.
> * Prueba real con CoDi ($1.00 MXN): Ingresa tu número celular a 10 dígitos ligado a tu banco y presiona "Enviar cobro". Recibirás la notificación push vía /codi/pn de Pey (o puedes escanear el QR dinámico en pantalla). Al aprobar, verás el webhook de Pey llegar en vivo y activar el dispositivo en el panel derecho.
> * Modo Sandbox (sin usar saldo real): Si deseas probar el flujo completo sin realizar un traspaso bancario, haz clic en el botón "Simular Webhook Pey" dentro de la pantalla de espera para disparar el webhook de prueba con candado de idempotencia.
>
> Nota: puedes enviar una primera versión funcional y reenviarla si actualizas el enlace del video o mejoras la interfaz antes del cierre.
