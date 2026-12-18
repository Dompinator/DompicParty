import { useCallback, useEffect, useRef, useState } from 'react';
import type { CustomGameDefinition } from '../shared/customGameTypes';
import {
  createFirestoreRoom,
  dispatchFirestoreRoomAction,
  expireFirestoreSketchRoundIfNeeded,
  joinFirestoreRoom,
  leaveFirestoreRoom,
  subscribeFirestoreRoom,
  subscribePublicFirestoreRooms,
  tickFirestoreCustomBlockTimer,
} from '../shared/firestoreLobbyEngine';
import type { ClientMessage, LobbyState, PublicRoomSummary, ServerMessage } from '../shared/types';

const CLIENT_ID_KEY = 'dompic-party-client-id';
const ROOM_CODE_KEY = 'dompic-party-active-room';

function isStaticHosting(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.hostname.endsWith('.github.io')) return true;
  try {
    return new URLSearchParams(window.location.search).get('multiplayer') === 'firestore';
  } catch {
    return false;
  }
}

function getOrCreateClientId(): string {
  try {
    const existing = sessionStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const created = `client-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `client-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getSavedRoomCode(): string | null {
  try {
    return sessionStorage.getItem(ROOM_CODE_KEY);
  } catch {
    return null;
  }
}

export function useLobbySocket(knownCustomGames: CustomGameDefinition[] = []) {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [activeFirestoreRoomCode, setActiveFirestoreRoomCode] = useState<string | null>(() =>
    isStaticHosting() ? getSavedRoomCode() : null,
  );
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [customGames, setCustomGames] = useState<CustomGameDefinition[]>([]);
  const [connected, setConnected] = useState(false);
  const [staticMode] = useState<boolean>(() => isStaticHosting());
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const queueRef = useRef<ClientMessage[]>([]);
  const reconnectTimerRef = useRef<number | null>(null);
  const failedAttemptsRef = useRef(0);

  const customGamesRef = useRef<CustomGameDefinition[]>(knownCustomGames);
  customGamesRef.current = knownCustomGames;

  const activeRoomCodeRef = useRef<string | null>(activeFirestoreRoomCode);
  activeRoomCodeRef.current = activeFirestoreRoomCode;

  const sketchEndsAtRef = useRef<number | null>(null);
  const sketchExpireSentForEndsAtRef = useRef<number | null>(null);

  // Throttle live canvas strokes in Firestore mode to conserve write quota
  const pendingStrokeMsgRef = useRef<Extract<ClientMessage, { type: 'sketch:stroke' }> | null>(null);
  const strokeFlushTimerRef = useRef<number | null>(null);

  const flushPendingStroke = useCallback(async () => {
    if (strokeFlushTimerRef.current !== null) {
      window.clearTimeout(strokeFlushTimerRef.current);
      strokeFlushTimerRef.current = null;
    }
    const pending = pendingStrokeMsgRef.current;
    pendingStrokeMsgRef.current = null;
    const roomCode = activeRoomCodeRef.current;
    if (pending && roomCode) {
      await dispatchFirestoreRoomAction(roomCode, clientId, pending, customGamesRef.current);
    }
  }, [clientId]);

  // --- Mode A: Firestore Live Multiplayer (GitHub Pages / Static Hosting) ---
  useEffect(() => {
    if (!staticMode) return;
    let cancelled = false;
    const unsub = subscribePublicFirestoreRooms(
      (rooms) => {
        if (!cancelled) setPublicRooms(rooms);
      },
      () => {
        if (!cancelled) setConnected(true);
      },
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [staticMode]);

  useEffect(() => {
    if (!staticMode || !activeFirestoreRoomCode) {
      if (staticMode) {
        setLobby(null);
        sketchEndsAtRef.current = null;
      }
      return;
    }

    const unsub = subscribeFirestoreRoom(activeFirestoreRoomCode, clientId, (result) => {
      if (!result) {
        setLobby(null);
        setActiveFirestoreRoomCode(null);
        sketchEndsAtRef.current = null;
        try {
          sessionStorage.removeItem(ROOM_CODE_KEY);
        } catch {
          // ignore
        }
        return;
      }

      const belongsToRoom = result.lobby.players.some((p) => p.ownerClientId === clientId);
      if (!belongsToRoom) {
        setLobby(null);
        setActiveFirestoreRoomCode(null);
        try {
          sessionStorage.removeItem(ROOM_CODE_KEY);
        } catch {
          // ignore
        }
        return;
      }

      sketchEndsAtRef.current = result.sketchDrawingEndsAt;
      setLobby(result.lobby);
      setConnected(true);
    });

    return () => unsub();
  }, [staticMode, activeFirestoreRoomCode, clientId]);

  // Client-side smooth timer for DompicSketch + Host timeout trigger (1 write at timeout only!)
  useEffect(() => {
    if (!staticMode || !activeFirestoreRoomCode || !lobby?.activeGame) return;
    const active = lobby.activeGame;

    if (active.gameId === 'dompic-sketch' && active.phase === 'drawing') {
      const interval = window.setInterval(() => {
        const endsAt = sketchEndsAtRef.current;
        if (!endsAt) return;
        const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));

        setLobby((prev) => {
          if (!prev?.activeGame || prev.activeGame.gameId !== 'dompic-sketch') return prev;
          if (prev.activeGame.timeRemaining === remaining) return prev;
          return {
            ...prev,
            activeGame: {
              ...prev.activeGame,
              timeRemaining: remaining,
            },
          };
        });

        if (
          remaining <= 0 &&
          lobby.hostClientId === clientId &&
          sketchExpireSentForEndsAtRef.current !== endsAt
        ) {
          sketchExpireSentForEndsAtRef.current = endsAt;
          void expireFirestoreSketchRoundIfNeeded(activeFirestoreRoomCode);
        }
      }, 450);

      return () => window.clearInterval(interval);
    }

    if (
      active.gameId === 'custom' &&
      active.definition.editorMode === 'blocks' &&
      !active.runtime.finished &&
      active.runtime.timerRemaining !== null &&
      active.runtime.timerRemaining > 0 &&
      lobby.hostClientId === clientId
    ) {
      const interval = window.setInterval(() => {
        void tickFirestoreCustomBlockTimer(activeFirestoreRoomCode);
      }, 1000);
      return () => window.clearInterval(interval);
    }
  }, [
    staticMode,
    activeFirestoreRoomCode,
    lobby?.activeGame,
    lobby?.hostClientId,
    clientId,
  ]);

  // --- Mode B: Node WebSocket Server (Full-Stack / Localhost) ---
  const connectWebSocket = useCallback(() => {
    if (isStaticHosting()) return;
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        failedAttemptsRef.current = 0;
        setConnected(true);
        setError(null);

        const pending = [...queueRef.current];
        queueRef.current = [];
        for (const msg of pending) {
          ws.send(JSON.stringify(msg));
        }

        if (pending.length === 0) {
          try {
            const savedRoom = sessionStorage.getItem(ROOM_CODE_KEY);
            if (savedRoom) {
              ws.send(
                JSON.stringify({
                  type: 'lobby:rejoin',
                  code: savedRoom,
                  clientId,
                } satisfies ClientMessage),
              );
            } else {
              ws.send(JSON.stringify({ type: 'rooms:subscribe' } satisfies ClientMessage));
            }
          } catch {
            // ignore
          }
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          if (msg.type === 'lobby:state') {
            setLobby(msg.lobby);
            setError(null);
            try {
              sessionStorage.setItem(ROOM_CODE_KEY, msg.lobby.code);
            } catch {
              // ignore
            }
          } else if (msg.type === 'lobby:error') {
            setError(msg.message);
          } else if (msg.type === 'lobby:left') {
            setLobby(null);
            try {
              sessionStorage.removeItem(ROOM_CODE_KEY);
            } catch {
              // ignore
            }
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'rooms:subscribe' } satisfies ClientMessage));
            }
          } else if (msg.type === 'rooms:list') {
            setPublicRooms(msg.rooms);
          } else if (msg.type === 'custom:list') {
            setCustomGames(msg.games);
          }
        } catch {
          // ignore malformed server frame
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        failedAttemptsRef.current += 1;
        if (failedAttemptsRef.current > 8) return;
        if (reconnectTimerRef.current !== null) {
          window.clearTimeout(reconnectTimerRef.current);
        }
        reconnectTimerRef.current = window.setTimeout(() => {
          connectWebSocket();
        }, 1800);
      };
    } catch {
      setConnected(false);
    }
  }, [clientId]);

  useEffect(() => {
    if (staticMode) return;
    connectWebSocket();
    return () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [staticMode, connectWebSocket]);

  const send = useCallback(
    (msg: ClientMessage) => {
      setError(null);

      if (staticMode) {
        void (async () => {
          try {
            if (msg.type === 'rooms:subscribe' || msg.type === 'custom:list') {
              return;
            }
            if (msg.type === 'lobby:create') {
              const res = await createFirestoreRoom(msg);
              if (!res.ok) {
                setError(res.message);
                return;
              }
              try {
                sessionStorage.setItem(ROOM_CODE_KEY, res.code);
              } catch {
                // ignore
              }
              setActiveFirestoreRoomCode(res.code);
              return;
            }
            if (msg.type === 'lobby:join') {
              const res = await joinFirestoreRoom(msg);
              if (!res.ok) {
                setError(res.message);
                return;
              }
              try {
                sessionStorage.setItem(ROOM_CODE_KEY, res.code);
              } catch {
                // ignore
              }
              setActiveFirestoreRoomCode(res.code);
              return;
            }
            if (msg.type === 'lobby:rejoin') {
              const clean = msg.code.trim().toUpperCase();
              setActiveFirestoreRoomCode(clean || null);
              return;
            }
            if (msg.type === 'lobby:leave') {
              const roomCode = activeRoomCodeRef.current;
              setActiveFirestoreRoomCode(null);
              setLobby(null);
              try {
                sessionStorage.removeItem(ROOM_CODE_KEY);
              } catch {
                // ignore
              }
              if (roomCode) {
                await leaveFirestoreRoom(roomCode, clientId);
              }
              return;
            }

            const roomCode = activeRoomCodeRef.current;
            if (!roomCode) return;

            if (msg.type === 'sketch:stroke') {
              const prev = pendingStrokeMsgRef.current;
              if (prev && prev.stroke.id !== msg.stroke.id) {
                await flushPendingStroke();
              }
              pendingStrokeMsgRef.current = msg;
              if (strokeFlushTimerRef.current === null) {
                strokeFlushTimerRef.current = window.setTimeout(() => {
                  void flushPendingStroke();
                }, 260);
              }
              return;
            }

            if (
              msg.type === 'sketch:undo' ||
              msg.type === 'sketch:clear' ||
              msg.type === 'sketch:guess'
            ) {
              await flushPendingStroke();
            }

            const res = await dispatchFirestoreRoomAction(
              roomCode,
              clientId,
              msg,
              customGamesRef.current,
            );
            if (!res.ok) {
              setError(res.message);
            }
          } catch (err) {
            const text = err instanceof Error ? err.message : String(err);
            setError(text.includes('Quota exceeded') ? 'Database daily quota reached.' : text);
          }
        })();
        return;
      }

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify(msg));
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to send lobby request.');
        }
      } else {
        queueRef.current.push(msg);
        connectWebSocket();
      }
    },
    [staticMode, clientId, connectWebSocket, flushPendingStroke],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    clientId,
    lobby,
    publicRooms,
    customGames,
    connected,
    staticMode,
    error,
    clearError,
    send,
  };
}
