# Security Specification - AI Marketing & Booking Agent

## Data Invariants
1. A Lead must have a `userId` that matches the authenticated user.
2. A UserConfig document ID must match the authenticated user's `uid`.
3. Leads are immutable after creation, except for the `status` field.
4. UserConfigs can only be read and written by the owner.

## The Dirty Dozen Payloads

1. **Spoofed Lead Creation**: User A tries to create a lead with `userId` of User B. (Expected: DENIED)
2. **Unauthorized Lead Read**: User A tries to list leads belonging to User B. (Expected: DENIED)
3. **Malformed Lead ID**: Lead creation with a 1MB string as ID. (Expected: DENIED)
4. **Lead Update Hijack**: User A tries to update a Lead document belonging to User B. (Expected: DENIED)
5. **Immutable Field Mutation**: User A tries to change the `formId` of an existing Lead. (Expected: DENIED)
6. **UserConfig Identity Theft**: User A tries to create a UserConfig document with User B's UID as the document ID. (Expected: DENIED)
7. **Cross-Tenant Access**: Attempting to read `/userConfigs/some-other-uid`. (Expected: DENIED)
8. **Resource Poisoning**: Writing a Lead with a 2MB field data array. (Expected: DENIED)
9. **Unverified Write**: Attempt to create a lead from an unverified email account (if verification required). (Expected: DENIED)
10. **Shadow Field Injection**: Adding an `isAdmin: true` field to a UserConfig. (Expected: DENIED)
11. **Status Skipping**: Updating a lead status to an invalid enum value. (Expected: DENIED)
12. **Blanket Read Attack**: Attempting `db.collection('leads').get()` without a filter. (Expected: DENIED)
