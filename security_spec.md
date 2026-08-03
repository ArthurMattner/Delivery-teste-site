# Security Specification

## Data Invariants
- A `UserProfile` must be owned by the user whose `uid` matches the document ID.
- Users cannot change their own `role` or `email` after creation (except maybe email if auth allows, but for this app let's keep it strict or admin-only).
- A `Store` can only be created/updated by its owner (ownerEmail).
- Only `admin` can list all users.
- Public data (stores and their products) can be read by anyone (or signed-in users, let's allow public read for stores so visitors can see them).

## The Dirty Dozen Payloads (Targeted to break Identity, Integrity, and State)
1. **Identity Spoofing**: User A attempts to create a profile with User B's UID.
2. **Privilege Escalation**: User A attempts to create a profile with `role: 'admin'`.
3. **Ghost Field Injection**: User attempts to add `isVerified: true` to their profile.
4. **Owner Hijacking**: User A attempts to change the `ownerEmail` of User B's store.
5. **PII Leak**: Unauthorized user attempts to read User B's profile (including CPF/phone).
6. **Immutable Field Mutation**: User attempts to change their `cpf` or `birthDate`.
7. **Cross-User Store Deletion**: User A attempts to delete User B's store.
8. **Invalid Data Type**: User attempts to set `minOrderValue` as a string.
9. **Regex Bypass**: User attempts to set a malformed CPF.
10. **State Shortcut**: User attempts to set a store as `isActive: true` without having any products (though rules might not check product count, but just for state logic).
11. **Resource Poisoning**: User attempts to set a 2MB string as store name.
12. **Unverified Auth**: User with unverified email attempts to create a store (if we enforce verification).

## Test Runner (firestore.rules.test.ts)
(Logic would go here to verify these payloads are denied)
