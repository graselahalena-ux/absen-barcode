# Security Specification — AbsensiQR Sekolah Firestore Rules

## 1. Data Invariants
1. **Default Deny**: No read or write is permitted outside explicitly declared collection blocks.
2. **Verified Identity**: All writes and admin checks require `request.auth != null && request.auth.token.email_verified == true`.
3. **Bootstrapped Admin**: `suprisma.jacob36@guru.smp.belajar.id` (verified email) or any UID registered in `/admins/{uid}` is an administrator.
4. **PII Isolation**: `/teachers/{guruId}` stores `email`, `noHp`, and `alamat`; `get` is restricted to admin or matching verified email; `list` is restricted to admin.
5. **Owner Scoping**: Teachers can only read/list their own `/attendance` and `/leaveRequests` documents where `ownerUid == request.auth.uid`.
6. **Immutable Fields**: `createdAt`, `ownerUid`, `actorUid`, `guruId`, `absensiId`, `izinId`, `liburId`, `logId`, and `tokenId` cannot be altered after creation.
7. **State Locking**: Once a `leaveRequests` document reaches `DISETUJUI` or `DITOLAK`, non-admins cannot alter it.
8. **Temporal Integrity**: `createdAt` on create and `updatedAt` on update must strictly equal `request.time`.
9. **Audit Immutability**: `/auditLogs` is strictly append-only (`update` and `delete` denied for everyone).
10. **Strict Keys & Types**: Every document enforces `hasAll`, `hasOnly`, string `.size()`, numeric bounds, regex IDs (`^[a-zA-Z0-9_\-]+$`), and enum allowlists.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read on `/teachers`**: `GET /teachers/GR-001` with `auth = null` -> `PERMISSION_DENIED`.
2. **Email spoof admin bypass**: `GET /teachers` with `auth.token.email = 'suprisma.jacob36@guru.smp.belajar.id'`, `email_verified = false` -> `PERMISSION_DENIED`.
3. **Self-assigned admin escalation**: `CREATE /admins/user123` with `{ uid: 'user123', role: 'ADMIN', ... }` as non-admin -> `PERMISSION_DENIED`.
4. **Ghost/shadow field injection**: `CREATE /leaveRequests/IZN-99` with extra field `isApprovedBypass: true` -> `PERMISSION_DENIED`.
5. **Pre-approved leave request spoofing**: Teacher creates `/leaveRequests/IZN-100` with `statusPersetujuan: 'DISETUJUI'` -> `PERMISSION_DENIED`.
6. **Cross-user ownerUid spoofing**: Teacher A creates `/attendance/ABS-1` with `ownerUid: 'teacher-B'` -> `PERMISSION_DENIED`.
7. **Forged client timestamp**: `CREATE /auditLogs/LOG-1` with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time` -> `PERMISSION_DENIED`.
8. **ID poisoning attack**: `CREATE /holidays/` with 200-char doc ID containing spaces/symbols -> `PERMISSION_DENIED`.
9. **String resource exhaustion**: `UPDATE /schoolConfig/main` with 5000-char `namaSekolah` -> `PERMISSION_DENIED`.
10. **Audit log tampering**: Admin attempts `UPDATE /auditLogs/LOG-1` or `DELETE /auditLogs/LOG-1` -> `PERMISSION_DENIED`.
11. **Terminal state overwrite**: Teacher modifies `/leaveRequests/IZN-1` after `statusPersetujuan == 'DISETUJUI'` -> `PERMISSION_DENIED`.
12. **Blanket list scraping**: Non-admin executes unfiltered `LIST /attendance` -> `PERMISSION_DENIED` (query must enforce `where('ownerUid', '==', uid)`).
