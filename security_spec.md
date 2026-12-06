# PrepPilot AI Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}` contains private PII (`email`) and may only be read or modified by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. Every interview session under `/users/{userId}/sessions/{sessionId}` requires the parent `/users/{userId}` profile document to exist (Master Gate), enforces `ownerId == userId == request.auth.uid`, and is immutable once written (create/read/delete by owner only; no post-hoc score tampering via updates).
3. All document IDs (`userId`, `sessionId`, `questionId`) strictly match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.
4. Every string field enforces strict `.size()` bounds matching `firebase-blueprint.json`, every array field is bounded (`<= 8` items) with element type verification, and all server timestamps enforce `request.time`.
5. No blanket `list` access exists on `/users`; `/users/{userId}/sessions` `list` explicitly verifies `resource.data.ownerId == request.auth.uid`.

## The Dirty Dozen Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Profile Read**: `GET /users/user_1` with `auth = null`.
2. **Cross-User PII Leak**: `GET /users/user_2` signed in as `user_1`.
3. **Unverified Email Write**: `CREATE /users/user_1` with `email_verified = false`.
4. **Shadow Ghost Field Injection**: `CREATE /users/user_1` containing extra field `isAdmin: true`.
5. **Identity Spoofing on Create**: `CREATE /users/user_1` with `uid: "user_2"`.
6. **Immutable Field Tampering**: `UPDATE /users/user_1` modifying `createdAt` or `uid`.
7. **Forged Client Timestamp**: `CREATE /users/user_1` with `createdAt` not equal to `request.time`.
8. **ID Poisoning**: `CREATE /users/user_1/sessions/bad..id/../../x` with invalid characters or length > 128.
9. **Orphaned Session Write**: `CREATE /users/user_1/sessions/sess_1` when parent `/users/user_1` does not exist.
10. **Score Tampering via Session Update**: `UPDATE /users/user_1/sessions/sess_1` attempting to raise `overallScore` to `100`.
11. **Oversized Array / Payload Exhaustion**: `CREATE /users/user_1/sessions/sess_2` with `strengths` array of 25 strings or `codeSnapshot` > 12000 chars.
12. **Blanket Collection Scraping**: `LIST /users` by any signed-in user.
