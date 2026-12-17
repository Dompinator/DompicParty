import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LobbyModal } from './components/LobbyModal';
import { LobbyView } from './components/LobbyView';
import { ChessGame } from './components/games/ChessGame';
import { DompicFrequencyGame } from './components/games/DompicFrequencyGame';
import { DompicTowerGame } from './components/games/DompicTowerGame';
import { DompicWaveGame } from './components/games/DompicWaveGame';
import { IBetchaGame } from './components/games/IBetchaGame';
import { ImposterGame } from './components/games/ImposterGame';
import { useLobbySocket } from './hooks/useLobbySocket';
import type { PublicRoomSummary } from './shared/types';
import { partyAudio } from './utils/audio';

export default function App() {
  const { clientId, lobby, publicRooms, error, clearError, send } = useLobbySocket();
  const [modalMode, setModalMode] = useState<'create' | 'join' | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<PublicRoomSummary | null>(null);
  const [inviteCode, setInviteCode] = useState('');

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
    send({ type: 'lobby:leave' });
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
    }
  };

  return (
    <div id="top" className="min-h-dvh flex flex-col">
      <Header
        inLobby={Boolean(lobby)}
        roomCode={lobby?.code}
        onLogoClick={() => {
          if (lobby) handleLeaveLobby();
        }}
        onLeaveLobby={handleLeaveLobby}
      />

      {!lobby ? (
        <HomeView
          publicRooms={publicRooms}
          onOpenHost={() => {
            clearError();
            setSelectedRoom(null);
            setModalMode('create');
          }}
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
      ) : lobby.activeGame ? (
        renderActiveGame()
      ) : (
        <LobbyView lobby={lobby} clientId={clientId} error={error} send={send} />
      )}

      <LobbyModal
        mode={modalMode}
        selectedRoom={selectedRoom}
        initialRoomCode={inviteCode}
        error={error}
        onClose={() => {
          clearError();
          setSelectedRoom(null);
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
          });
        }}
        onJoin={({ playerName, code, password }) => {
          send({ type: 'lobby:join', code, playerName, password, clientId });
        }}
      />
    </div>
  );
}
