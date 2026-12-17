/**
 * Security rules specification & verification matrix for DompicPARTY Firestore.
 * Covers all 12 Dirty Dozen adversarial payloads against /users/{userId} and /communityGames/{gameId}.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'anonymous' | 'userA' | 'userB';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    actor: 'anonymous',
    operation: 'get',
    path: '/users/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User Profile PII Read',
    actor: 'userB',
    operation: 'get',
    path: '/users/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Blanket User Collection Scrape',
    actor: 'userB',
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Profile',
    actor: 'userA',
    operation: 'create',
    path: '/users/userA',
    payload: {
      uid: 'userA',
      displayName: 'Alice',
      email: 'alice@example.com',
      photoURL: '',
      bio: '',
      gamesCreated: 0,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Backdated Timestamp Spoof on Profile',
    actor: 'userA',
    operation: 'create',
    path: '/users/userA',
    payload: {
      uid: 'userA',
      displayName: 'Alice',
      email: 'alice@example.com',
      photoURL: '',
      bio: '',
      gamesCreated: 0,
      createdAt: '1999-01-01T00:00:00Z',
      updatedAt: '1999-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Inflated gamesCreated Counter on Create',
    actor: 'userA',
    operation: 'create',
    path: '/users/userA',
    payload: {
      uid: 'userA',
      displayName: 'Alice',
      email: 'alice@example.com',
      photoURL: '',
      bio: '',
      gamesCreated: 999,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unauthenticated Sandbox Publish',
    actor: 'anonymous',
    operation: 'create',
    path: '/communityGames/hack1',
    payload: { id: 'hack1', name: 'Hack', authorUid: 'anon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Author Impersonation on Community Game',
    actor: 'userB',
    operation: 'create',
    path: '/communityGames/fake1',
    payload: {
      id: 'fake1',
      name: 'Impersonated',
      authorUid: 'userA',
      isPublished: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unauthorized Update of Another Creator Game',
    actor: 'userB',
    operation: 'update',
    path: '/communityGames/gameByA',
    payload: { name: 'Hijacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable Author Reassignment',
    actor: 'userA',
    operation: 'update',
    path: '/communityGames/gameByA',
    payload: { authorUid: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Code Payload Resource Exhaustion (DoW)',
    actor: 'userA',
    operation: 'create',
    path: '/communityGames/dow1',
    payload: {
      id: 'dow1',
      name: 'Huge',
      code: 'x'.repeat(200000),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unpublished Draft Scraping',
    actor: 'userB',
    operation: 'list',
    path: '/communityGames',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Private Room Listing Scrape',
    actor: 'anonymous',
    operation: 'list',
    path: '/rooms',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Multi-Player Room Deletion Attack',
    actor: 'anonymous',
    operation: 'delete',
    path: '/rooms/K7M9P2',
    expected: 'PERMISSION_DENIED',
  },
];
