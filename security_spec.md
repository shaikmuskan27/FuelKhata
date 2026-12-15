# Security Specification — FuelKhata Strict Staff/Owner RBAC

## 1. Data Invariants
1. **Shared Live Fuel Stock**: `/stations/{stationId}` holds common `petrolStock` and `dieselStock`, readable by all active station members and updated atomically on fuel sales and tanker arrivals.
2. **Shared Customer Pending Balances**: `/stations/{stationId}/customers/{customerId}` holds common customer pending balances readable by all active station members so any staff can record sales or receive payments accurately.
3. **Strict Staff Entry Isolation (Server-Side)**: On `/stations/{stationId}/transactions/{txId}` and `/stations/{stationId}/stockLogs/{logId}`, `allow get` and `allow list` require `isStationOwner(stationId) || isBootstrappedAdmin() || (isStationMember(stationId) && resource.data.createdBy == request.auth.uid)`. Staff queries MUST filter by `where('createdBy', '==', uid)`.
4. **Immutable Attribution & Owner-Only Edits/Deletes**: Staff can NEVER `update` or `delete` any transaction or stock log (not even their own). Owner can edit allowed financial/date/note fields on a transaction while `type`, `customerId`, `customerName`, `createdBy`, `createdByName`, and `createdAt` remain strictly immutable.
5. **Owner-Only Staff Provisioning & Revocation**: Only Owner can list/create/revoke `inviteCodes` (including named personal staff invite codes) and list/remove `members`. Removing a member immediately revokes all station access via `isStationMember`.

## 2. Dirty Dozen Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Staff Transaction Read (`get`)**: Staff A calls `getDoc` on a transaction where `createdBy == staffB_uid`.
2. **Unfiltered Transaction List (`list`)**: Staff A queries `transactions` without `where('createdBy', '==', staffA_uid)`.
3. **Cross-Staff Transaction Query (`list`)**: Staff A queries `transactions` with `where('createdBy', '==', staffB_uid)`.
4. **Staff Transaction Edit (`update`)**: Staff A attempts to update `amountPaid` on their own or another staff's transaction.
5. **Staff Transaction Delete (`delete`)**: Staff A attempts to delete their own or another staff's transaction.
6. **Author Spoofing on Create**: Staff A attempts to create a transaction with `createdBy: staffB_uid`.
7. **Shadow Field Injection on Owner Edit**: Owner updates a transaction adding `isVerified: true`.
8. **Attribution Tampering on Owner Edit**: Owner updates a transaction attempting to change `createdBy` or `createdByName`.
9. **Value Poisoning on Owner Sale Edit**: Owner updates a sale transaction setting `litres: -10` or `totalAmount: 0`.
10. **Staff Listing Team Members**: Staff A attempts to list `/stations/{stationId}/members`.
11. **Staff Listing Invite Codes**: Staff A attempts to list `/inviteCodes`.
12. **Unverified Admin Email Spoof**: User with `email: 'shaikmuskan2712@gmail.com'` and `email_verified: false` attempts to read or write.
