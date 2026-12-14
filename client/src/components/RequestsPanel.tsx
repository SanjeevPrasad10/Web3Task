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
      {requests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2B2320] bg-[#120F0E] p-5 text-center">
          <p className="text-sm text-[#8D7E78]">No pending requests.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {requests.map((req) => (
            <li
              key={req.requestId}
              className="rounded-xl border border-[#2B2320] bg-[#120F0E] p-3"
            >
              <p className="text-sm text-[#E5DCD5]">
                <strong className="font-semibold">{canApprove ? req.fromUsername : 'You'}</strong>{' '}
                <span className="text-[#8D7E78]">{describeRequest(req)}</span>
              </p>

              {canApprove ? (
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApprove(req.requestId)}
                    className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#C96A44] hover:bg-[#D67B56] px-3 py-1.5 text-xs font-semibold text-[#120F0E] transition-colors cursor-pointer"
                  >
                    Approve
                  </button>

                  <button
                    type="button"
                    onClick={() => onReject(req.requestId)}
                    className="inline-flex flex-1 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              ) : (
                <p className="mt-1.5 text-xs font-medium text-[#C89B4B]">
                  Waiting for approval...
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
