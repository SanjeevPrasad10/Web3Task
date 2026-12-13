import { useState } from 'react';
import { Bell, Check, Copy, LogOut, MessageSquare, Play, Users, WifiOff } from 'lucide-react';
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
    <div className="min-h-dvh flex flex-col bg-[#14100F] text-[#FBF4EF]">
      <header className="border-b border-[#352A27] bg-[#211A18] px-4 py-3 sm:px-6 shadow-md shadow-black/25">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7A45] to-[#FFC857] text-[#14100F] shadow-sm shadow-[#FF7A45]/25">
              <Play className="h-4 w-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#FBF4EF]">SyncTube</span>
                <span className="rounded-lg border border-[#FF7A45]/35 bg-[#FF7A45]/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#FFC857]">
                  {roomId}
                </span>
              </div>
              <p className="text-xs text-[#A89690] capitalize">Your role: {myRole}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                connected
                  ? 'border-[#FFC857]/40 bg-[#FFC857]/12 text-[#FFC857]'
                  : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
              }`}
            >
              {connected ? (
                <span className="h-2 w-2 rounded-full bg-[#FFC857]" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              <span>{connected ? 'Live' : 'Reconnecting'}</span>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#352A27] bg-[#14100F] hover:bg-[#2B221F] px-3.5 text-xs sm:text-sm font-medium text-[#FBF4EF] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-[#FFC857]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied Link!' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#352A27] bg-[#14100F] hover:border-rose-400/45 hover:bg-rose-500/12 px-3.5 text-xs sm:text-sm font-medium text-[#FBF4EF] hover:text-rose-200 transition-colors cursor-pointer"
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

        <aside className="rounded-2xl border border-[#352A27] bg-[#211A18] p-4 sm:p-5 h-fit shadow-xl shadow-black/30">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[#14100F] p-1 border border-[#352A27]">
            <button
              type="button"
              onClick={() => setActiveTab('participants')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'participants'
                  ? 'bg-[#FF7A45] text-[#14100F]'
                  : 'text-[#A89690] hover:text-[#FBF4EF]'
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
                  ? 'bg-[#FF7A45] text-[#14100F]'
                  : 'text-[#A89690] hover:text-[#FBF4EF]'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Requests</span>
              {requests.length > 0 && (
                <span className="rounded-full bg-[#FFC857] px-1.5 py-0.5 text-[10px] font-bold text-[#14100F]">
                  {requests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#FF7A45] text-[#14100F]'
                  : 'text-[#A89690] hover:text-[#FBF4EF]'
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
