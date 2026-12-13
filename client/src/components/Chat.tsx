import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import type { ChatMessage } from '../types';

interface ChatProps {
  messages: ChatMessage[];
  myUserId: string;
  onSendMessage: (text: string) => void;
}

function formatClockTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function Chat({ messages, myUserId, onSendMessage }: ChatProps) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }
    onSendMessage(trimmed.slice(0, 500));
    setText('');
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B6257]">
          Room Chat ({messages.length})
        </h2>
      </div>

      <div className="h-72 overflow-y-auto rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] p-3 space-y-2.5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-3">
            <MessageSquare className="mb-2 h-5 w-5 text-[#8A8075]" />
            <p className="text-sm text-[#6B6257]">No messages yet. Say hello to the room!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.userId === myUserId;
            return (
              <div
                key={msg.id}
                className={`rounded-xl border px-3 py-2 text-sm ${
                  isMe
                    ? 'border-[#C84B31]/25 bg-[#C84B31]/10'
                    : 'border-[#E5DDD0] bg-[#F2ECE1]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-0.5">
                  <span className="font-semibold text-[#1E1B18]">
                    {msg.username} {isMe ? '(You)' : ''}
                  </span>
                  <span className="text-[#6B6257]">{formatClockTime(msg.ts)}</span>
                </div>
                <p className="text-[#1E1B18] break-words leading-snug">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor="chat-message-input" className="sr-only">
          Chat message
        </label>
        <input
          id="chat-message-input"
          type="text"
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message..."
          className="min-h-11 flex-1 rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] px-3 text-sm text-[#1E1B18] placeholder:text-[#8A8075] focus:border-[#2A6F68] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Send message"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#C84B31] hover:bg-[#B23E26] disabled:opacity-40 disabled:cursor-not-allowed px-3.5 text-white transition-colors cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
