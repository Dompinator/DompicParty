import { useCallback, useEffect, useRef, useState } from 'react';
import type { CustomGameDefinition } from '../shared/customGameTypes';
import type { ClientMessage, LobbyState, PublicRoomSummary, ServerMessage } from '../shared/types';

const CLIENT_ID_KEY = 'dompic-party-client-id';
const ROOM_CODE_KEY = 'dompic-party-active-room';

function isStaticHosting(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.endsWith('.github.io');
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

export function useLobbySocket() {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [customGames, setCustomGames] = useState<CustomGameDefinition[]>([]);
  const [connected, setConnected] = useState(false);
  const [staticMode] = useState<boolean>(() => isStaticHosting());
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const queueRef = useRef<ClientMessage[]>([]);
  const reconnectTimerRef = useRef<number | null>(null);
  const failedAttemptsRef = useRef(0);

  const connect = useCallback(() => {
    if (isStaticHosting()) {
      setConnected(false);
      return;
    }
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
          connect();
        }, 1800);
      };
    } catch {
      setConnected(false);
    }
  }, [clientId]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  const send = useCallback(
    (msg: ClientMessage) => {
      setError(null);
      if (isStaticHosting()) {
        if (msg.type === 'lobby:create' || msg.type === 'lobby:join') {
          setError(
            'Live multiplayer rooms require the DompicPARTY Node server. Static GitHub Pages hosts Account, Profile, Game Browser, and Sandbox playtesting!',
          );
        }
        return;
      }
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
      } else {
        queueRef.current.push(msg);
        connect();
      }
    },
    [connect],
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
