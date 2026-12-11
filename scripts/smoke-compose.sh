#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:3001}"
WEB_URL="${WEB_URL:-http://localhost:5173}"
EMAIL="smoke-$(date +%s)@tusk2.dev"
PASSWORD="password12345"

pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; exit 1; }

echo "== Tusk2 Compose smoke =="
echo "API=$API_URL WEB=$WEB_URL"

code=$(curl -s -o /tmp/tusk2-health.json -w "%{http_code}" "$API_URL/health")
[[ "$code" == "200" ]] && grep -q '"ok":true' /tmp/tusk2-health.json && pass "GET /health" || fail "GET /health ($code)"

code=$(curl -s -o /tmp/tusk2-openapi.json -w "%{http_code}" "$API_URL/openapi.json")
[[ "$code" == "200" ]] && grep -q '"openapi"' /tmp/tusk2-openapi.json && pass "GET /openapi.json" || fail "GET /openapi.json ($code)"

code=$(curl -s -o /tmp/tusk2-register.json -w "%{http_code}" \
  -X POST "$API_URL/trpc/auth.register" \
  -H 'content-type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"deviceName\":\"smoke\"}")
[[ "$code" == "200" ]] || fail "POST auth.register ($code) $(cat /tmp/tusk2-register.json)"
TOKEN=$(bun -e 'const j=JSON.parse(await Bun.file("/tmp/tusk2-register.json").text()); if(!j.result?.data?.accessToken) process.exit(2); process.stdout.write(j.result.data.accessToken)')
[[ -n "$TOKEN" ]] && pass "POST auth.register" || fail "auth.register missing token"

INPUT=$(python3 -c 'import urllib.parse,json; print(urllib.parse.quote(json.dumps({"json":{"page":1,"pageSize":20}})))')
code=$(curl -s -o /tmp/tusk2-tasks.json -w "%{http_code}" \
  "$API_URL/trpc/tasks.list?input=$INPUT" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'content-type: application/json')
[[ "$code" == "200" ]] && grep -q '"items"' /tmp/tusk2-tasks.json && pass "GET tasks.list (authed)" || fail "GET tasks.list ($code) $(cat /tmp/tusk2-tasks.json)"

code=$(curl -s -o /dev/null -w "%{http_code}" \
  "$API_URL/trpc/tasks.list?input=$INPUT" \
  -H 'content-type: application/json')
[[ "$code" == "401" || "$code" == "200" ]] || fail "unauth tasks.list unexpected $code"
# tRPC may wrap UNAUTHORIZED as 401 or 200+error json
if [[ "$code" == "200" ]]; then
  grep -qi 'UNAUTHORIZED\|unauthorized' /tmp/tusk2-tasks.json 2>/dev/null || \
    curl -s "$API_URL/trpc/tasks.list?input=$INPUT" -H 'content-type: application/json' | tee /tmp/tusk2-tasks-unauth.json | grep -qi 'UNAUTHORIZED\|unauthorized' \
    || fail "unauth tasks.list did not reject"
fi
pass "unauth tasks.list rejected"

code=$(curl -s -o /dev/null -w "%{http_code}" "$WEB_URL/")
[[ "$code" == "200" ]] && pass "GET web /" || fail "GET web / ($code)"

# Minimal 1x1 PNG — verifies PUT /blobs inserts row + file (CORS header path used by SPA)
PNG_B64="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
PNG_FILE=$(mktemp /tmp/tusk2-smoke-XXXXXX.png)
echo "$PNG_B64" | base64 -d > "$PNG_FILE"
HASH=$(PNG_FILE="$PNG_FILE" bun -e 'const b=await Bun.file(process.env.PNG_FILE).arrayBuffer(); const d=new Bun.CryptoHasher("sha256"); d.update(b); process.stdout.write(d.digest("hex"));')
[[ -n "$HASH" ]] || fail "could not hash smoke PNG"
code=$(curl -s -o /tmp/tusk2-blob-put.json -w "%{http_code}" \
  -X PUT "$API_URL/blobs/$HASH" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: image/png" \
  -H "x-file-name: smoke%20pixel.png" \
  --data-binary @"$PNG_FILE")
rm -f "$PNG_FILE"
[[ "$code" == "200" ]] && grep -q '"ok":true' /tmp/tusk2-blob-put.json && pass "PUT /blobs/:hash" || fail "PUT /blobs/:hash ($code) $(cat /tmp/tusk2-blob-put.json)"

code=$(curl -s -o /tmp/tusk2-blob-get.png -w "%{http_code}" \
  "$API_URL/blobs/$HASH" \
  -H "Authorization: Bearer $TOKEN")
[[ "$code" == "200" ]] && pass "GET /blobs/:hash" || fail "GET /blobs/:hash ($code)"

# CORS preflight must allow x-file-name or SPA uploads never insert into blobs
ACAH=$(curl -si -X OPTIONS "$API_URL/blobs/$HASH" \
  -H "Origin: ${WEB_URL}" \
  -H "Access-Control-Request-Method: PUT" \
  -H "Access-Control-Request-Headers: authorization,content-type,x-file-name" \
  | tr -d '\r' | awk -F': ' 'tolower($1)=="access-control-allow-headers"{print tolower($2)}')
echo "$ACAH" | grep -q 'x-file-name' && pass "CORS allows x-file-name" || fail "CORS missing x-file-name (got: $ACAH)"

echo "ALL SMOKE CHECKS PASSED"
