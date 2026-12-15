# FuelKhata Firestore Security Specification

## 1. Master Source of Truth & Data Invariants
- **Master Gate**: Every business subcollection (`customers`, `transactions`, `stockLogs`, `members`) lives under `/stations/{stationId}`. Access is strictly derived from the parent station's `/stations/{stationId}/members/{request.auth.uid}` document. Removing a staff member immediately revokes all station access.
- **Verified Identity**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
- **PII Isolation**: `/users/{userId}` is strictly owner-only (`request.auth.uid == userId`, `list: false`). Customer phone numbers reside inside `/stations/{stationId}/customers/{customerId}` and are accessible only to verified members of that specific station.
- **No Self-Role Escalation**: Staff joining via `/inviteCodes/{code}` may only create `/stations/{stationId}/members/{request.auth.uid}` with `role == 'staff'` and a verified active `inviteCode` matching `stationId`. Only the station `ownerUid` can hold `role == 'owner'`.
- **Immutable Accounting Ledger**: `transactions` and `stockLogs` forbid `update`; only station owners may delete an entry for correction.
- **Temporal & Key Integrity**: All `createdAt`/`updatedAt`/`addedAt` fields must equal `request.time`, and every write enforces exact `keys().hasAll(...) && keys().hasOnly(...)` or `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/stations/st1/customers/c1` with `auth == null`.
2. **Unverified Email Spoof**: Write to `/stations/st1` with `email == 'shaikmuskan2712@gmail.com'` and `email_verified == false`.
3. **Cross-Station Data Leak**: Member of `st2` attempting `get` or `list` on `/stations/st1/customers`.
4. **Shadow Field Injection**: Create customer with valid fields plus ghost field `isAdmin: true`.
5. **Self-Assigned Owner Escalation**: Staff user creating `/stations/st1/members/staffUid` with `role: 'owner'`.
6. **Invalid Invite Code Join**: User creating `/stations/st1/members/uid` with fake `inviteCode: 'FAKE99'`.
7. **Invite Code Scraping**: Authenticated user attempting `list` on `/inviteCodes`.
8. **Staff Changing Fuel Rates**: Staff member updating `petrolRate` on `/stations/st1` (owner-only action).
9. **ID Poisoning**: Creating customer with 200-char ID or invalid characters `../admin`.
10. **Orphaned Transaction**: Creating `/stations/st1/transactions/tx1` referencing non-existent `customerId: 'ghost'`.
11. **Backdated Server Timestamp**: Creating transaction with client-supplied past `createdAt` != `request.time`.
12. **Tampering Immutable Ledger**: Staff or owner attempting `update` on `/stations/st1/transactions/tx1`.
