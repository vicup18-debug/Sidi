#!/usr/bin/env bash
# Admin API (apps/admin) against a running, seeded API with the fake Paystack, started with ADMIN_API_KEY
# set to the same value as here. Status changes must follow the same order rules as staff.
source "$(dirname "$0")/lib.sh"
P="${FAKE_PAYSTACK_URL:-http://localhost:4010}"
KEY="${ADMIN_API_KEY:?set ADMIN_API_KEY to the key the API was started with}"
admin() { # METHOD PATH [BODY] -> body
  curl -s -X "$1" "$B$2" -H 'content-type: application/json' -H "x-admin-key: $KEY" ${3:+-d "$3"}
}
admin_status() { # METHOD PATH [BODY] -> HTTP status
  curl -s -o /dev/null -w '%{http_code}' -X "$1" "$B$2" -H 'content-type: application/json' -H "x-admin-key: $KEY" ${3:+-d "$3"}
}
PRODUCTS=$(curl -sf "$B/products?limit=60")
variant() { echo "$PRODUCTS" | json "[p['variantId'] for p in d['items'] if p['slug']=='$1'][0]"; }
MUG=$(variant ceramic-mug)
paid_order() { # fulfilment -> order id
  local o ref
  o=$(curl -sf -X POST "$B/orders" -H 'content-type: application/json' \
    -d "{\"fulfillmentType\":\"$1\",\"lines\":[{\"variantId\":\"$MUG\",\"quantity\":2}],\"paymentMethod\":\"card\",\"customer\":{\"fullName\":\"Admin Tester\",\"phone\":\"$(random_phone)\"}}")
  ref=$(echo "$o" | json "d['paymentReference']")
  curl -sf -X POST "$P/__control/$ref/succeed" >/dev/null
  sql "select id from orders where order_number = '$(echo "$o" | json "d['orderNumber']")'"
}

echo "--- Admin key"
check "no key: refused" "$(curl -s -o /dev/null -w '%{http_code}' "$B/admin/orders")" 401
check "wrong key: refused" "$(curl -s -o /dev/null -w '%{http_code}' -H 'x-admin-key: nope' "$B/admin/orders")" 401
check "right key: orders listed" "$(admin GET "/admin/orders?limit=5" | json "len(d) > 0")" True
check "bad order id: 400, not a crash" "$(admin_status GET /admin/orders/not-a-uuid)" 400

echo "--- Order status follows the order rules"
UNPAID=$(sql "select id from orders where status = 'pending_payment' limit 1")
if [[ -n "$UNPAID" ]]; then
  check "dashboard can't mark an order paid" "$(admin_status PATCH "/admin/orders/$UNPAID/status" '{"status":"paid"}')" 400
fi
ID=$(paid_order pickup)
check "can't skip packing" "$(admin_status PATCH "/admin/orders/$ID/status" '{"status":"delivered"}')" 400
check "packed" "$(admin PATCH "/admin/orders/$ID/status" '{"status":"packed"}' | json "d['status']")" packed
check "pickup orders aren't dispatched" "$(admin_status PATCH "/admin/orders/$ID/status" '{"status":"dispatched"}')" 400
check "ready for pickup" "$(admin PATCH "/admin/orders/$ID/status" '{"status":"ready_for_pickup"}' | json "d['status']")" ready_for_pickup
check "collected" "$(admin PATCH "/admin/orders/$ID/status" '{"status":"delivered"}' | json "d['status']")" delivered
check "tracker history written" "$(sql "select string_agg(status::text, ',' order by created_at) from order_status_events where order_id = '$ID'")" \
  "pending_payment,paid,packed,ready_for_pickup,delivered"
check "shopper told it's ready" "$(sql "select count(*) > 0 from notifications where order_id = '$ID' and event_type = 'ready_for_pickup'")" t

ID=$(paid_order pickup)
STOCK=$(sql "select quantity_available from inventory i join orders o on o.branch_id = i.branch_id where o.id = '$ID' and i.product_variant_id = '$MUG'")
check "cancel from the dashboard" "$(admin PATCH "/admin/orders/$ID/status" '{"status":"cancelled"}' | json "d['status']")" cancelled
check "refunded through Paystack" "$(sql "select p.status from payments p where p.order_id = '$ID' order by p.created_at desc limit 1")" refunded
check "stock put back" "$(sql "select quantity_available from inventory i join orders o on o.branch_id = i.branch_id where o.id = '$ID' and i.product_variant_id = '$MUG'")" "$((STOCK + 2))"

echo "--- Money is kobo"
PROMO="ADMIN$RANDOM"
admin POST /admin/promotions "{\"code\":\"$PROMO\",\"discountType\":\"fixed_amount\",\"discountValue\":50000,\"minOrderValue\":200000}" >/dev/null
check "₦500 off saved as 500.00 naira" "$(sql "select discount_value, min_order_value from promotions where code = '$PROMO'")" "500.00|2000.00"
check "listed back in kobo" "$(admin GET /admin/promotions | json "[(p['discountValue'], p['minOrderValue']) for p in d if p['code']=='$PROMO'][0]")" "(50000, 200000)"
check "percentages stay percent" "$(admin GET /admin/promotions | json "[p['discountValue'] for p in d if p['code']=='SIDI10'][0]")" 10
PID=$(echo "$PRODUCTS" | json "[p['id'] for p in d['items'] if p['slug']=='ceramic-mug'][0]")
PRICE=$(sql "select price from product_variants where id = '$MUG'")
admin PATCH "/admin/products/$PID/variants/$MUG" '{"price":123450}' >/dev/null
check "variant price set from kobo" "$(sql "select price from product_variants where id = '$MUG'")" 1234.50
sql "update product_variants set price = $PRICE where id = '$MUG'" >/dev/null

echo "All $pass admin checks passed."
