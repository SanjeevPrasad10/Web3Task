import { useState } from 'react';
import { Bell, Check, Copy, LogOut, MessageSquare, Play, Users, Wifi, WifiOff } from 'lucide-react';
import type { ActionRequest, ChatMessage, Participant, Role, VideoState } from '../types';
import { Chat } from './Chat';
import { ParticipantList } from './ParticipantList';
import { RequestsPanel } from './RequestsPanel';
import { VideoPlayer } from './VideoPlayer';

interface RoomPageProps {
  roomId: string;
  myUserId: string;
  myRole: Role;
  connected: boolean;
  participants: Participant[];
  videoState: VideoState | null;
  videoReceivedAt: number | null;
  requests: ActionRequest[];
  chatMessages: ChatMessage[];
  onAssignRole: (userId: string, role: 'moderator' | 'participant') => void;
  onTransferHost: (userId: string) => void;
  onRemoveParticipant: (userId: string) => void;
  onRequestAction: (
    type: ActionRequest['type'],
    payload: { time?: number; videoId?: string }
  ) => void;
  onApproveRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string) => void;
  onSendChatMessage: (text: string) => void;
  onShowError: (message: string) => void;
  onLeaveRoom: () => void;
}

export function RoomPage({
  roomId,
  myUserId,
  myRole,
  connected,
  participants,
  videoState,
  videoReceivedAt,
  requests,
  chatMessages,
  onAssignRole,
  onTransferHost,
  onRemoveParticipant,
  onRequestAction,
  onApproveRequest,
  onRejectRequest,
  onSendChatMessage,
  onShowError,
  onLeaveRoom,
}: RoomPageProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'participants' | 'requests' | 'chat'>('participants');

  const handleCopyLink = async () => {
    const inviteUrl = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#0B0D17] text-[#F3F4F8]">
      <header className="border-b border-[#232942] bg-[#141829] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7C5CFF]/15 border border-[#7C5CFF]/35 text-[#7C5CFF]">
              <Play className="h-4 w-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#F3F4F8]">SyncTube</span>
                <span className="rounded-md border border-[#232942] bg-[#0B0D17] px-2 py-0.5 font-mono text-xs font-semibold text-[#F3F4F8]">
                  {roomId}
                </span>
              </div>
              <p className="text-xs text-[#A1A8C3] capitalize">Your role: {myRole}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                connected
                  ? 'border-[#FF6B6B]/35 bg-[#FF6B6B]/10 text-[#FF9494]'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-300'
              }`}
            >
              {connected ? (
                <span className="h-2 w-2 rounded-full bg-[#FF6B6B]" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              {connected && <Wifi className="h-3.5 w-3.5" />}
              <span>{connected ? 'Live' : 'Reconnecting'}</span>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#232942] bg-[#0B0D17] hover:bg-[#1E243D] px-3 text-xs sm:text-sm font-medium text-[#F3F4F8] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-[#7C5CFF]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied Link!' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#FF6B6B]/35 bg-[#FF6B6B]/10 hover:bg-[#FF6B6B]/20 px-3 text-xs sm:text-sm font-medium text-[#FF9494] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Leave</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_360px]">
        <section className="flex flex-col gap-4">
          <VideoPlayer
            videoState={videoState}
            videoReceivedAt={videoReceivedAt}
            myRole={myRole}
            onRequestAction={onRequestAction}
            onError={onShowError}
          />
        </section>

        <aside className="rounded-2xl border border-[#232942] bg-[#141829] p-4 sm:p-5 h-fit shadow-lg">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[#0B0D17] p-1 border border-[#232942]">
            <button
              type="button"
              onClick={() => setActiveTab('participants')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'participants'
                  ? 'bg-[#232942] text-[#F3F4F8]'
                  : 'text-[#8D95B2] hover:text-[#F3F4F8]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>People ({participants.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-[#232942] text-[#F3F4F8]'
                  : 'text-[#8D95B2] hover:text-[#F3F4F8]'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Requests</span>
              {requests.length > 0 && (
                <span className="rounded-full bg-[#FF6B6B] px-1.5 py-0.5 text-[10px] font-bold text-[#0B0D17]">
                  {requests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#232942] text-[#F3F4F8]'
                  : 'text-[#8D95B2] hover:text-[#F3F4F8]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Chat ({chatMessages.length})</span>
            </button>
          </div>

          {activeTab === 'participants' && (
            <ParticipantList
              participants={participants}
              myUserId={myUserId}
              myRole={myRole}
              onAssignRole={onAssignRole}
              onTransferHost={onTransferHost}
              onRemoveParticipant={onRemoveParticipant}
            />
          )}

          {activeTab === 'requests' && (
            <RequestsPanel
              requests={requests}
              myRole={myRole}
              onApprove={onApproveRequest}
              onReject={onRejectRequest}
            />
          )}

          {activeTab === 'chat' && (
            <Chat
              messages={chatMessages}
              myUserId={myUserId}
              onSendMessage={onSendChatMessage}
            />
          )}
        </aside>
      </main>
    </div>
  );
}
