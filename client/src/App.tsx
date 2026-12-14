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
    requests,
    chatMessages,
    reactions,
    error,
    toasts,
    createRoom,
    joinRoom,
    leaveRoom,
    assignRole,
    removeParticipant,
    transferHost,
    requestAction,
    approveRequest,
    rejectRequest,
    sendChatMessage,
    sendReaction,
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

  // Re-check URL whenever leaving a room since pushState('/') does not trigger popstate
  useEffect(() => {
    if (!roomId) {
      setInitialRoomCode(extractRoomCodeFromPath(window.location.pathname));
    }
  }, [roomId]);

  const handleClearInvite = () => {
    window.history.replaceState(null, '', '/');
    setInitialRoomCode(null);
    clearError();
  };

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
          requests={requests}
          chatMessages={chatMessages}
          reactions={reactions}
          onAssignRole={assignRole}
          onTransferHost={transferHost}
          onRemoveParticipant={removeParticipant}
          onRequestAction={requestAction}
          onApproveRequest={approveRequest}
          onRejectRequest={rejectRequest}
          onSendChatMessage={sendChatMessage}
          onSendReaction={sendReaction}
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
          onClearInvite={handleClearInvite}
          onClearError={clearError}
        />
      )}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
