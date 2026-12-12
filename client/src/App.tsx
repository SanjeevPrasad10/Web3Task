import { useEffect, useState } from 'react';
import { Landing } from './components/Landing';
import { RoomPage } from './components/RoomPage';
import { Toasts } from './components/Toasts';
import { extractRoomCodeFromPath, useRoom } from './hooks/useRoom';

export default function App() {
  const {
    connected,
    joining,
    roomId,
    myUserId,
    myRole,
    participants,
    error,
    toasts,
    createRoom,
    joinRoom,
    leaveRoom,
    dismissToast,
    clearError,
  } = useRoom();

  const [initialRoomCode, setInitialRoomCode] = useState<string | null>(() =>
    extractRoomCodeFromPath(window.location.pathname)
  );

  useEffect(() => {
    const handlePopState = () => {
      setInitialRoomCode(extractRoomCodeFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return (
    <>
      {roomId ? (
        <RoomPage
          roomId={roomId}
          myUserId={myUserId}
          myRole={myRole}
          connected={connected}
          participants={participants}
          onLeaveRoom={leaveRoom}
        />
      ) : (
        <Landing
          initialRoomCode={initialRoomCode}
          joining={joining}
          error={error}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onClearError={clearError}
        />
      )}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
