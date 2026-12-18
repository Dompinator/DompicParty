import { useEffect, useMemo, useState } from 'react';
import { DiscoverView } from './components/DiscoverView';
import { GameBrowserView } from './components/GameBrowserView';
import { Header } from './components/Header';
import { LobbyModal } from './components/LobbyModal';
import { LobbyView } from './components/LobbyView';
import { ProfileView } from './components/ProfileView';
import { SandboxGate } from './components/SandboxGate';
import { Sidebar, type MainMenuTab } from './components/Sidebar';
import { ChessGame } from './components/games/ChessGame';
import { CustomGameView } from './components/games/CustomGameView';
import { DompicFrequencyGame } from './components/games/DompicFrequencyGame';
import { DompicRankGame } from './components/games/DompicRankGame';
import { DompicSketchGame } from './components/games/DompicSketchGame';
import { DompicTowerGame } from './components/games/DompicTowerGame';
import { DompicWaveGame } from './components/games/DompicWaveGame';
import { IBetchaGame } from './components/games/IBetchaGame';
import { ImposterGame } from './components/games/ImposterGame';
import { PromptDrawGame } from './components/games/PromptDrawGame';
import { SandboxView } from './components/sandbox/SandboxView';
import { useAuth } from './hooks/useAuth';
import { useLobbySocket } from './hooks/useLobbySocket';
import type { CustomGameDefinition } from './shared/customGameTypes';
import type { GameId, PublicRoomSummary } from './shared/types';
import { partyAudio } from './utils/audio';

export default function App() {
  const {
    user,
    profile,
    communityGames,
    publishCommunityGame,
    refreshCommunityGames,
  } = useAuth();
  const {
    clientId,
    lobby,
    publicRooms,
    customGames: serverCustomGames,
    connected,
    staticMode,
    error,
    clearError,
    send,
  } = useLobbySocket(communityGames);

  const [activeTab, setActiveTab] = useState<MainMenuTab>('discover');
  const [modalMode, setModalMode] = useState<'create' | 'join' | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<PublicRoomSummary | null>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [pendingHostGame, setPendingHostGame] = useState<{
    gameId: GameId;
    customGameId?: string;
    label?: string;
  } | null>(null);
  const [sandboxState, setSandboxState] = useState<{
    open: boolean;
    editGame: CustomGameDefinition | null;
  }>({ open: false, editGame: null });

  const mergedCommunityGames = useMemo(() => {
    const map = new Map<string, CustomGameDefinition>();
    for (const cg of communityGames) map.set(cg.id, cg);
    for (const cg of serverCustomGames) map.set(cg.id, cg);
    return Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
  }, [communityGames, serverCustomGames]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && !lobby) {
      setSelectedRoom(null);
      setInviteCode(roomParam.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8));
      setModalMode('join');
      params.delete('room');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [lobby]);

  useEffect(() => {
    if (lobby) {
      setModalMode(null);
      setSelectedRoom(null);
    }
  }, [lobby]);

  const handleLeaveLobby = () => {
    partyAudio.stopAll();
    setSandboxState({ open: false, editGame: null });
    send({ type: 'lobby:leave' });
  };

  const handlePublishFromSandbox = async (
    published: CustomGameDefinition,
  ): Promise<CustomGameDefinition> => {
    const saved = await publishCommunityGame(published);
    send({ type: 'custom:publish', game: saved });
    if (lobby && lobby.hostClientId === clientId) {
      send({ type: 'lobby:select_game', gameId: 'custom', customGameId: saved.id });
    }
    return saved;
  };

  const renderActiveGame = () => {
    if (!lobby || !lobby.activeGame) return null;
    const game = lobby.activeGame;
    switch (game.gameId) {
      case 'dompic-wave':
        return <DompicWaveGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'dompic-frequency':
        return <DompicFrequencyGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'chess':
        return <ChessGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'dompic-tower':
        return <DompicTowerGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'imposter':
        return <ImposterGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'i-betcha':
        return <IBetchaGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'dompic-sketch':
        return <DompicSketchGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'prompt-draw':
        return <PromptDrawGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'dompic-rank':
        return <DompicRankGame lobby={lobby} game={game} clientId={clientId} send={send} />;
      case 'custom':
        return <CustomGameView lobby={lobby} game={game} clientId={clientId} send={send} />;
    }
  };

  const creatorName =
    profile?.displayName ||
    user?.displayName ||
    lobby?.players.find((p) => p.ownerClientId === clientId && !p.isLocalExtra)?.name ||
    'Creator';

  const openHostDialog = (gameId?: GameId, customGameId?: string, label?: string) => {
    clearError();
    setSelectedRoom(null);
    setPendingHostGame(
      typeof gameId === 'string' ? { gameId, customGameId, label } : null,
    );
    setModalMode('create');
  };

  const openSandboxWithOptionalGame = (editGame?: CustomGameDefinition | null) => {
    if (lobby) {
      setSandboxState({ open: true, editGame: editGame || null });
    } else {
      setSandboxState({ open: false, editGame: editGame || null });
      setActiveTab('sandbox');
    }
  };

  // In-Lobby & Lobby-Sandbox Full-Screen Layout
  if (lobby) {
    return (
      <div id="top" className="min-h-dvh flex flex-col">
        <Header
          inLobby
          roomCode={lobby.code}
          onLogoClick={() => {
            setSandboxState({ open: false, editGame: null });
            handleLeaveLobby();
          }}
          onLeaveLobby={handleLeaveLobby}
        />

        {sandboxState.open ? (
          user ? (
            <SandboxView
              initialGame={sandboxState.editGame}
              authorName={creatorName}
              onPublish={handlePublishFromSandbox}
              onBack={() => {
                partyAudio.stopAll();
                setSandboxState({ open: false, editGame: null });
              }}
            />
          ) : (
            <div className="p-4">
              <div className="mx-auto max-w-[720px]">
                <button
                  type="button"
                  onClick={() => setSandboxState({ open: false, editGame: null })}
                  className="mb-2 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Back to Lobby
                </button>
              </div>
              <SandboxGate />
            </div>
          )
        ) : lobby.activeGame ? (
          renderActiveGame()
        ) : (
          <LobbyView
            lobby={lobby}
            clientId={clientId}
            serverCustomGames={serverCustomGames}
            communityGames={communityGames}
            error={error}
            send={send}
            onOpenSandbox={(editGame) => openSandboxWithOptionalGame(editGame)}
          />
        )}
      </div>
    );
  }

  // Main Menu Layout with Persistent Left Sidebar (Discover, Sandbox, Game Browser, Profile)
  return (
    <div id="top" className="min-h-dvh flex flex-col md:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          partyAudio.stopAll();
          if (tab !== 'sandbox') {
            setSandboxState({ open: false, editGame: null });
          }
          setActiveTab(tab);
        }}
      />

      <div className="min-w-0 flex-1">
        {activeTab === 'discover' && (
          <DiscoverView
            publicRooms={publicRooms}
            staticMode={staticMode}
            connected={connected}
            onOpenHost={() => openHostDialog()}
            onSelectPublicRoom={(room) => {
              clearError();
              setSelectedRoom(room);
              setInviteCode(room.code);
              setModalMode('join');
            }}
            onOpenCodeJoin={(code = '') => {
              clearError();
              setSelectedRoom(null);
              setInviteCode(code);
              setModalMode('join');
            }}
            onRefreshRooms={() => {
              send({ type: 'rooms:subscribe' });
            }}
          />
        )}

        {activeTab === 'sandbox' &&
          (user ? (
            <SandboxView
              key={sandboxState.editGame?.id || 'draft'}
              initialGame={sandboxState.editGame}
              authorName={creatorName}
              onPublish={handlePublishFromSandbox}
              onBack={() => {
                partyAudio.stopAll();
                setSandboxState({ open: false, editGame: null });
                setActiveTab('discover');
              }}
            />
          ) : (
            <SandboxGate />
          ))}

        {activeTab === 'browser' && (
          <GameBrowserView
            communityGames={mergedCommunityGames}
            onRefreshCommunity={() => {
              void refreshCommunityGames();
            }}
            onHostGame={(gameId, customGameId, label) => openHostDialog(gameId, customGameId, label)}
            onOpenInSandbox={(cg) => openSandboxWithOptionalGame(cg)}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView onOpenSandbox={(cg) => openSandboxWithOptionalGame(cg)} />
        )}
      </div>

      <LobbyModal
        mode={modalMode}
        selectedRoom={selectedRoom}
        initialRoomCode={inviteCode}
        staticMode={staticMode}
        defaultPlayerName={profile?.displayName || user?.displayName || ''}
        preselectedGameLabel={pendingHostGame?.label || null}
        error={error}
        onClose={() => {
          clearError();
          setSelectedRoom(null);
          setPendingHostGame(null);
          setModalMode(null);
        }}
        onCreate={({ playerName, roomName, isPublic, password, playAlone }) => {
          send({
            type: 'lobby:create',
            playerName,
            roomName,
            isPublic,
            password,
            clientId,
            playAlone,
            initialGameId: pendingHostGame?.gameId,
            initialCustomGameId: pendingHostGame?.customGameId,
          });
        }}
        onJoin={({ playerName, code, password }) => {
          send({ type: 'lobby:join', code, playerName, password, clientId });
        }}
      />
    </div>
  );
}
