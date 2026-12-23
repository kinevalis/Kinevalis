# Kinevalis Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied for both read and write.
2. **Public Submission Hardening (`/community_feedback/{feedbackId}`)**:
   - Unauthenticated visitors may only `create` new feedback documents.
   - Created documents MUST match exact allowlisted keys (`keys().hasAll(...) && keys().hasOnly(...)`), strict enum values for `category`, `role`, and `status == 'Nuovo'`, empty `internalNote == ''`, strict string length bounds matching `firebase-blueprint.json`, valid document ID (`^[a-zA-Z0-9_-]+$`, max 128 chars), and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
3. **Admin-Only PII & Management Access**:
   - Because `community_feedback` may contain optional user contacts (`contact`, KVO/KVC codes) and private `internalNote`, `get`, `list`, `update`, and `delete` are strictly restricted to verified administrators (`isAdmin()`).
   - `isAdmin()` requires `request.auth != null` and either membership in `/admins/$(request.auth.uid)` or verified email match (`request.auth.token.email == 'emanuelfrr2002@gmail.com' && request.auth.token.email_verified == true`).
4. **Update Integrity**:
   - Admin updates MUST pass `isValidCommunityFeedback(incoming())`, keep `createdAt` and original submission fields immutable (`affectedKeys().hasOnly(['status', 'internalNote', 'updatedAt'])`), and enforce `incoming().updatedAt == request.time`.
5. **Admin Role Isolation (`/admins/{adminId}`)**:
   - Client SDK writes to `/admins/{adminId}` are strictly forbidden to prevent self-assigned admin privilege escalation.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Create**: Valid payload + extra key `isAdmin: true` -> rejected by `keys().hasOnly(...)`.
2. **Status Spoofing on Create**: Public create with `status: 'Risolto'` -> rejected by `incoming().status == 'Nuovo'`.
3. **Internal Note Injection on Create**: Public create with `internalNote: 'approvato'` -> rejected by `incoming().internalNote == ''`.
4. **Oversized Description (Denial of Wallet)**: `description` of 2,500 chars -> rejected by `size() <= 2000`.
5. **Invalid Category Enum**: `category: 'AdminOverride'` -> rejected by category allowlist.
6. **Client Timestamp Forgery**: `createdAt` set to a forged past client timestamp -> rejected by `createdAt == request.time`.
7. **Poisoned Document ID**: Document ID containing spaces or > 128 chars -> rejected by `isValidId(feedbackId)`.
8. **Unauthenticated List Scraping**: Public `list` query on `community_feedback` -> rejected by `isAdmin()`.
9. **Spoofed Unverified Admin Email**: Auth token with `email == 'emanuelfrr2002@gmail.com'` and `email_verified == false` -> rejected by `email_verified == true`.
10. **Non-Admin Update Attempt**: Signed-in non-admin tries to update `status` -> rejected by `isAdmin()`.
11. **Admin Mutating Immutable Fields**: Admin update modifying `createdAt` or `title` -> rejected by `affectedKeys().hasOnly(['status', 'internalNote', 'updatedAt'])`.
12. **Self-Assigned Admin Escalation**: Signed-in user attempts to write `/admins/{uid}` -> rejected by `allow write: if false`.
