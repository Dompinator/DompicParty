# DompicPARTY Security Specification (Phase 0)

## 1. Data Invariants
1. **User Profile Ownership & PII Isolation (`/users/{userId}`)**:
   - Every `UserProfile` document belongs exclusively to the Firebase Auth user whose `uid` equals `{userId}` and `data.uid`.
   - `email`, `uid`, `createdAt` are immutable after creation (and `email` is never stored on `/communityGames`).
   - Non-owners and unauthenticated users cannot `get`, `list`, `create`, `update`, or `delete` any `/users/{userId}` document.
2. **Community Gamemode Authorship & Validation (`/communityGames/{gameId}`)**:
   - Only authenticated users with verified email (`request.auth.token.email_verified == true`) and an initialized `/users/{uid}` profile can create, update, or delete their own `/communityGames/{gameId}` document.
   - `authorUid` and `createdAt` are immutable after creation; `createdAt` / `updatedAt` must strictly equal `request.time`.
   - Only documents with `isPublished == true` (or owned by `request.auth.uid`) can be read or listed.
   - Strict field allowlisting (`hasAll` + `hasOnly`), type checks, string length bounds, integer range checks, and bounded `sections` array checks prevent shadow fields and payload bloat.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Profile Read**: Anonymous client attempts `getDoc(doc(db, 'users', 'userA'))`.
2. **Cross-User Profile PII Read**: Signed-in `userB` attempts `getDoc(doc(db, 'users', 'userA'))`.
3. **Blanket User Collection Scrape**: Signed-in `userB` attempts `getDocs(collection(db, 'users'))`.
4. **Shadow Field Injection on Profile**: `userA` attempts `setDoc` with extra field `isAdmin: true`.
5. **Backdated Timestamp Spoof on Profile**: `userA` attempts `setDoc` with `createdAt: new Date(0)` instead of `serverTimestamp()`.
6. **Inflated `gamesCreated` Counter on Create**: `userA` attempts `setDoc` on profile with `gamesCreated: 999`.
7. **Unauthenticated Sandbox Publish**: Signed-out visitor attempts `setDoc(doc(db, 'communityGames', 'hack1'), ...)`.
8. **Author Impersonation on Community Game**: Signed-in `userB` attempts `setDoc(doc(db, 'communityGames', 'fake'), { authorUid: 'userA', ... })`.
9. **Unauthorized Update of Another Creator's Game**: Signed-in `userB` attempts `updateDoc(doc(db, 'communityGames', 'gameByA'), { name: 'Hijacked' })`.
10. **Immutable Author Reassignment**: `userA` attempts `updateDoc(doc(db, 'communityGames', 'gameByA'), { authorUid: 'userB' })`.
11. **Code Payload Resource Exhaustion (DoW)**: `userA` attempts to write a 200KB `code` string or 100 `sections` array into `communityGames`.
12. **Unpublished Draft Scraping**: `userB` attempts `getDocs(collection(db, 'communityGames'))` without filtering `isPublished == true` (to read `userA`'s unpublished `isPublished: false` doc).
13. **Private Room Listing Scrape**: Client queries `collection(db, 'rooms')` without `where('isPublic', '==', true)` to enumerate private lobbies.
14. **Multi-Player Room Deletion Attack**: Outsider attempts `deleteDoc(doc(db, 'rooms', 'ROOM12'))` while `playerCount > 1`.
15. **Shadow Field / Oversized Room Name Poisoning**: Client writes a ghost field or 500-char `name` to `/rooms/ROOM12`.

