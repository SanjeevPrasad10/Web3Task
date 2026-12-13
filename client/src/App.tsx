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
    videoState,
    videoReceivedAt,
    error,
    toasts,
    createRoom,
    joinRoom,
    leaveRoom,
    assignRole,
    removeParticipant,
    pushToast,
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
          videoState={videoState}
          videoReceivedAt={videoReceivedAt}
          onAssignRole={assignRole}
          onRemoveParticipant={removeParticipant}
          onShowError={(msg) => pushToast(msg, 'error')}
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
