import { Check, Clock, X } from 'lucide-react';
import type { ActionRequest, Role } from '../types';

interface RequestsPanelProps {
  requests: ActionRequest[];
  myRole: Role;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string) => void;
}

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function describeRequest(req: ActionRequest): string {
  if (req.type === 'play') {
    return 'wants to Play the video';
  }
  if (req.type === 'pause') {
    return 'wants to Pause the video';
  }
  if (req.type === 'seek') {
    const timeLabel = typeof req.payload.time === 'number' ? formatSeconds(req.payload.time) : '00:00';
    return `wants to Seek to ${timeLabel}`;
  }
  if (req.type === 'change_video') {
    return `suggested video (${req.payload.videoId || 'YouTube'})`;
  }
  return 'requested an action';
}

export function RequestsPanel({
  requests,
  myRole,
  onApprove,
  onReject,
}: RequestsPanelProps) {
  const canApprove = myRole === 'host' || myRole === 'moderator';

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A89690]">
          {canApprove ? `Pending Requests (${requests.length})` : `My Requests (${requests.length})`}
        </h2>
      </div>

      {requests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#352A27] bg-[#14100F] p-5 text-center">
          <Clock className="mx-auto mb-2 h-5 w-5 text-[#786862]" />
          <p className="text-sm text-[#A89690]">
            {canApprove
              ? 'No pending viewer requests right now.'
              : 'No pending requests. Use Suggest Video or the Request buttons under the video.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {requests.map((req) => (
            <li
              key={req.requestId}
              className="rounded-xl border border-[#352A27] bg-[#14100F] p-3"
            >
              <p className="text-sm text-[#FBF4EF]">
                <strong className="font-semibold">{canApprove ? req.fromUsername : 'You'}</strong>{' '}
                <span className="text-[#A89690]">{describeRequest(req)}</span>
              </p>

              {canApprove ? (
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApprove(req.requestId)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#FF7A45] hover:bg-[#FF8C5E] px-3 py-1.5 text-xs font-semibold text-[#14100F] transition-colors cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Approve</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onReject(req.requestId)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/12 hover:bg-rose-500/22 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              ) : (
                <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#FFC857]">
                  <Clock className="h-3 w-3" />
                  <span>Waiting for Host or Moderator approval...</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
