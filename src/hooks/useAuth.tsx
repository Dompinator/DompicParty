import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { CustomGameDefinition, GameSection } from '../shared/customGameTypes';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  bio: string;
  gamesCreated: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityGameRecord extends CustomGameDefinition {
  authorUid: string;
  isPublished: boolean;
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  communityGames: CommunityGameRecord[];
  myGames: CommunityGameRecord[];
  authError: string | null;
  busy: boolean;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  updateProfileDetails: (updates: { displayName: string; bio: string }) => Promise<void>;
  publishCommunityGame: (game: CustomGameDefinition) => Promise<CommunityGameRecord>;
  deleteCommunityGame: (gameId: string) => Promise<void>;
  refreshCommunityGames: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeId(raw: string, fallbackPrefix = 'custom'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
  if (cleaned.length >= 2) return cleaned;
  return `${fallbackPrefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

function docToCommunityGame(data: Record<string, unknown>, id: string): CommunityGameRecord {
  const editorMode = data.editorMode === 'code' ? 'code' : 'blocks';
  const sections = Array.isArray(data.sections) ? (data.sections as GameSection[]) : [];
  return {
    id,
    name: String(data.name || 'Untitled Game'),
    category: String(data.category || 'Custom'),
    description: String(data.description || ''),
    minPlayers: Number(data.minPlayers || 2),
    maxPlayers: Number(data.maxPlayers || 20),
    hasPoints: Boolean(data.hasPoints),
    roundsToWin: Number(data.roundsToWin || 1),
    editorMode,
    sections,
    code: String(data.code || ''),
    createdBy: String(data.createdBy || 'Creator'),
    authorUid: String(data.authorUid || ''),
    isPublished: data.isPublished !== false,
    createdAt: toMillis(data.createdAt),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [communityGames, setCommunityGames] = useState<CommunityGameRecord[]>([]);
  const [myGames, setMyGames] = useState<CommunityGameRecord[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ensureUserProfile = useCallback(async (firebaseUser: User): Promise<UserProfile> => {
    const path = `users/${firebaseUser.uid}`;
    const ref = doc(db, 'users', firebaseUser.uid);
    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      setProfile(data);
      return data;
    }

    const safeName =
      (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Player')
        .trim()
        .slice(0, 48) || 'Player';
    const safeEmail = (firebaseUser.email || '').trim().slice(0, 160);
    const safePhoto = (firebaseUser.photoURL || '').trim().slice(0, 512);

    const newProfilePayload = {
      uid: firebaseUser.uid,
      displayName: safeName,
      email: safeEmail,
      photoURL: safePhoto,
      bio: '',
      gamesCreated: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(ref, newProfilePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    const localProfile: UserProfile = {
      uid: firebaseUser.uid,
      displayName: safeName,
      email: safeEmail,
      photoURL: safePhoto,
      bio: '',
      gamesCreated: 0,
    };
    setProfile(localProfile);
    return localProfile;
  }, []);

  const refreshCommunityGames = useCallback(async () => {
    const colPath = 'communityGames';
    try {
      const q = query(
        collection(db, colPath),
        where('isPublished', '==', true),
        limit(50),
      );
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => docToCommunityGame(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => b.createdAt - a.createdAt);
      setCommunityGames(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }

    const currentUid = auth.currentUser?.uid;
    if (currentUid) {
      try {
        const myQ = query(
          collection(db, colPath),
          where('authorUid', '==', currentUid),
          limit(50),
        );
        const mySnap = await getDocs(myQ);
        const mine = mySnap.docs
          .map((d) => docToCommunityGame(d.data() as Record<string, unknown>, d.id))
          .sort((a, b) => b.createdAt - a.createdAt);
        setMyGames(mine);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    } else {
      setMyGames([]);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (nextUser) {
        try {
          await ensureUserProfile(nextUser);
        } catch (err) {
          console.error(err);
        }
      } else {
        setProfile(null);
        setMyGames([]);
      }
      setAuthReady(true);
      void refreshCommunityGames().catch((err) => console.error(err));
    });
    return unsub;
  }, [ensureUserProfile, refreshCommunityGames]);

  const signInWithGoogle = useCallback(async () => {
    setBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfile(cred.user);
      await refreshCommunityGames();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed before completing login.');
      } else if (msg.includes('unauthorized-domain')) {
        setAuthError(
          'This domain is not yet allowlisted in Firebase Auth Authorized Domains.',
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setBusy(false);
    }
  }, [ensureUserProfile, refreshCommunityGames]);

  const signOutAccount = useCallback(async () => {
    setBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setProfile(null);
      setMyGames([]);
    } finally {
      setBusy(false);
    }
  }, []);

  const updateProfileDetails = useCallback(
    async (updates: { displayName: string; bio: string }) => {
      if (!auth.currentUser) {
        throw new Error('Sign in required to update profile.');
      }
      const uid = auth.currentUser.uid;
      const path = `users/${uid}`;
      const cleanName = updates.displayName.trim().slice(0, 48) || 'Player';
      const cleanBio = updates.bio.trim().slice(0, 200);
      const safePhoto = (auth.currentUser.photoURL || profile?.photoURL || '').slice(0, 512);

      setBusy(true);
      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: cleanName,
          bio: cleanBio,
          photoURL: safePhoto,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? { ...prev, displayName: cleanName, bio: cleanBio, photoURL: safePhoto }
            : prev,
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } finally {
        setBusy(false);
      }
    },
    [profile?.photoURL],
  );

  const publishCommunityGame = useCallback(
    async (rawGame: CustomGameDefinition): Promise<CommunityGameRecord> => {
      if (!auth.currentUser) {
        throw new Error('You must be logged in to publish gamemodes.');
      }
      const uid = auth.currentUser.uid;
      const gameId = sanitizeId(rawGame.id || `custom-${Date.now().toString(36)}`);
      const path = `communityGames/${gameId}`;

      const minPlayers = Math.max(1, Math.min(20, Math.round(rawGame.minPlayers || 2)));
      const maxPlayers = Math.max(minPlayers, Math.max(2, Math.min(32, Math.round(rawGame.maxPlayers || 20))));
      const roundsToWin = Math.max(1, Math.min(10, Math.round(rawGame.roundsToWin || 1)));
      const creatorName = (
        profile?.displayName ||
        auth.currentUser.displayName ||
        rawGame.createdBy ||
        'Creator'
      )
        .trim()
        .slice(0, 48) || 'Creator';

      const cleanSections = stripUndefined((rawGame.sections || []).slice(0, 20));
      const cleanCode = String(rawGame.code || '').slice(0, 24000);

      const gameRef = doc(db, 'communityGames', gameId);
      let existsAlready = false;
      try {
        const existingSnap = await getDoc(gameRef);
        existsAlready =
          existingSnap.exists() && existingSnap.data()?.authorUid === uid;
      } catch {
        existsAlready = false;
      }

      const finalId = existsAlready
        ? gameId
        : sanitizeId(`${gameId}-${uid.slice(0, 4)}`);
      const targetPath = `communityGames/${finalId}`;
      const targetRef = doc(db, 'communityGames', finalId);

      // Ensure user profile doc exists before communityGames create (Global Consistency Invariant)
      await ensureUserProfile(auth.currentUser);

      const basePayload = {
        id: finalId,
        name: (rawGame.name || 'Untitled Gamemode').trim().slice(0, 48) || 'Untitled Gamemode',
        category: (rawGame.category || 'Custom').trim().slice(0, 32) || 'Custom',
        description: (rawGame.description || '').trim().slice(0, 280),
        minPlayers,
        maxPlayers,
        hasPoints: Boolean(rawGame.hasPoints),
        roundsToWin,
        editorMode: rawGame.editorMode === 'code' ? ('code' as const) : ('blocks' as const),
        sections: cleanSections,
        code: cleanCode,
        createdBy: creatorName,
        authorUid: uid,
        isPublished: true,
      };

      if (existsAlready) {
        try {
          await updateDoc(targetRef, {
            name: basePayload.name,
            category: basePayload.category,
            description: basePayload.description,
            minPlayers: basePayload.minPlayers,
            maxPlayers: basePayload.maxPlayers,
            hasPoints: basePayload.hasPoints,
            roundsToWin: basePayload.roundsToWin,
            editorMode: basePayload.editorMode,
            sections: basePayload.sections,
            code: basePayload.code,
            createdBy: basePayload.createdBy,
            isPublished: basePayload.isPublished,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, targetPath);
        }
      } else {
        try {
          await setDoc(targetRef, {
            ...basePayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'users', uid), {
            gamesCreated: increment(1),
            updatedAt: serverTimestamp(),
          });
          setProfile((prev) =>
            prev ? { ...prev, gamesCreated: prev.gamesCreated + 1 } : prev,
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, targetPath);
        }
      }

      await refreshCommunityGames();

      return {
        ...basePayload,
        createdAt: Date.now(),
      };
    },
    [ensureUserProfile, profile?.displayName, refreshCommunityGames],
  );

  const deleteCommunityGame = useCallback(
    async (gameId: string) => {
      if (!auth.currentUser) return;
      const path = `communityGames/${gameId}`;
      try {
        await deleteDoc(doc(db, 'communityGames', gameId));
        await refreshCommunityGames();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [refreshCommunityGames],
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        communityGames,
        myGames,
        authError,
        busy,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signOutAccount,
        updateProfileDetails,
        publishCommunityGame,
        deleteCommunityGame,
        refreshCommunityGames,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
