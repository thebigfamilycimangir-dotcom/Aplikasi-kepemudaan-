# Security Specification — THE BIG FAMILY CIMANGIR 06

## 1. Data Invariants
1. **Authenticated & Verified Access Only**: Unauthenticated requests cannot read or write any workspace or subcollection document.
2. **PII Isolation**: Youth member birth dates and WhatsApp numbers (`youthMembers`) and officer phone numbers/signatures (`officers`) can only be read or mutated by the workspace owner, an explicitly granted workspace role in `/workspaces/{workspaceId}/roles/{uid}`, or the bootstrapped verified organization admin (`thebigfamilycimangir@gmail.com`).
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after document creation; `updatedAt` must equal `request.time`.
4. **Strict Schema & Bounds**: Every document enforces exact key allowlists (`hasAll` + `hasOnly`), bounded string lengths, valid enums (`RT 01`/`RT 02`/`RT 03`), bounded numeric ranges, and regex-validated document IDs (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. Dirty Dozen Payloads (Must All Yield PERMISSION_DENIED)
1. **Unauthenticated Read**: `get /workspaces/rw06-cimangir/youthMembers/101` without auth.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `create` on `/workspaces/rw06-cimangir/youthMembers/m1`.
3. **Cross-Tenant PII Read**: Authenticated user B attempting `get` or `list` on user A's workspace `/workspaces/userA/youthMembers`.
4. **Identity Spoofing on Create**: User A attempting `create` on `/workspaces/userA/youthMembers/m2` with `ownerId: "userB"`.
5. **Shadow / Ghost Field Injection**: Sending extra field `isAdmin: true` or `shadowTag: "x"` in `create` or `update` payload.
6. **Document ID Poisoning**: Creating `/workspaces/userA/youthMembers/bad..id$123` or a 300-char ID.
7. **Timestamp Tampering**: Creating a document with client-forged `createdAt` in the past instead of `request.time`.
8. **Immutable Field Mutation**: Updating `ownerId` or `createdAt` on an existing `financeEntries` document.
9. **Oversized Signature Payload**: Writing a 200KB `signature` string into `officers` (exceeds `50000` limit).
10. **Invalid Enum / Value Poisoning**: Writing `rt: "RT 99"` into `youthMembers` or negative `amount: -5000` into `financeEntries`.
11. **Privilege Escalation on Roles**: Non-owner user attempting to add themselves into `/workspaces/rw06-cimangir/roles/{theirUid}`.
12. **Blanket List Scraping**: Listing `/workspaces` without `ownerId == request.auth.uid` filter (as non-admin).
