import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { formatClockTime } from '../lib/format.js';
import { BROADCAST_EASE } from './MotionPrimitives.jsx';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

export function ChatPanel({ tall = false }) {
  const { isAuthenticated, user } = useAuth();
  const { messages, matchId } = useMatchSocket();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const scrollContainerRef = useRef(null);

  // Scroll strictly inside the chat box (never yank the outer page viewport)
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
        tone="steel"
        title="Live Fan Chat"
        subtitle="Moderated • Up to 5 messages / 10s"
        action={
          messages.length > 0 ? (
            <span className="rounded-full border border-[#384358] bg-[#384358]/55 px-2 py-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
              {messages.length}
            </span>
          ) : null
        }
      />

      <div
        ref={scrollContainerRef}
        aria-live="polite"
        className={`mt-4 min-h-0 space-y-2 overflow-y-auto overscroll-contain rounded-lg border border-[#384358] bg-[#161E2F] p-2.5 ${
          tall ? 'h-[420px] max-h-[420px]' : 'h-[280px] max-h-[280px]'
        }`}
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              icon={MessageSquare}
              title="Chat is quiet"
              description="Start the conversation! Messages are moderated in real time."
            />
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const isMine = user?.id === msg.userId;
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: BROADCAST_EASE }}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl border px-3 py-2 ${
                      isMine
                        ? 'border-[#FFA586]/40 bg-[#FFA586]/12 text-slate-100'
                        : msg.userRole === 'admin'
                        ? 'border-[#384358] bg-[#384358]/60 text-slate-100'
                        : 'border-[#384358] bg-[#1B2438] text-slate-200'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center gap-2 text-[10px]">
                      <span className="font-semibold text-white">
                        {msg.userName}
                        {msg.userRole === 'admin' && (
                          <span className="ml-1 rounded bg-[#384358] px-1 py-0.5 font-mono text-[8px] font-bold text-[#FFA586] uppercase">
                            Admin
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[9px] text-slate-500 tabular-nums">
                        {formatClockTime(msg.createdAt)}
                      </span>
                    </div>
                    <p className="text-[13px] leading-snug break-words">{msg.text}</p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className={`mt-2.5 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              error.status === 422
                ? 'border-[#B51A2B]/65 bg-[#541A2E]/75 text-rose-100'
                : 'border-[#FFA586]/35 bg-[#541A2E]/60 text-[#FFA586]'
            }`}
          >
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {error.status === 422 ? 'Blocked by Moderation: ' : ''}
              {error.message}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share your reaction..."
            aria-label="Chat message"
            className="min-w-0 flex-1 rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#FFA586] focus:outline-none"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            disabled={sending || !text.trim()}
            aria-label="Send message"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#B51A2B] px-3.5 py-2 text-xs font-semibold text-white uppercase transition hover:bg-[#991524] disabled:cursor-not-allowed disabled:bg-[#384358] disabled:text-slate-500"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </motion.button>
        </form>
      ) : (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] px-3.5 py-2.5 text-xs text-slate-400">
          <span>Sign in to join the live match chat.</span>
          <Link to="/login" className="font-semibold text-[#FFA586] hover:underline">
            Log in
          </Link>
        </div>
      )}
    </Card>
  );
}
