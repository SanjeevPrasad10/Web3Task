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
    <div className="min-h-dvh flex flex-col bg-[#FBF8F3] text-[#1E1B18]">
      <header className="border-b border-[#E5DDD0] bg-[#F2ECE1] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#C84B31]/15 border border-[#C84B31]/30 text-[#C84B31]">
              <Play className="h-4 w-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#1E1B18]">SyncTube</span>
                <span className="rounded-md border border-[#E5DDD0] bg-[#FBF8F3] px-2 py-0.5 font-mono text-xs font-semibold text-[#1E1B18]">
                  {roomId}
                </span>
              </div>
              <p className="text-xs text-[#6B6257] capitalize">Your role: {myRole}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                connected
                  ? 'border-[#2A6F68]/30 bg-[#2A6F68]/10 text-[#2A6F68]'
                  : 'border-amber-700/30 bg-amber-500/15 text-amber-900'
              }`}
            >
              {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{connected ? 'Connected' : 'Reconnecting'}</span>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] hover:bg-[#EAE1D3] px-3 text-xs sm:text-sm font-medium text-[#1E1B18] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-[#2A6F68]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied Link!' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#C84B31]/30 bg-[#C84B31]/10 hover:bg-[#C84B31]/20 px-3 text-xs sm:text-sm font-medium text-[#9F331D] transition-colors cursor-pointer"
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

        <aside className="rounded-2xl border border-[#E5DDD0] bg-[#F2ECE1] p-4 sm:p-5 h-fit shadow-xs">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[#FBF8F3] p-1 border border-[#E5DDD0]">
            <button
              type="button"
              onClick={() => setActiveTab('participants')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'participants'
                  ? 'bg-[#EAE1D3] text-[#1E1B18]'
                  : 'text-[#6B6257] hover:text-[#1E1B18]'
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
                  ? 'bg-[#EAE1D3] text-[#1E1B18]'
                  : 'text-[#6B6257] hover:text-[#1E1B18]'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Requests</span>
              {requests.length > 0 && (
                <span className="rounded-full bg-[#C84B31] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {requests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#EAE1D3] text-[#1E1B18]'
                  : 'text-[#6B6257] hover:text-[#1E1B18]'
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
