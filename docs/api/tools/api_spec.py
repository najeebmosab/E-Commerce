"""Single source for the API contract. make-api-docs.py turns it into openapi.yaml and API_ENDPOINTS.md.

Field notation:  "str" "str:120" (max length) "text" "email" "int" "money" "bool" "uuid" "datetime" "binary"
                 "enum:A|B"  "@Schema"  "[@Schema]" / "[str]"      a trailing "?" marks the field optional
"""

ENUMS = {
    "OrderStatus": "PendingPayment|Confirmed|Processing|Shipped|Delivered|DeliveryFailed|Cancelled",
    "PaymentStatus": "Pending|Paid|Voided|RefundRequired|Refunded",
    "PaymentMethod": "CashOnDelivery|Electronic",
    "AttemptStatus": "Initiated|Succeeded|Failed",
    "ProductStatus": "Draft|Published|Archived",
    "CouponType": "Percent|Fixed",
    "Language": "en|ar|he",
    "Role": "Admin|Customer",
}

# Error code -> (HTTP status, meaning)
ERRORS = {
    "validation_failed": (400, "One or more fields are invalid; see `errors`."),
    "idempotency_key_required": (400, "The `Idempotency-Key` header is missing or not a UUID."),
    "unauthenticated": (401, "No valid access token."),
    "session_expired": (401, "The session ended: expired, signed out, revoked or the account was deactivated."),
    "invalid_credentials": (401, "E-mail or password is wrong. Same answer for unknown e-mails and locked accounts."),
    "invalid_signature": (401, "Payment notification signature or timestamp is not acceptable."),
    "forbidden": (403, "Signed in, but this role may not do this."),
    "account_deactivated": (403, "Correct password, but the account is deactivated."),
    "csrf_rejected": (403, "Missing `X-CSRF` header or foreign `Origin` on a cookie request."),
    "not_found": (404, "No such resource, or it belongs to someone else."),
    "refresh_superseded": (409, "This refresh token was just rotated by a parallel request. Retry once with the new cookie."),
    "concurrency_conflict": (409, "The record changed since it was loaded (`rowVersion` mismatch)."),
    "duplicate_email": (409, "An account with this e-mail exists."),
    "duplicate_sku": (409, "SKU already used (any letter case)."),
    "duplicate_name": (409, "Name already used."),
    "duplicate_code": (409, "Coupon code already used."),
    "in_use": (409, "Cannot delete: other records refer to it."),
    "cart_empty": (409, "The cart has no lines."),
    "cart_item_unavailable": (409, "A line refers to a product that can no longer be bought."),
    "quantity_exceeds_stock": (409, "Requested quantity is above available stock."),
    "out_of_stock": (409, "Stock ran out while placing the order; `lines` lists them."),
    "total_changed": (409, "The total differs from `expectedTotal`; `quote` holds the new one."),
    "coupon_unavailable": (409, "The coupon stopped being valid while placing the order."),
    "invalid_transition": (409, "The order or product cannot move to that state from its current one."),
    "order_not_payable": (409, "The order is not awaiting payment, or its payment window ended."),
    "insufficient_stock": (409, "The adjustment would make stock negative."),
    "refund_not_applicable": (409, "That charge is not flagged as needing a refund."),
    "file_too_large": (413, "Upload exceeds the size limit."),
    "unsupported_media_type": (415, "Only JPEG, PNG or WebP images."),
    "coupon_invalid": (422, "Coupon cannot be applied; `reason` is one of not_found, inactive, not_started, expired, below_minimum, used_up."),
    "idempotency_key_reused": (422, "The key was already used with a different request."),
    "password_incorrect": (422, "The current password is wrong."),
    "reset_token_invalid": (422, "The reset link is invalid, expired or already used."),
    "invalid_image": (422, "The file is not a readable image or exceeds the pixel limit."),
    "publish_requirements_not_met": (422, "Publishing needs an English name, a category, an image and an active priced variant."),
    "category_depth_exceeded": (422, "Categories have two levels only."),
    "usage_limit_below_redeemed": (422, "The limit is lower than the number of uses already made."),
    "rate_limited": (429, "Too many requests; see `Retry-After`."),
    "internal_error": (500, "Unexpected failure. Nothing internal is disclosed."),
}

S = {}  # schemas


def schema(schema_name, /, **fields):
    S[schema_name] = fields


# ---- shared
schema("Problem", type="str", title="str", status="int", code="str", detail="str?", traceId="str", errors="object?", reason="str?", quote="@Quote?", lines="[@UnavailableLine]?")
schema("UnavailableLine", variantId="int", requested="int", available="int")
schema("LocalizedName", en="str:150", ar="str:150?", he="str:150?")
schema("LocalizedText", en="str:4000?", ar="str:4000?", he="str:4000?")
# ---- auth and account
schema("RegisterRequest", fullName="str:100", email="email", password="str:128", language="@Language?")
schema("LoginRequest", email="email", password="str:128")
schema("AuthResult", accessToken="str", accessTokenExpiresAt="datetime", user="@Me")
schema("ForgotPasswordRequest", email="email", language="@Language?")
schema("ResetPasswordRequest", email="email", token="str:1000", newPassword="str:128")
schema("Me", id="uuid", fullName="str", email="email", phone="str?", role="@Role", language="@Language")
schema("UpdateMeRequest", fullName="str:100", phone="str:30?", language="@Language")
schema("ChangePasswordRequest", currentPassword="str:128", newPassword="str:128")
schema("AddressInput", label="str:40", recipientName="str:100", phone="str:30", city="str:80", street="str:120", building="str:40", postalCode="str:20?", notes="str:300?", isDefault="bool?")
schema("Address", id="int", label="str", recipientName="str", phone="str", city="str", street="str", building="str", postalCode="str?", notes="str?", isDefault="bool")
schema("AddressList", items="[@Address]")
# ---- public catalog
schema("StoreInfo", name="str", contactEmail="email", contactPhone="str", address="str", deliveryFee="money", freeDeliveryThreshold="money?", taxRate="money")
schema("Category", id="int", slug="str", name="str", productCount="int", imageUrl="str?", children="[@Category]?")
schema("CategoryList", items="[@Category]")
schema("Brand", id="int", name="str")
schema("BrandList", items="[@Brand]")
schema("Image", id="int", url="str", alt="str", width="int", height="int", optionValueId="int?", isPrimary="bool")
schema("ProductSummary", id="int", slug="str", name="str", brandName="str?", priceFrom="money", hasPriceRange="bool", inStock="bool", defaultVariantId="int?", image="@Image?")
schema("ProductPage", items="[@ProductSummary]", page="int", pageSize="int", totalItems="int", totalPages="int")
schema("OptionValue", id="int", name="str", swatchHex="str?")
schema("Option", id="int", name="str", values="[@OptionValue]")
schema("Variant", id="int", sku="str", price="money", optionValueIds="[int]", availableQuantity="int")
schema("ProductDetail", id="int", slug="str", name="str", description="str?", categoryId="int", brandName="str?", options="[@Option]", variants="[@Variant]", images="[@Image]")
# ---- cart
schema("CartLine", variantId="int", productSlug="str", productName="str", options="str?", image="@Image?", unitPrice="money", previousUnitPrice="money?", quantity="int", availableQuantity="int", lineTotal="money", issue="enum:none|price_changed|quantity_capped|unavailable")
schema("Cart", lines="[@CartLine]", subtotal="money", deliveryFee="money", freeDeliveryRemaining="money?", total="money", canCheckout="bool")
schema("CartItemInput", variantId="int", quantity="int")
schema("CartQuantityInput", quantity="int")
schema("GuestCartRequest", items="[@CartItemInput]")
schema("CartMergeRequest", mergeKey="uuid", items="[@CartItemInput]")
schema("CartMergeResult", cart="@Cart", adjustments="[@MergeAdjustment]")
schema("MergeAdjustment", variantId="int", productName="str", reason="enum:capped|removed", quantity="int")
# ---- checkout and orders
schema("QuoteRequest", couponCode="str:32?")
schema("Quote", lines="[@CartLine]", subtotal="money", discount="money", couponCode="str?", deliveryFee="money", total="money", taxRate="money", taxIncluded="money", paymentRequired="bool")
schema("PlaceOrderRequest", addressId="int", paymentMethod="@PaymentMethod", couponCode="str:32?", expectedTotal="money")
schema("OrderLine", productName="str", options="str?", sku="str", imageUrl="str?", unitPrice="money", quantity="int", lineTotal="money")
schema("OrderAddress", recipientName="str", phone="str", city="str", street="str", building="str", postalCode="str?", notes="str?")
schema("PaymentAttemptSummary", status="@AttemptStatus", amount="money", createdAt="datetime")
schema("StatusChange", status="@OrderStatus", at="datetime")
schema("Order", orderNumber="str", status="@OrderStatus", paymentStatus="@PaymentStatus", paymentMethod="@PaymentMethod", placedAt="datetime", paymentExpiresAt="datetime?", lines="[@OrderLine]", subtotal="money", discount="money", couponCode="str?", deliveryFee="money", total="money", taxRate="money", taxIncluded="money", address="@OrderAddress", attempts="[@PaymentAttemptSummary]", timeline="[@StatusChange]", canCancel="bool", canPay="bool", hasInvoice="bool")
schema("OrderSummary", orderNumber="str", status="@OrderStatus", paymentStatus="@PaymentStatus", placedAt="datetime", total="money", itemCount="int", firstItemName="str")
schema("OrderPage", items="[@OrderSummary]", page="int", pageSize="int", totalItems="int", totalPages="int")
schema("Invoice", invoiceNumber="str", issuedAt="datetime", cancelledAt="datetime?", sellerName="str", sellerEmail="email", sellerPhone="str", sellerAddress="str", customerName="str", customerEmail="email", order="@Order", isDemonstration="bool")
# ---- payments
schema("PaymentSession", sessionReference="str", amount="money", currency="str", expiresAt="datetime")
schema("SimulateRequest", scenario="enum:success|failure|delayed_success|duplicate_notification|duplicate_charge|timeout")
schema("SimulateAccepted", scenario="str", notificationDelaySeconds="int?")
schema("PaymentNotification", eventId="uuid", sessionReference="str:40", transactionId="str:64", outcome="enum:Succeeded|Failed", amount="money", currency="str:3", occurredAt="datetime")
schema("NotificationAck", received="bool")
# ---- admin
schema("DashboardSummary", grossRevenue="money", refundedAmount="money", netRevenue="money", totalOrders="int", totalCustomers="int", ordersNeedingRefund="int", recentOrders="[@AdminOrderSummary]", lowStock="[@InventoryRow]", bestSellers="[@BestSeller]")
schema("BestSeller", productId="int", name="str", unitsSold="int")
schema("SalesDay", date="str", grossRevenue="money", refundedAmount="money", netRevenue="money", orderCount="int")
schema("SalesSeries", days="[@SalesDay]", grossRevenue="money", refundedAmount="money", netRevenue="money", orderCount="int")
schema("AdminProductSummary", id="int", name="str", status="@ProductStatus", categoryName="str", brandName="str?", priceFrom="money?", totalStock="int", imageUrl="str?", variantCount="int", sku="str?")
schema("ProductStatusCounts", all="int", draft="int", published="int", archived="int")
schema("AdminProductPage", items="[@AdminProductSummary]", page="int", pageSize="int", totalItems="int", totalPages="int", statusCounts="@ProductStatusCounts")
schema("ProductInput", name="@LocalizedName", description="@LocalizedText?", categoryId="int", brandId="int?", rowVersion="str?")
schema("OptionValueInput", id="int?", name="@LocalizedName", swatchHex="str:7?")
schema("OptionInput", id="int?", name="@LocalizedName", values="[@OptionValueInput]")
schema("OptionsInput", options="[@OptionInput]", rowVersion="str")
schema("VariantCreate", sku="str:64", price="money", optionValueIds="[int]", initialStock="int")
schema("VariantUpdate", sku="str:64", price="money", isActive="bool", rowVersion="str")
schema("AdminVariant", id="int", sku="str", price="money", isActive="bool", optionValueIds="[int]", stock="int", rowVersion="str")
schema("AdminImage", id="int", url="str", alt="@LocalizedName", optionValueId="int?", isPrimary="bool", sortOrder="int")
schema("ImageUpload", file="binary", altEn="str:200", altAr="str:200?", altHe="str:200?", optionValueId="int?")
schema("ImageUpdate", alt="@LocalizedName", optionValueId="int?", isPrimary="bool", sortOrder="int")
schema("AdminProduct", id="int", slug="str", status="@ProductStatus", name="@LocalizedName", description="@LocalizedText", categoryId="int", brandId="int?", options="[@OptionInput]", variants="[@AdminVariant]", images="[@AdminImage]", rowVersion="str")
schema("ProductStatusRequest", status="@ProductStatus", rowVersion="str")
schema("BrandInput", name="str:100", rowVersion="str?")
schema("AdminBrand", id="int", name="str", productCount="int", rowVersion="str")
schema("AdminBrandList", items="[@AdminBrand]")
schema("CategoryInput", name="@LocalizedName", parentId="int?", sortOrder="int?", rowVersion="str?")
schema("AdminCategory", id="int", parentId="int?", name="@LocalizedName", sortOrder="int", productCount="int", childCount="int", rowVersion="str")
schema("AdminCategoryList", items="[@AdminCategory]")
schema("InventoryRow", variantId="int", productName="str", options="str?", sku="str", quantity="int", isLowStock="bool", isActive="bool", imageUrl="str?")
schema("InventoryCounts", all="int", low="int", out="int")
schema("InventoryPage", items="[@InventoryRow]", page="int", pageSize="int", totalItems="int", totalPages="int", lowStockThreshold="int", counts="@InventoryCounts")
schema("AdjustmentRequest", quantityChange="int", note="str:500", clientRequestId="uuid")
schema("Movement", id="int", type="enum:Initial|Adjustment|OrderPlaced|OrderCancelled", quantityChange="int", quantityAfter="int", orderNumber="str?", actorName="str?", note="str?", createdAt="datetime")
schema("MovementPage", items="[@Movement]", page="int", pageSize="int", totalItems="int", totalPages="int")
schema("AdminOrderSummary", orderNumber="str", customerName="str", status="@OrderStatus", paymentStatus="@PaymentStatus", paymentMethod="@PaymentMethod", placedAt="datetime", total="money", needsRefund="bool")
schema("AdminOrderPage", items="[@AdminOrderSummary]", page="int", pageSize="int", totalItems="int", totalPages="int")
schema("AdminAttempt", id="int", sessionReference="str", transactionId="str?", status="@AttemptStatus", amount="money", isApplied="bool", needsRefund="bool", refundedAt="datetime?", createdAt="datetime")
schema("AdminHistory", fromStatus="@OrderStatus?", toStatus="@OrderStatus", paymentStatus="@PaymentStatus", actorType="str", actorName="str?", reason="str?", at="datetime")
schema("AdminOrder", order="@Order", customerId="uuid", customerName="str", customerEmail="email", attempts="[@AdminAttempt]", history="[@AdminHistory]", allowedStatuses="[@OrderStatus]", rowVersion="str")
schema("OrderStatusRequest", status="enum:Processing|Shipped|Delivered|DeliveryFailed", reason="str:500?", rowVersion="str")
schema("AdminCancelRequest", reason="str:500?", rowVersion="str")
schema("RefundRequest", paymentAttemptId="int", note="str:500")
schema("AdminCustomerSummary", id="uuid", fullName="str", email="email", phone="str?", joinedAt="datetime", orderCount="int", isActive="bool")
schema("AdminCustomerPage", items="[@AdminCustomerSummary]", page="int", pageSize="int", totalItems="int", totalPages="int")
schema("AdminCustomer", customer="@AdminCustomerSummary", recentOrders="[@AdminOrderSummary]")
schema("CouponInput", code="str:32", type="@CouponType", value="money", minSubtotal="money?", usageLimit="int?", startsAt="datetime", endsAt="datetime", isActive="bool", rowVersion="str?")
schema("Coupon", id="int", code="str", type="@CouponType", value="money", minSubtotal="money?", usageLimit="int?", redeemedCount="int", startsAt="datetime", endsAt="datetime", isActive="bool", state="enum:active|scheduled|expired|used_up|inactive", rowVersion="str")
schema("CouponPage", items="[@Coupon]", page="int", pageSize="int", totalItems="int", totalPages="int")
schema("Settings", storeName="str:100", contactEmail="email", contactPhone="str:30", address="str:300", lowStockThreshold="int", deliveryFee="money", freeDeliveryThreshold="money?", taxRate="money", notifyOrderConfirmed="bool", notifyOrderShipped="bool", notifyOrderDelivered="bool", notifyOrderCancelled="bool", rowVersion="str")
schema("ActivityEntry", id="int", actorName="str?", actorType="str", action="str", targetType="str", targetId="str", details="object?", createdAt="datetime")
schema("ActivityPage", items="[@ActivityEntry]", page="int", pageSize="int", totalItems="int", totalPages="int")
schema("Health", status="enum:Healthy|Unhealthy")

E = []  # endpoints


def ep(op, method, path, auth, summary, *, req=None, res=None, status=200, errors=(), own="-", rules="-", reqs="", validation="", query=(), idem="", limit="default", multipart=False):
    E.append(dict(op=op, method=method, path=path, auth=auth, summary=summary, req=req, res=res, status=status, errors=list(errors),
                  own=own, rules=rules, reqs=reqs.split(), validation=validation, query=list(query), idem=idem, limit=limit, multipart=multipart, tag=TAG))


PAGE = [("page", "int", "1-based, default 1"), ("pageSize", "int", "default 20; capped at 100 (48 on the storefront)")]
OWN = "Only the caller's own record; otherwise 404"

TAG = "Store and catalog"
ep("getStoreInfo", "get", "/store", "public", "Store name, contact details and delivery and tax figures", res="StoreInfo", reqs="FR-SET-01", rules="BR-SET-01, BR-SET-03")
ep("listCategories", "get", "/categories", "public", "Two-level category tree with published product counts", res="CategoryList", reqs="FR-CAT-03", rules="BR-CAT-02")
ep("listBrands", "get", "/brands", "public", "Brands that have published products", res="BrandList", reqs="FR-CAT-02")
ep("listProducts", "get", "/products", "public", "Search, filter, sort and page published products", res="ProductPage", reqs="FR-CAT-08 FR-CAT-01 FR-CAT-09 FR-PRC-01", rules="BR-CAT-01, BR-CAT-07",
   query=[("q", "str", "name contains; up to 100 characters"), ("category", "str", "slug; a main category includes its children"), ("brandId", "[int]", "repeatable"),
          ("minPrice", "money", ""), ("maxPrice", "money", ""), ("inStock", "bool", ""), ("sort", "enum:newest|price_asc|price_desc|name", "default newest")] + PAGE,
   errors=["validation_failed"], validation="minPrice <= maxPrice; unknown sort rejected")
ep("getProduct", "get", "/products/{slug}", "public", "One published product with variants, availability and images", res="ProductDetail", errors=["not_found"], reqs="FR-CAT-04 FR-CAT-06 FR-CAT-07", rules="BR-CAT-01, BR-CAT-03", validation="Draft and archived products are 404")
ep("getImage", "get", "/media/{storageKey}", "public", "An uploaded image (WebP), long-lived cache", res="binary", errors=["not_found"], reqs="FR-CAT-06", rules="BR-CAT-05", validation="storageKey must match the server's name format; no path segments. w serves a narrower copy, never a wider one; any other w is 404",
   query=[("w", "int", "320, 480 or 800; left out for the stored picture")], limit="media")
ep("getHealth", "get", "/health", "public", "Liveness and database reachability. No details", res="Health", reqs="NFR-18")

TAG = "Authentication"
ep("register", "post", "/auth/register", "public", "Create a Customer account and sign in", req="RegisterRequest", res="AuthResult", status=201, errors=["validation_failed", "duplicate_email", "csrf_rejected"], reqs="FR-USR-01 FR-USR-05 NFR-04", rules="BR-USR-01, BR-USR-03", validation="Password 8-128 characters; a role field is not accepted", limit="register")
ep("login", "post", "/auth/login", "public", "Sign in; sets the refresh cookie", req="LoginRequest", res="AuthResult", errors=["validation_failed", "invalid_credentials", "account_deactivated", "csrf_rejected"], reqs="FR-USR-01 FR-USR-05 NFR-04", rules="BR-USR-01", limit="login")
ep("refreshSession", "post", "/auth/refresh", "cookie", "Rotate the refresh token and get a new access token", res="AuthResult", errors=["session_expired", "refresh_superseded", "csrf_rejected"], reqs="NFR-04", rules="BR-USR-05", limit="refresh")
ep("logout", "post", "/auth/logout", "cookie", "Revoke this session and clear the cookie. Succeeds even if already signed out", status=204, errors=["csrf_rejected"], reqs="NFR-04")
ep("forgotPassword", "post", "/auth/forgot-password", "public", "E-mail a reset link if the account exists", req="ForgotPasswordRequest", status=202, errors=["validation_failed"], reqs="FR-USR-02", rules="BR-USR-02", validation="Same response and similar timing for unknown e-mails", limit="recovery")
ep("resetPassword", "post", "/auth/reset-password", "public", "Set a new password with the e-mailed token; ends all sessions", req="ResetPasswordRequest", status=204, errors=["validation_failed", "reset_token_invalid"], reqs="FR-USR-02", rules="BR-USR-02", limit="recovery")

TAG = "My account"
ep("getMe", "get", "/me", "user", "The signed-in user", res="Me", own="Self", reqs="FR-USR-03")
ep("updateMe", "put", "/me", "user", "Change name, phone and language. E-mail and role cannot be changed", req="UpdateMeRequest", res="Me", own="Self", errors=["validation_failed"], reqs="FR-USR-03 NFR-11", rules="BR-L10N-01")
ep("changePassword", "post", "/me/password", "user", "Change password; ends other sessions", req="ChangePasswordRequest", status=204, own="Self", errors=["validation_failed", "password_incorrect"], reqs="FR-USR-03 NFR-04", limit="recovery")
ep("listAddresses", "get", "/me/addresses", "customer", "My address book", res="AddressList", own=OWN, reqs="FR-USR-03 FR-CHK-02")
ep("createAddress", "post", "/me/addresses", "customer", "Add an address (at most 10)", req="AddressInput", res="Address", status=201, own=OWN, errors=["validation_failed"], reqs="FR-USR-03 FR-CHK-02", rules="BR-CHK-02")
ep("updateAddress", "put", "/me/addresses/{addressId}", "customer", "Edit an address", req="AddressInput", res="Address", own=OWN, errors=["validation_failed", "not_found"], reqs="FR-USR-03 FR-USR-06", rules="BR-USR-04")
ep("deleteAddress", "delete", "/me/addresses/{addressId}", "customer", "Delete an address. Past orders keep their copy", status=204, own=OWN, errors=["not_found"], reqs="FR-USR-03", rules="BR-ORD-05")
ep("setDefaultAddress", "put", "/me/addresses/{addressId}/default", "customer", "Make this the default address", status=204, own=OWN, errors=["not_found"], reqs="FR-USR-03", idem="Naturally idempotent")

TAG = "Cart"
ep("previewGuestCart", "post", "/cart/preview", "public", "Price and check the lines of a browser-held guest cart. Stores nothing", req="GuestCartRequest", res="Cart", errors=["validation_failed"], reqs="FR-CART-01 FR-CART-02 FR-CART-05 FR-CHK-05", rules="BR-CART-01, BR-CART-02, BR-CART-04", validation="At most 50 lines; prices sent by the client are not accepted", limit="cart")
ep("getCart", "get", "/cart", "customer", "My cart with current prices and any problems", res="Cart", own="Self", reqs="FR-CART-04 FR-CART-05", rules="BR-CART-01, BR-CART-04")
ep("addCartItem", "post", "/cart/items", "customer", "Add a variant; adds to the existing line", req="CartItemInput", res="Cart", own="Self", errors=["validation_failed", "not_found", "quantity_exceeds_stock", "cart_item_unavailable"], reqs="FR-CART-02 FR-CART-05", rules="BR-CART-02")
ep("setCartItemQuantity", "put", "/cart/items/{variantId}", "customer", "Set a line's quantity; also accepts the current price as seen", req="CartQuantityInput", res="Cart", own="Self", errors=["validation_failed", "not_found", "quantity_exceeds_stock"], reqs="FR-CART-02", rules="BR-CART-02", idem="Naturally idempotent")
ep("removeCartItem", "delete", "/cart/items/{variantId}", "customer", "Remove a line", res="Cart", own="Self", reqs="FR-CART-02", idem="Naturally idempotent")
ep("mergeGuestCart", "post", "/cart/merge", "customer", "Merge the guest cart after sign-in", req="CartMergeRequest", res="CartMergeResult", own="Self", errors=["validation_failed"], reqs="FR-CART-03", rules="BR-CART-03", idem="`mergeKey`: a repeat returns the cart unchanged")

TAG = "Checkout and orders"
ep("getQuote", "post", "/checkout/quote", "customer", "Server-calculated totals for my cart, with an optional coupon", req="QuoteRequest", res="Quote", own="Self", errors=["cart_empty", "cart_item_unavailable", "coupon_invalid"], reqs="FR-CHK-04 FR-CHK-05 FR-CHK-03 FR-PRC-03 FR-PRC-04", rules="BR-PRC-02, BR-PRC-04, BR-PRC-06, BR-CHK-03", limit="coupon")
ep("placeOrder", "post", "/orders", "customer", "Place an order from my cart (transaction T1)", req="PlaceOrderRequest", res="Order", status=201, own="Self; the address must be mine",
   errors=["validation_failed", "idempotency_key_required", "idempotency_key_reused", "not_found", "cart_empty", "cart_item_unavailable", "out_of_stock", "total_changed", "coupon_unavailable", "coupon_invalid"],
   reqs="FR-CHK-01 FR-CHK-02 FR-CHK-05 FR-CHK-06 FR-CHK-07 FR-INV-05 FR-PAY-01 FR-PAY-02 NFR-06", rules="BR-CHK-01..05, BR-INV-02, BR-INV-03, BR-PRC-02, BR-PRC-05", idem="Required `Idempotency-Key` header; a replay returns the same order with 200", limit="order")
ep("listMyOrders", "get", "/orders", "customer", "My orders, newest first", res="OrderPage", own=OWN, reqs="FR-ORD-02", query=PAGE, rules="BR-USR-04")
ep("getMyOrder", "get", "/orders/{orderNumber}", "customer", "One of my orders", res="Order", own=OWN, errors=["not_found"], reqs="FR-ORD-02 FR-ORD-04 FR-PAY-03 FR-USR-06 FR-ORD-01", rules="BR-ORD-05, BR-USR-04")
ep("cancelMyOrder", "post", "/orders/{orderNumber}/cancel", "customer", "Cancel before shipment (transaction T4)", res="Order", own=OWN, errors=["not_found", "invalid_transition"], reqs="FR-ORD-03 NFR-06", rules="BR-ORD-03, BR-ORD-04", idem="Cancelling a cancelled order returns it unchanged")
ep("getMyInvoice", "get", "/orders/{orderNumber}/invoice", "customer", "Data for the printable demonstration invoice", res="Invoice", own=OWN, errors=["not_found"], reqs="FR-PRC-05", rules="BR-PRC-07", validation="404 until the order has been Confirmed")

TAG = "Payments (sandbox)"
ep("startPayment", "post", "/orders/{orderNumber}/payment-attempts", "customer", "Start a payment attempt and get a sandbox session (T2)", res="PaymentSession", status=201, own=OWN, errors=["idempotency_key_required", "not_found", "order_not_payable"], reqs="FR-PAY-02 FR-PAY-04 FR-PAY-06", rules="BR-PAY-04, BR-PAY-05, BR-PAY-08", idem="Required `Idempotency-Key`; a replay returns the same session", limit="order")
ep("simulatePayment", "post", "/sim-gateway/sessions/{sessionReference}/complete", "customer", "Sandbox screen: choose how the simulated gateway behaves. The gateway then sends a signed notification itself", req="SimulateRequest", res="SimulateAccepted", status=202, own="The session's order must be mine", errors=["validation_failed", "not_found"], reqs="FR-PAY-02 FR-PAY-05", rules="BR-PAY-07", validation="Available only when the simulator is enabled; never accepts card data", limit="order")
ep("receivePaymentNotification", "post", "/payments/notifications", "signature", "Gateway callback (T3). The only way a payment result enters the system", req="PaymentNotification", res="NotificationAck", errors=["invalid_signature", "validation_failed"], own="Authenticated by HMAC signature", reqs="FR-PAY-02 FR-PAY-03 FR-PAY-04 FR-PAY-06", rules="BR-PAY-03..06, BR-PAY-08", idem="`eventId`: repeats are acknowledged and ignored", limit="webhook")

TAG = "Admin: dashboard"
ep("getDashboard", "get", "/admin/dashboard", "admin", "Totals (gross collected revenue, recorded refunds, net revenue), orders with a refund owed (including duplicate charges), recent orders, low stock, best sellers", res="DashboardSummary", reqs="FR-DSH-01 FR-DSH-02 FR-DSH-03 FR-DSH-04 FR-DSH-05 FR-DSH-06 FR-INV-04", rules="BR-DSH-01, BR-DSH-02, BR-INV-06, BR-PAY-06")
ep("getSalesSeries", "get", "/admin/dashboard/sales", "admin", "Daily collected revenue, refunds, net revenue and orders placed, in Asia/Jerusalem days (revenue by collection date, refunds by the date they are recorded)", res="SalesSeries", query=[("days", "enum:7|30", "default 7")], errors=["validation_failed"], reqs="FR-DSH-07", rules="BR-DSH-01, BR-DSH-02")

TAG = "Admin: products and brands"
ep("adminListProducts", "get", "/admin/products", "admin", "All products with search by name or SKU and status filter", res="AdminProductPage", query=[("q", "str", "name or SKU"), ("status", "@ProductStatus", "")] + PAGE, reqs="FR-CAT-01 FR-CAT-08", rules="BR-CAT-07")
ep("adminGetProduct", "get", "/admin/products/{productId}", "admin", "One product with all translations, variants and images", res="AdminProduct", errors=["not_found"], reqs="FR-CAT-01")
ep("adminCreateProduct", "post", "/admin/products", "admin", "Create a draft product", req="ProductInput", res="AdminProduct", status=201, errors=["validation_failed"], reqs="FR-CAT-01 FR-CAT-02 FR-CAT-09 NFR-11", rules="BR-CAT-01, BR-L10N-01", validation="English name and an existing category required")
ep("adminUpdateProduct", "put", "/admin/products/{productId}", "admin", "Edit names, descriptions, category and brand", req="ProductInput", res="AdminProduct", errors=["validation_failed", "not_found", "concurrency_conflict"], reqs="FR-CAT-01 FR-CAT-02", rules="BR-L10N-01")
ep("adminSetProductStatus", "post", "/admin/products/{productId}/status", "admin", "Publish, unpublish or archive", req="ProductStatusRequest", res="AdminProduct", errors=["not_found", "invalid_transition", "publish_requirements_not_met", "concurrency_conflict"], reqs="FR-CAT-09", rules="BR-CAT-01, BR-CAT-08")
ep("adminSetOptions", "put", "/admin/products/{productId}/options", "admin", "Define up to two options and their values", req="OptionsInput", res="AdminProduct", errors=["validation_failed", "not_found", "in_use", "concurrency_conflict"], reqs="FR-CAT-04", rules="BR-CAT-03", validation="At most 2 options; a value used by a variant cannot be removed")
ep("adminCreateVariant", "post", "/admin/products/{productId}/variants", "admin", "Add a variant with its SKU, price and opening stock", req="VariantCreate", res="AdminVariant", status=201, errors=["validation_failed", "not_found", "duplicate_sku"], reqs="FR-CAT-04 FR-CAT-05 FR-CAT-07 FR-INV-01 FR-PRC-01", rules="BR-CAT-03, BR-CAT-04, BR-PRC-01", validation="Price > 0, two decimals; one value per defined option; initialStock >= 0")
ep("adminUpdateVariant", "put", "/admin/products/{productId}/variants/{variantId}", "admin", "Change SKU, price or active flag. Stock is changed only through inventory", req="VariantUpdate", res="AdminVariant", errors=["validation_failed", "not_found", "duplicate_sku", "publish_requirements_not_met", "concurrency_conflict"], reqs="FR-CAT-05 FR-CAT-07 FR-PRC-01", rules="BR-CAT-04, BR-CAT-08", validation="The last active variant of a published product cannot be deactivated")
ep("adminUploadImage", "post", "/admin/products/{productId}/images", "admin", "Upload an image with alternative text", req="ImageUpload", res="AdminImage", status=201, multipart=True, errors=["validation_failed", "not_found", "file_too_large", "unsupported_media_type", "invalid_image"], reqs="FR-CAT-06 NFR-07", rules="BR-CAT-05", validation="JPEG/PNG/WebP, up to 5 MB and 25 megapixels, at most 8 images per product", limit="upload")
ep("adminUpdateImage", "put", "/admin/products/{productId}/images/{imageId}", "admin", "Edit alternative text, order, option value or primary flag", req="ImageUpdate", res="AdminImage", errors=["validation_failed", "not_found"], reqs="FR-CAT-06")
ep("adminDeleteImage", "delete", "/admin/products/{productId}/images/{imageId}", "admin", "Remove an image", status=204, errors=["not_found", "publish_requirements_not_met"], reqs="FR-CAT-06", validation="The last image of a published product cannot be removed")
ep("adminListBrands", "get", "/admin/brands", "admin", "All brands with product counts", res="AdminBrandList", reqs="FR-CAT-02")
ep("adminCreateBrand", "post", "/admin/brands", "admin", "Add a brand", req="BrandInput", res="AdminBrand", status=201, errors=["validation_failed", "duplicate_name"], reqs="FR-CAT-02")
ep("adminUpdateBrand", "put", "/admin/brands/{brandId}", "admin", "Rename a brand", req="BrandInput", res="AdminBrand", errors=["validation_failed", "not_found", "duplicate_name", "concurrency_conflict"], reqs="FR-CAT-02")
ep("adminDeleteBrand", "delete", "/admin/brands/{brandId}", "admin", "Delete an unused brand", status=204, errors=["not_found", "in_use"], reqs="FR-CAT-02", rules="BR-CAT-06")

TAG = "Admin: categories"
ep("adminListCategories", "get", "/admin/categories", "admin", "All categories with counts", res="AdminCategoryList", reqs="FR-CAT-03")
ep("adminCreateCategory", "post", "/admin/categories", "admin", "Create a main category or subcategory", req="CategoryInput", res="AdminCategory", status=201, errors=["validation_failed", "category_depth_exceeded", "duplicate_name"], reqs="FR-CAT-03", rules="BR-CAT-02", validation="English name required; unique among siblings")
ep("adminUpdateCategory", "put", "/admin/categories/{categoryId}", "admin", "Rename, reorder or move a category", req="CategoryInput", res="AdminCategory", errors=["validation_failed", "not_found", "category_depth_exceeded", "duplicate_name", "concurrency_conflict"], reqs="FR-CAT-03", rules="BR-CAT-02", validation="A category with children cannot become a child")
ep("adminDeleteCategory", "delete", "/admin/categories/{categoryId}", "admin", "Delete a category with no products or children", status=204, errors=["not_found", "in_use"], reqs="FR-CAT-03", rules="BR-CAT-06")

TAG = "Admin: inventory"
ep("adminListInventory", "get", "/admin/inventory", "admin", "Stock per variant", res="InventoryPage", query=[("q", "str", "name or SKU"), ("filter", "enum:all|low|out", "default all")] + PAGE, reqs="FR-INV-01 FR-INV-04", rules="BR-INV-01, BR-INV-06")
ep("adminAdjustStock", "post", "/admin/inventory/{variantId}/adjustments", "admin", "Add or remove stock with a reason (T7)", req="AdjustmentRequest", res="Movement", status=201, errors=["validation_failed", "not_found", "insufficient_stock", "idempotency_key_reused"], reqs="FR-INV-02 FR-INV-03", rules="BR-INV-05", idem="`clientRequestId`: the same request again returns the first movement; a different one with the same value is refused", validation="quantityChange != 0; note required")
ep("adminListMovements", "get", "/admin/inventory/{variantId}/movements", "admin", "Stock history of a variant", res="MovementPage", query=PAGE, errors=["not_found"], reqs="FR-INV-03", rules="BR-INV-05")

TAG = "Admin: orders"
ep("adminListOrders", "get", "/admin/orders", "admin", "All orders with filters", res="AdminOrderPage", query=[("q", "str", "order number, customer name or e-mail"), ("status", "@OrderStatus", ""), ("paymentStatus", "@PaymentStatus", ""), ("needsRefund", "bool", "orders with a flagged charge not yet refunded, whatever their payment status"), ("customerId", "uuid", "")] + PAGE, reqs="FR-ORD-05 FR-USR-04")
ep("adminGetOrder", "get", "/admin/orders/{orderNumber}", "admin", "Order with attempts, history and allowed actions", res="AdminOrder", errors=["not_found"], reqs="FR-ORD-05 FR-PAY-03 FR-PAY-06", rules="BR-PAY-08")
ep("adminSetOrderStatus", "post", "/admin/orders/{orderNumber}/status", "admin", "Processing, Shipped, Delivered or Delivery failed (T6)", req="OrderStatusRequest", res="AdminOrder", errors=["validation_failed", "not_found", "invalid_transition", "concurrency_conflict"], reqs="FR-ORD-01 FR-ORD-05 FR-PAY-01", rules="BR-ORD-02, BR-ORD-06, BR-PAY-02", validation="reason required for DeliveryFailed", idem="`rowVersion` stops a repeat from applying twice")
ep("adminCancelOrder", "post", "/admin/orders/{orderNumber}/cancel", "admin", "Cancel before shipment (T4)", req="AdminCancelRequest", res="AdminOrder", errors=["not_found", "invalid_transition", "concurrency_conflict"], reqs="FR-ORD-03 FR-ORD-05", rules="BR-ORD-03, BR-ORD-04", idem="Cancelling a cancelled order returns it unchanged")
ep("adminRecordRefund", "post", "/admin/orders/{orderNumber}/refunds", "admin", "Record that a flagged charge was refunded outside the application (T8)", req="RefundRequest", res="AdminOrder", errors=["validation_failed", "not_found", "refund_not_applicable"], reqs="FR-PAY-06", rules="BR-PAY-01, BR-PAY-06", idem="A charge is refunded once; a repeat returns the order unchanged")
ep("adminGetInvoice", "get", "/admin/orders/{orderNumber}/invoice", "admin", "Invoice of any order", res="Invoice", errors=["not_found"], reqs="FR-PRC-05", rules="BR-PRC-07")

TAG = "Admin: customers"
ep("adminListCustomers", "get", "/admin/customers", "admin", "Customers with search", res="AdminCustomerPage", query=[("q", "str", "name or e-mail")] + PAGE, reqs="FR-USR-04", rules="BR-USR-05")
ep("adminGetCustomer", "get", "/admin/customers/{customerId}", "admin", "One customer with recent orders. Never any credential", res="AdminCustomer", errors=["not_found"], reqs="FR-USR-04", rules="BR-USR-05")
ep("adminDeactivateCustomer", "post", "/admin/customers/{customerId}/deactivate", "admin", "Deactivate and end all sessions at once (T10)", res="AdminCustomer", errors=["not_found"], reqs="FR-USR-04", rules="BR-USR-05", idem="Naturally idempotent", validation="Admin accounts are not customers and are 404 here")
ep("adminReactivateCustomer", "post", "/admin/customers/{customerId}/reactivate", "admin", "Reactivate; the customer must sign in again", res="AdminCustomer", errors=["not_found"], reqs="FR-USR-04", rules="BR-USR-05", idem="Naturally idempotent")

TAG = "Admin: coupons"
ep("adminListCoupons", "get", "/admin/coupons", "admin", "All coupons with derived state", res="CouponPage", query=PAGE, reqs="FR-PRC-02")
ep("adminGetCoupon", "get", "/admin/coupons/{couponId}", "admin", "One coupon", res="Coupon", errors=["not_found"], reqs="FR-PRC-02")
ep("adminCreateCoupon", "post", "/admin/coupons", "admin", "Create a coupon", req="CouponInput", res="Coupon", status=201, errors=["validation_failed", "duplicate_code"], reqs="FR-PRC-02 FR-PRC-03", rules="BR-PRC-03, BR-PRC-04", validation="Percent 1-100 or fixed > 0; endsAt after startsAt")
ep("adminUpdateCoupon", "put", "/admin/coupons/{couponId}", "admin", "Edit or (de)activate. Past orders are unaffected", req="CouponInput", res="Coupon", errors=["validation_failed", "not_found", "duplicate_code", "usage_limit_below_redeemed", "concurrency_conflict"], reqs="FR-PRC-02 FR-PRC-03", rules="BR-ORD-05", validation="Code cannot change after first use")

TAG = "Admin: settings and activity"
ep("adminGetSettings", "get", "/admin/settings", "admin", "Store, inventory, shipping, tax and notification settings", res="Settings", reqs="FR-SET-01 FR-SET-02 FR-SET-04 FR-NTF-01", rules="BR-SET-01, BR-SET-03")
ep("adminUpdateSettings", "put", "/admin/settings", "admin", "Save settings; all or nothing", req="Settings", res="Settings", errors=["validation_failed", "concurrency_conflict"], reqs="FR-SET-01 FR-SET-02 FR-SET-03 FR-CHK-03 FR-PRC-04 FR-NTF-01", rules="BR-SET-02, BR-PRC-06, BR-CHK-03", validation="Amounts >= 0; tax 0-100; threshold a whole number >= 0; valid e-mail")
ep("adminListActivity", "get", "/admin/activity-log", "admin", "Read-only administrative activity", res="ActivityPage", query=PAGE, reqs="FR-LOG-01", rules="BR-LOG-01")

RATE_LIMITS = {
    "default": "300 / minute per IP",
    "media": "1200 / minute per IP, counted apart from the other limits",
    "login": "5 / minute per IP and e-mail",
    "register": "5 / hour per IP",
    "recovery": "3 / 15 minutes per IP and e-mail",
    "refresh": "30 / minute per IP",
    "cart": "60 / minute per IP",
    "coupon": "20 / minute per user",
    "order": "10 / minute per user",
    "upload": "20 / minute per user",
    "webhook": "120 / minute per IP",
}
