# BreatheBetter AI 2.0 — Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Health Data)**: `/users/{userId}` and all private subcollections (`/familyMembers`, `/exposureLogs`, `/healthCheckIns`) are readable and writable strictly when `request.auth.uid == userId` and `request.auth.token.email_verified == true` for writes.
2. **Master Gate Relational Sync**: Every subcollection write under `/users/{userId}/*` verifies parent existence via `exists(/databases/$(database)/documents/users/$(userId))` and enforces `incoming().ownerId == userId`.
3. **Immutable Ownership & Timestamps**: `ownerId`, `authorId`, and `createdAt` can never change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **Strict Key & Size Enforcement**: Every create enforces `keys().hasAll(...) && keys().hasOnly(...)`; every update enforces `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`; every string and array enforces strict `.size()` bounds.
5. **Verified Shared Tips**: `/communityTips/{tipId}` restricts `allow list` to `resource.data.visibility == 'public'`, requires verified auth and `authorId == request.auth.uid` on create, and restricts delete/update to the original author.

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/alice`**: No auth token -> DENIED.
2. **Cross-user PII read (`/users/alice` by `bob`)**: `request.auth.uid != userId` -> DENIED.
3. **Identity Spoofing on create (`/users/bob/familyMembers/m1` with `ownerId: "alice"`)**: `ownerId != request.auth.uid` -> DENIED.
4. **Shadow/Ghost field injection (`/users/alice` with `isAdmin: true`)**: Rejected by `keys().hasOnly(...)` -> DENIED.
5. **Unverified email write (`email_verified: false` creating community tip)**: Rejected by `isVerifiedUser()` -> DENIED.
6. **ID Poisoning (`memberId` containing 1,500 chars or `/$..`)**: Rejected by `isValidId(memberId)` -> DENIED.
7. **Denial-of-Wallet oversized string (`tip` > 400 chars or `notes` > 240 chars)**: Rejected by `.size()` checks -> DENIED.
8. **Unbounded array injection (`watchlistCities` length 50)**: Rejected by `watchlistCities.size() <= 8` -> DENIED.
9. **Client-forged timestamp (`createdAt` != `request.time`)**: Rejected by temporal integrity check -> DENIED.
10. **Immutable field mutation (changing `ownerId` or `createdAt` during update)**: Rejected by `affectedKeys().hasOnly(...)` and immutability gate -> DENIED.
11. **Value Poisoning on whitelisted update key (`safeAqiLimit: "unlimited"` or `99999`)**: Rejected by `isValidFamilyMember(incoming())` -> DENIED.
12. **Cross-user deletion of another neighbor's `/communityTips/{tipId}`**: Rejected by `existing().authorId == request.auth.uid` -> DENIED.
