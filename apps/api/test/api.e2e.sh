#!/usr/bin/env bash
# Smoke test against a running, seeded API: `pnpm db:seed && pnpm start`, then `bash test/api.e2e.sh`.
# Checks the figures the Figma checkout shows, coupon rules, stock checks and order creation.
set -euo pipefail
B="${API_URL:-http://localhost:4000/api/v1}"
pass=0
check() { # name, actual, expected
  if [[ "$2" == "$3" ]]; then pass=$((pass + 1)); echo "ok   $1"; else echo "FAIL $1: got '$2', expected '$3'"; exit 1; fi
}
json() { python3 -c "import json,sys; d=json.load(sys.stdin); print($1)"; }

PRODUCTS=$(curl -sf "$B/products?limit=60")
variant() { echo "$PRODUCTS" | json "[p['variantId'] for p in d['items'] if p['slug']=='$1'][0]"; }
APPLE=$(variant green-apples); MUG=$(variant ceramic-mug); VEG=$(variant mixed-vegetables)
VIT=$(variant vitamin-d3-supplement); SPICE=$(variant ground-spice-mix)
LINES="[{\"variantId\":\"$APPLE\",\"quantity\":2},{\"variantId\":\"$MUG\",\"quantity\":1},{\"variantId\":\"$VEG\",\"quantity\":1},{\"variantId\":\"$VIT\",\"quantity\":1}]"

Q=$(curl -sf -X POST "$B/checkout/quote" -H 'content-type: application/json' \
  -d "{\"fulfillmentType\":\"delivery\",\"lines\":$LINES,\"couponCode\":\"sidi10\",\"address\":{\"latitude\":9.079,\"longitude\":7.48}}")
check "design cart subtotal ₦20,280" "$(echo "$Q" | json "d['subtotal']")" 2028000
check "SIDI10 discount ₦2,028" "$(echo "$Q" | json "d['discount']")" 202800
check "4.2km from the store" "$(echo "$Q" | json "d['distanceKm']")" 4.2
check "delivery fee ₦1,200" "$(echo "$Q" | json "d['deliveryFee']")" 120000
check "total ₦19,452" "$(echo "$Q" | json "d['total']")" 1945200

Q=$(curl -sf -X POST "$B/checkout/quote" -H 'content-type: application/json' -H 'x-shopper-phone: 08031234567' \
  -d "{\"fulfillmentType\":\"delivery\",\"lines\":$LINES,\"couponCode\":\"SIDI10\",\"address\":{\"area\":\"Wuse 2\",\"city\":\"Abuja\"}}")
check "first-order coupon refused for a returning shopper" "$(echo "$Q" | json "d['couponError']")" first_order_only
check "area-based distance when no coordinates" "$(echo "$Q" | json "d['distanceKm'] is not None")" True

Q=$(curl -sf -X POST "$B/checkout/quote" -H 'content-type: application/json' \
  -d "{\"fulfillmentType\":\"pickup\",\"lines\":[{\"variantId\":\"$APPLE\",\"quantity\":1}],\"couponCode\":\"SIDI10\"}")
check "coupon below ₦10,000 minimum not applied" "$(echo "$Q" | json "d['couponError']")" below_minimum
check "pickup has no delivery fee" "$(echo "$Q" | json "d['deliveryFee']")" 0

Q=$(curl -sf -X POST "$B/checkout/quote" -H 'content-type: application/json' \
  -d "{\"fulfillmentType\":\"pickup\",\"lines\":[{\"variantId\":\"$SPICE\",\"quantity\":1}]}")
check "out-of-stock line flagged" "$(echo "$Q" | json "d['lines'][0]['available']")" False

STATUS=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/orders" -H 'content-type: application/json' \
  -d "{\"fulfillmentType\":\"pickup\",\"lines\":[{\"variantId\":\"$SPICE\",\"quantity\":1}],\"paymentMethod\":\"card\",\"customer\":{\"fullName\":\"Test Shopper\",\"phone\":\"08095551234\"}}")
check "ordering an out-of-stock item is refused (409)" "$STATUS" 409

STATUS=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/orders" -H 'content-type: application/json' \
  -d "{\"fulfillmentType\":\"delivery\",\"lines\":[],\"paymentMethod\":\"cash\",\"customer\":{\"fullName\":\"X\",\"phone\":\"123\"}}")
check "invalid order body rejected (400)" "$STATUS" 400

PHONE="0809$(printf '%07d' $((RANDOM * 30 % 10000000)))"
O=$(curl -sf -X POST "$B/orders" -H 'content-type: application/json' \
  -d "{\"fulfillmentType\":\"delivery\",\"lines\":$LINES,\"couponCode\":\"SIDI10\",\"paymentMethod\":\"bank_transfer\",\"customer\":{\"fullName\":\"Test Shopper\",\"phone\":\"$PHONE\"},\"address\":{\"label\":\"Home\",\"fullName\":\"Test Shopper\",\"phone\":\"$PHONE\",\"line1\":\"3 Gana Street\",\"area\":\"Maitama\",\"city\":\"Abuja\",\"state\":\"FCT\",\"isDefault\":true}}")
check "new shopper's order created and awaiting payment" "$(echo "$O" | json "d['status']")" pending_payment
check "order number follows SS-1042" "$(echo "$O" | json "int(d['orderNumber'].split('-')[1]) > 1042")" True
ACTIVE=$(curl -sf -H "x-shopper-phone: $PHONE" "$B/me/active-order")
check "new order shows as active" "$(echo "$ACTIVE" | json "d['order']['orderNumber']")" "$(echo "$O" | json "d['orderNumber']")"

HOME_FEED=$(curl -sf -H 'x-shopper-phone: 08031234567' "$B/home")
check "Buy again uses the delivered order" "$(echo "$HOME_FEED" | json "sorted(p['name'] for p in d['sections'][0]['products'])")" \
  "['Green apples', 'Ground spice mix', 'Household bleach', 'Mixed vegetables', 'Vitamin D3 supplement']"

echo "All $pass checks passed."
