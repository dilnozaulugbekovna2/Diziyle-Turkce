# Security Specification — DİZİYLE TÜRKÇE

## 1. Data Invariants
1. A private user profile (`/users/{userId}`) can only be read or mutated by the matching authenticated user (`request.auth.uid == userId`) or a verified admin.
2. Users cannot self-assign admin privileges or write to `/admins/{uid}`, `/content/{contentId}`, `/scenes/{sceneId}`, or `/exercises/{exerciseId}`.
3. Public leaderboard records (`/leaderboard/{userId}`) contain zero PII (`email` is strictly prohibited).
4. Subcollections under `/users/{userId}` (`vocabulary`, `progress`, `attempts`, `bookmarks`) strictly enforce `request.auth.uid == userId` and `userId` field integrity.
5. Exercise attempts (`/users/{userId}/attempts/{attemptId}`) are immutable once created.
6. All string fields enforce explicit `.size()` bounds and all IDs match `^[a-zA-Z0-9_\-]+$`.
7. Admin identity checks require both `request.auth.token.email_verified == true` and either the bootstrapped admin email (`dilnozaulugbekovna05@gmail.com`) or existence in `/admins/{uid}`.

## 2. The "Dirty Dozen" Payloads (All Must Fail)
1. **Identity Spoofing on Profile**: User `A` creates `/users/B` with `uid: "B"`.
2. **Privilege Escalation**: User `A` updates `/users/A` with shadow field `isAdmin: true`.
3. **Unverified Admin Email Spoof**: User with `email: "dilnozaulugbekovna05@gmail.com"` and `email_verified: false` writes `/content/x`.
4. **PII Leak via List**: Non-admin user `A` runs `list` query on `/users`.
5. **PII Injection into Leaderboard**: User `A` writes `email: "a@b.com"` to `/leaderboard/A`.
6. **Unauthorized Content Creation**: Non-admin user creates `/content/fake1`.
7. **Shadow Field Injection on Vocabulary**: User adds `adminNote: "hack"` to `/users/A/vocabulary/w1`.
8. **Invalid Level Enum**: User sets `level: "Z9"` in `/users/A`.
9. **Oversized String Poisoning**: User submits a 10,000-character string to `turkish` in vocabulary.
10. **Immutable Attempt Tampering**: User updates `/users/A/attempts/att1` to change `score` from 2 to 10.
11. **Malformed Document ID**: User creates `/users/A/vocabulary/bad id with spaces!`.
12. **Client-Spoofed Timestamp**: User creates `/users/A/attempts/att2` with `completedAt` not equal to `request.time`.
