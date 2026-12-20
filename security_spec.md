# Ecohue Security Specification

## 1. Data Invariants
1. **Product Ownership & Integrity**: Every `/products/{productId}` document must have valid `category` (`clothing` | `electronics`), non-negative numeric `price` (`<= 10000000`), bounded `variants` list (`1..10`, first item string `<= 40` chars), bounded string lengths matching `firebase-blueprint.json`, immutable `ownerId` and `createdAt`, and server timestamps.
2. **Store Settings Protection**: Only a verified admin (`isAdmin()`) may write `/storeSettings/main`. Public users may only `get` `main` (no collection `list`).
3. **PII Isolation on Orders**: `/orders/{orderId}` stores customer name, phone, and address. Reads (`get`, `list`) are strictly restricted to the order owner (`resource.data.userId == request.auth.uid`) or `isAdmin()`.
4. **Order Lifecycle & Terminal Locking**: Orders must be created with `status == 'pending'` and `userId == request.auth.uid`. Non-admin owners may only transition `pending -> cancelled`. Terminal states (`delivered`, `cancelled`) cannot be updated by non-admins.
5. **Admin Verification**: Bootstrapped admin email checks ALWAYS require `request.auth.token.email_verified == true`.
6. **Zero Client Admin Grants**: `/admins/{adminUid}` denies all client writes.

## 2. The "Dirty Dozen" Malicious Payloads (All Must Be Denied)
1. **Shadow Field on Product Create**: `{ ...validProduct, isFeaturedAdmin: true }` -> denied by `keys().hasOnly(...)`.
2. **Product Owner Spoofing**: `{ ...validProduct, ownerId: "other-user-uid" }` -> denied by `ownerId == request.auth.uid`.
3. **Negative Product Price**: `{ ...validProduct, price: -500 }` -> denied by `price >= 0`.
4. **Unbounded Variants Array**: `{ ...validProduct, variants: ["1","2","3","4","5","6","7","8","9","10","11"] }` -> denied by `variants.size() <= 10`.
5. **Product ID Poisoning**: Document ID `../../bad$id` or 200-char string -> denied by `isValidId(productId)`.
6. **Fake Client Timestamp on Product**: `{ ...validProduct, createdAt: Timestamp(2020-01-01) }` -> denied by `createdAt == request.time`.
7. **Unverified Email Admin Spoof**: Token `{ email: "omartowfique24@gmail.com", email_verified: false }` writing `/storeSettings/main` -> denied by `email_verified == true`.
8. **Cross-User Order Read**: User B calling `get` or `list` on User A's `/orders/{orderId}` -> denied by `userId == request.auth.uid`.
9. **Order Status Shortcutting on Create**: Creating `/orders/{orderId}` with `status: "delivered"` -> denied by `status == 'pending'`.
10. **Order Total Tampering Update**: Owner updating `total: 1` on existing order -> denied by `affectedKeys().hasOnly(['status', 'updatedAt'])`.
11. **Non-Admin Updating Terminal Order**: Owner changing `status: "cancelled"` back to `"pending"` -> denied by `existing().status == 'pending'`.
12. **Self-Admin Elevation**: User writing `/admins/{theirUid}` -> denied by `allow write: if false`.
