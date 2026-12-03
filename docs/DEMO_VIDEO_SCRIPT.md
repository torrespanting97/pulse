# Video demo — guion 60–90 s (Loom / YouTube no listado / X)

**Regla de oro:** celular y aparato físico en el mismo cuadro durante la prueba en vivo. Graba en horizontal, con el monitor de Pulso visible en una laptop/tablet al lado.

## 0:00–0:15 — El problema (15 s)
Narración: "Pagar una pluma, un locker o un parquímetro hoy es hacer fila, bajar otra app o pagar comisión por un micropago. Pulso lo resuelve con CoDi: sin comisiones, sin registro."
Visual: fila en cajero de plaza / apps de parquímetro / moneda en locker (3 cortes rápidos).

## 0:15–0:45 — La prueba en vivo (30 s)
Narración: "Elijo Plaza Comercial, tarifa única de un peso, escribo mi celular y envío el cobro."
Visual: en `#/app`, clic en Plaza Comercial → $1.00 → celular 10 dígitos → *Enviar cobro*.
Narración: "Llega el push de CoDi vía Pey. Apruebo con huella."
Visual: celular en el mismo cuadro recibiendo la notificación push, aprobación con huella.
Narración: "El webhook confirma el pago y el relevador se abre. Sin tocar nada más."
Visual: monitor derecho cambia a 🟢 ACCIÓN EJECUTADA, payload visible, relevador/LED/pluma se activa en cámara.

## 0:45–1:15 — Es universal y reutilizable (30 s)
Narración: "Mismo motor, otro vertical: cambio a Cargador EV, 15 segundos de prueba. Y a Parquímetro, por placas y por tiempo."
Visual: cambio de vertical en el menú superior, sin recargar; repite el flujo con *Simular Webhook Pey* para mostrar el modo Sandbox y el candado de idempotencia (segundo webhook no re-ejecuta).
Cierre en pantalla: "Pulso — Paga con CoDi, activa al instante. Código abierto en GitHub."

## Checklist antes de grabar
- [ ] Backend con `PEY_API_KEY` real (o modo simulado + botón Sandbox, y dilo en voz alta).
- [ ] ESP32 con `DEVICE_ID=PLAZA-OUT-01`, relevador + LED visibles, broker MQTT alcanzable.
- [ ] Celular con CoDi activo y saldo de $1.00 MXN (o usa solo el modo Sandbox).
- [ ] `frontend/dist` desplegado o `vite preview` en la laptop de la toma.
- [ ] Subir como **no listado** en YouTube y pegar el enlace en el campo `demo`.
