# Security Specification — Paytm Saarthi AI

## 1. Data Invariants
1. Every document in `users/{userId}` can only be read, created, or updated by the authenticated, email-verified owner (`request.auth.uid == userId`). No blanket `list` access is allowed on `users`.
2. Every document in `transactions`, `products`, `goals`, `loanApplications`, `fraudChecks`, and `auditLogs` MUST bind `ownerId == request.auth.uid`, enforce valid alphanumeric/dash/underscore document IDs (`isValidId`), and enforce exact key allowlists (`hasAll` + `hasOnly`).
3. `createdAt` is strictly validated against `request.time` on creation and immutable on update; `updatedAt` is strictly validated against `request.time` on creation and update.
4. `loanApplications` enforce terminal-state locking: once `status` becomes `'disbursed'` or `'withdrawn'`, further client-side updates are blocked.
5. `auditLogs` are append-only (`create` and `read`/`list` by owner only; no `update` or `delete`).
6. PII (`email`, `displayName`, `businessName`) in `users/{userId}` is strictly isolated to the owner (`get` only when `request.auth.uid == userId`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Transaction**: Creating a transaction with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User Profile**: Updating `/users/{uid}` with an extra undeclared field `isAdmin: true` -> `PERMISSION_DENIED` (`hasOnly` check fails).
3. **Blanket User List Scraping**: Querying `list` on `/users` -> `PERMISSION_DENIED`.
4. **Unscoped Transaction List**: Querying `list` on `/transactions` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
5. **Document ID Poisoning**: Creating `/products/` with a 2KB junk document ID or special characters `../admin` -> `PERMISSION_DENIED` (`isValidId` fails).
6. **Temporal Spoofing**: Creating a transaction with a backdated `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`.
7. **Immutable Owner Tampering**: Updating a `goal` document to change `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
8. **Terminal State Bypass on Loan**: Attempting to update a `loanApplications` doc whose existing `status == 'disbursed'` back to `'submitted'` -> `PERMISSION_DENIED`.
9. **Value Type Poisoning**: Updating `products.stockLeft` with a negative number or string `"unlimited"` -> `PERMISSION_DENIED`.
10. **Denial-of-Wallet String Bloat**: Submitting a `fraudChecks.inputText` string > 600 chars -> `PERMISSION_DENIED`.
11. **Unverified Email Bypass**: Attempting writes with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Attempting to `update` or `delete` an entry in `/auditLogs/{logId}` -> `PERMISSION_DENIED`.
