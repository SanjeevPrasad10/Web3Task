import { useState } from 'react';
import { Play } from 'lucide-react';
import type {
  ActionRequest,
  ChatMessage,
  EmojiReaction,
  Participant,
  Role,
  VideoState,
} from '../types';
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
  reactions: EmojiReaction[];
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
  onSendReaction: (emoji: string) => void;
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
  reactions,
  onAssignRole,
  onTransferHost,
  onRemoveParticipant,
  onRequestAction,
  onApproveRequest,
  onRejectRequest,
  onSendChatMessage,
  onSendReaction,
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
    <div className="min-h-dvh flex flex-col bg-[#120F0E] text-[#E5DCD5]">
      <header className="border-b border-[#2B2320] bg-[#1A1514] px-4 py-3 sm:px-6 shadow-md shadow-black/25">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#C96A44] to-[#C89B4B] text-[#120F0E]">
              <Play className="h-4 w-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#E5DCD5]">SyncTube</span>
                <span className="rounded-lg border border-[#C96A44]/30 bg-[#C96A44]/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#C89B4B]">
                  {roomId}
                </span>
              </div>
              <p className="text-xs text-[#8D7E78] capitalize">{myRole}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                connected
                  ? 'border-[#C89B4B]/35 bg-[#C89B4B]/10 text-[#C89B4B]'
                  : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${connected ? 'bg-[#C89B4B]' : 'bg-rose-400'}`}
              />
              <span>{connected ? 'Live' : 'Reconnecting'}</span>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-10 items-center rounded-xl border border-[#2B2320] bg-[#120F0E] hover:bg-[#241D1B] px-3.5 text-xs sm:text-sm font-medium text-[#E5DCD5] transition-colors cursor-pointer"
            >
              {copied ? 'Copied' : 'Copy Link'}
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-10 items-center rounded-xl border border-[#2B2320] bg-[#120F0E] hover:border-rose-400/40 hover:bg-rose-500/10 px-3.5 text-xs sm:text-sm font-medium text-[#E5DCD5] hover:text-rose-200 transition-colors cursor-pointer"
            >
              Leave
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
            reactions={reactions}
            onRequestAction={onRequestAction}
            onSendReaction={onSendReaction}
            onError={onShowError}
          />
        </section>

        <aside className="rounded-2xl border border-[#2B2320] bg-[#1A1514] p-4 sm:p-5 h-fit shadow-xl shadow-black/30">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[#120F0E] p-1 border border-[#2B2320]">
            <button
              type="button"
              onClick={() => setActiveTab('participants')}
              className={`inline-flex items-center justify-center rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'participants'
                  ? 'bg-[#C96A44] text-[#120F0E]'
                  : 'text-[#8D7E78] hover:text-[#E5DCD5]'
              }`}
            >
              People ({participants.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-[#C96A44] text-[#120F0E]'
                  : 'text-[#8D7E78] hover:text-[#E5DCD5]'
              }`}
            >
              <span>Requests</span>
              {requests.length > 0 && (
                <span className="rounded-full bg-[#C89B4B] px-1.5 py-0.5 text-[10px] font-bold text-[#120F0E]">
                  {requests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`inline-flex items-center justify-center rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#C96A44] text-[#120F0E]'
                  : 'text-[#8D7E78] hover:text-[#E5DCD5]'
              }`}
            >
              Chat ({chatMessages.length})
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
