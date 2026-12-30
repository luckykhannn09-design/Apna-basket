# Apna Basket Security Specification

## 1. Data Invariants
- Users can only read/edit their own `/users/{uid}` document; role escalation to `admin` is strictly blocked.
- Shops must start with `approvedStatus: 'pending'` on seller self-registration; only Admins can approve/reject shops or modify `commissionPercent`.
- Delivery partners must start with `approvedStatus: 'pending'`, `walletBalance: 0`, `totalDeliveries: 0`; only Admins can approve partners or change commission rates.
- Orders belong to `customerId == request.auth.uid`, reference a valid `shopId`, bound `items.size() <= 30`, and lock once reaching terminal statuses (`delivered`, `cancelled`, `refunded`) except Admin intervention.
- Shopkeepers can only view and advance orders where `shopOwnerId == request.auth.uid` (`placed -> accepted -> packing -> ready`).
- Delivery partners can only claim `ready` orders and transition `picked_up -> delivered`.
- Transactions are immutable (no update/delete by non-admins) and must tie to a valid order.
- Complaints are readable/creatable only by the owning customer or Admin.

## 2. Adversarial "Dirty Dozen" Scenarios Blocked
1. Customer attempting to write `role: 'admin'` on `/users/{uid}` create/update.
2. Unauthenticated write to `/products`, `/shops`, `/orders`, or `/settings`.
3. Seller attempting to self-approve (`approvedStatus: 'approved'`) or set `commissionPercent: 0`.
4. Customer attempting to read another customer's `/users/{otherUid}` or `/orders/{otherOrderId}`.
5. Shopkeeper attempting to accept/modify an order belonging to a different shop.
6. Customer skipping order status directly from `placed` to `delivered`.
7. Delivery partner modifying a `cancelled` or `delivered` order to trigger duplicate commission.
8. Injecting oversized strings (> 128 char doc IDs or unbounded `items` arrays).
9. Spoofed unverified admin email (`email_verified: false`).
10. Adding shadow ghost fields (e.g. `isVerified: true`) via update payloads.
11. Non-admin modifying `/settings/platform` delivery fees or commission rates.
12. Deleting or rewriting immutable `/transactions` ledger records.
