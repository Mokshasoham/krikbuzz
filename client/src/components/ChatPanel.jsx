import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { formatClockTime } from '../lib/format.js';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

export function ChatPanel({ tall = false }) {
  const { isAuthenticated, user } = useAuth();
  const { messages, matchId } = useMatchSocket();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null); // { status, message }
  const scrollContainerRef = useRef(null);

  // Scroll only inside the chat box (never yank the outer page viewport)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    try {
      await apiRequest(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: { text: trimmed },
      });
      setText('');
    } catch (err) {
      setError({
        status: err.status,
        message: err.message || 'Failed to send message',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="flex flex-col p-4 sm:p-5">
      <SectionTitle
        icon={MessageSquare}
        title="Live Fan Chat"
        subtitle="AI-moderated • Max 5 messages / 10s"
      />

      <div
        ref={scrollContainerRef}
        aria-live="polite"
        className={`mt-4 min-h-0 space-y-2.5 overflow-y-auto overscroll-contain pr-1 ${
          tall ? 'h-[420px] max-h-[420px]' : 'h-[280px] max-h-[280px]'
        }`}
      >
        {messages.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="Chat is quiet"
            description="Start the conversation about this match! Messages are moderated in real time."
          />
        ) : (
          messages.map((msg) => {
            const isMine = user?.id === msg.userId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl border px-3.5 py-2 ${
                    isMine
                      ? 'border-emerald-500/35 bg-emerald-500/14 text-slate-100'
                      : msg.userRole === 'admin'
                      ? 'border-sky-500/35 bg-sky-500/12 text-slate-100'
                      : 'border-slate-800 bg-slate-900/75 text-slate-200'
                  }`}
                >
                  <div className="mb-0.5 flex items-center gap-2 text-[10px]">
                    <span className="font-semibold text-white">
                      {msg.userName}
                      {msg.userRole === 'admin' && (
                        <span className="ml-1 rounded bg-sky-500/25 px-1 text-[9px] uppercase text-sky-300">
                          Admin
                        </span>
                      )}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {formatClockTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm break-words">{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {error && (
        <div
          role="alert"
          className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
            error.status === 422
              ? 'border-rose-500/40 bg-rose-500/12 text-rose-200'
              : 'border-amber-500/40 bg-amber-500/12 text-amber-200'
          }`}
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {error.status === 422 ? 'Blocked by AI Moderation: ' : ''}
            {error.message}
          </span>
        </div>
      )}

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share your reaction..."
            aria-label="Chat message"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send message"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      ) : (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-3.5 py-2.5 text-xs text-slate-300">
          <span>Sign in to join the live match chat.</span>
          <Link
            to="/login"
            className="font-semibold text-emerald-400 hover:underline"
          >
            Log in
          </Link>
        </div>
      )}
    </Card>
  );
}
