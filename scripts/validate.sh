#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== 1. Backend: typecheck + tests =="
npm --workspace pulso-backend test
echo "== 2. Frontend: typecheck + build =="
npm --workspace pulso-frontend run build
test -f frontend/dist/index.html || { echo "FALTA frontend/dist/index.html"; exit 1; }
echo "== 3. Smoke: checkout -> webhook -> idempotencia =="
PORT=3457 node backend/dist/server.js &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 2
REF=$(curl -s -X POST localhost:3457/api/checkout -H 'Content-Type: application/json' -d '{"deviceId":"PLAZA-OUT-01","tierId":"std","customerPhone":"8112345678","metadata":{"ticketId":"B-4821"}}' | python3 -c 'import sys,json; print(json.load(sys.stdin)["numericRef"])')
echo "ref=$REF"
curl -s -X POST localhost:3457/webhooks/pey -H 'Content-Type: application/json' -d "{\"type\":\"codi.pn.payment_received\",\"data\":{\"numRef\":$REF,\"transactionId\":\"01SMOKE\",\"amount\":1}}" | grep -q '"ok":true' || { echo "webhook 1 falló"; exit 1; }
curl -s -X POST localhost:3457/webhooks/pey -H 'Content-Type: application/json' -d "{\"type\":\"codi.pn.payment_received\",\"data\":{\"numRef\":$REF,\"transactionId\":\"01SMOKE\",\"amount\":1}}" | grep -q '"idempotent":true' || { echo "idempotencia falló"; exit 1; }
curl -s localhost:3457/api/orders/$REF | grep -q '"status":"EXECUTED"' || { echo "orden no EXECUTED"; exit 1; }
echo "== VALIDACIÓN OK =="
