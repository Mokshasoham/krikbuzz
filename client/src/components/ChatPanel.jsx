import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare, Send, ShieldAlert, SmilePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest, getWsUrl } from '../lib/api.js';
import { formatClockTime } from '../lib/format.js';
import { BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

const REACTION_EMOJIS = ['🔥', '👏', '🏏', '😮', '😂', '❤️'];

const COMPOSER_EMOJIS = [
  '🔥', '👏', '🏏', '🎉', '💪', '🏆',
  '😮', '😂', '😭', '❤️', '🙌', '⚡',
  '4️⃣', '6️⃣', '🎯', '👀', '🤩', '😎',
];

export function ChatPanel({ tall = false, roomMatchId = null, title = 'Live Fan Chat' }) {
  const { isAuthenticated, user } = useAuth();
  const { messages: ctxMessages, matchId: ctxMatchId } = useMatchSocket();
  const isCustomRoom = Boolean(roomMatchId);
  const matchId = roomMatchId || ctxMatchId;

  const [roomMessages, setRoomMessages] = useState([]);
  const messages = isCustomRoom ? roomMessages : ctxMessages;

  // Dedicated isolated chat + emoji-reaction stream for real fixture rooms
  useEffect(() => {
    if (!isCustomRoom || !roomMatchId) return undefined;
    let active = true;
    let ws = null;
    let reconnectTimer = null;

    setRoomMessages([]);
    apiRequest(`/api/matches/${encodeURIComponent(roomMatchId)}/chat?limit=60`)
      .then((data) => {
        if (active && Array.isArray(data?.messages)) {
          setRoomMessages(data.messages);
        }
      })
      .catch(() => {
        // Non-fatal
      });

    const connect = () => {
      if (!active) return;
      try {
        ws = new WebSocket(getWsUrl(roomMatchId, 0));
        ws.onmessage = (event) => {
          let payload;
          try {
            payload = JSON.parse(event.data);
          } catch {
            return;
          }
          if (payload.type === 'chat' && payload.message?.id) {
            setRoomMessages((prev) => {
              if (prev.some((m) => m.id === payload.message.id)) return prev;
              const next = [...prev, payload.message];
              return next.length > 100 ? next.slice(next.length - 100) : next;
            });
          } else if (payload.type === 'chat_reaction' && Array.isArray(payload.reactions)) {
            setRoomMessages((prev) =>
              prev.map((m) =>
                m.id === payload.messageId ? { ...m, reactions: payload.reactions } : m
              )
            );
          } else if (payload.type === 'chat_deleted') {
            setRoomMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
          }
        };
        ws.onclose = () => {
          if (active) {
            reconnectTimer = setTimeout(connect, 3000);
          }
        };
      } catch {
        // Non-fatal
      }
    };
    connect();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [isCustomRoom, roomMatchId]);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [activePickerId, setActivePickerId] = useState(null); // messageId whose reaction tray is open
  const [composerPickerOpen, setComposerPickerOpen] = useState(false);
  const [pendingReactKey, setPendingReactKey] = useState(null); // `${messageId}:${emoji}`
  const scrollContainerRef = useRef(null);
  const panelRef = useRef(null);

  // Scroll strictly inside the chat box only when a NEW message arrives (never on reactions)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  // Close open emoji trays on outside click or Escape
  useEffect(() => {
    if (!activePickerId && !composerPickerOpen) return undefined;
    const handlePointerDown = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setActivePickerId(null);
        setComposerPickerOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setActivePickerId(null);
        setComposerPickerOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [activePickerId, composerPickerOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    setComposerPickerOpen(false);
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

  const handleInsertEmoji = (emoji) => {
    setText((prev) => {
      const next = prev ? `${prev}${emoji}` : emoji;
      return next.length <= 500 ? next : prev;
    });
  };

  const handleReact = async (messageId, emoji) => {
    setActivePickerId(null);
    if (!isAuthenticated) {
      setError({ status: 401, message: 'Sign in to react to fan messages.' });
      return;
    }
    const key = `${messageId}:${emoji}`;
    if (pendingReactKey === key) return;

    setPendingReactKey(key);
    setError(null);
    try {
      await apiRequest(`/api/matches/${matchId}/chat/${encodeURIComponent(messageId)}/react`, {
        method: 'POST',
        body: { emoji },
      });
    } catch (err) {
      setError({
        status: err.status,
        message: err.message || 'Failed to update reaction',
      });
    } finally {
      setPendingReactKey(null);
    }
  };

  return (
    <Card className="flex flex-col p-4 sm:p-5">
      <div ref={panelRef} className="flex flex-col">
        <SectionTitle
          icon={MessageSquare}
          tone="steel"
          title={title}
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
          className={`mt-4 min-h-0 space-y-2.5 overflow-y-auto overscroll-contain rounded-lg border border-[#384358] bg-[#161E2F] p-2.5 ${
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
                const reactions = Array.isArray(msg.reactions) ? msg.reactions : [];
                const pickerOpen = activePickerId === msg.id;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18, ease: BROADCAST_EASE }}
                    className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`relative max-w-[90%] rounded-xl border px-3 py-2 ${
                        isMine
                          ? 'border-[#FFA586]/40 bg-[#FFA586]/12 text-slate-100'
                          : msg.userRole === 'admin'
                          ? 'border-[#384358] bg-[#384358]/60 text-slate-100'
                          : 'border-[#384358] bg-[#1B2438] text-slate-200'
                      }`}
                    >
                      <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px]">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate font-semibold text-white">
                            {msg.userName}
                            {msg.userRole === 'admin' && (
                              <span className="ml-1 rounded bg-[#384358] px-1 py-0.5 font-mono text-[8px] font-bold text-[#FFA586] uppercase">
                                Admin
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-mono text-[9px] text-slate-500 tabular-nums">
                            {formatClockTime(msg.createdAt)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setActivePickerId((prev) => (prev === msg.id ? null : msg.id))
                          }
                          aria-label={`React to message from ${msg.userName}`}
                          aria-expanded={pickerOpen}
                          title="Add reaction"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-transparent text-slate-400 transition hover:border-[#384358] hover:bg-[#242F49] hover:text-[#FFA586] ${
                            pickerOpen
                              ? 'border-[#FFA586]/40 bg-[#242F49] text-[#FFA586] opacity-100'
                              : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
                          }`}
                        >
                          <SmilePlus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>

                      <p className="text-[13px] leading-snug break-words">{msg.text}</p>

                      {/* Reaction Popover Tray */}
                      <AnimatePresence>
                        {pickerOpen && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 2 }}
                            transition={SPRING_SNAPPY}
                            role="group"
                            aria-label="Choose a reaction"
                            className={`absolute top-7 z-20 flex items-center gap-0.5 rounded-full border border-[#384358] bg-[#242F49] px-1.5 py-1 shadow-lg shadow-black/40 ${
                              isMine ? 'right-1' : 'left-1'
                            }`}
                          >
                            {REACTION_EMOJIS.map((emoji) => (
                              <motion.button
                                key={emoji}
                                type="button"
                                whileHover={{ scale: 1.2 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => handleReact(msg.id, emoji)}
                                aria-label={`React with ${emoji}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-sm transition hover:bg-[#384358]"
                              >
                                {emoji}
                              </motion.button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Reaction Counts Row */}
                    {reactions.length > 0 && (
                      <div
                        className={`mt-1 flex flex-wrap items-center gap-1 ${
                          isMine ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {reactions.map((rx) => {
                          const mine = user?.id ? rx.userIds?.includes(user.id) : false;
                          return (
                            <motion.button
                              key={rx.emoji}
                              type="button"
                              layout
                              whileTap={{ scale: 0.88 }}
                              transition={SPRING_SNAPPY}
                              onClick={() => handleReact(msg.id, rx.emoji)}
                              aria-pressed={mine}
                              aria-label={`${rx.emoji} ${rx.count} reaction${rx.count === 1 ? '' : 's'}`}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition tabular-nums ${
                                mine
                                  ? 'border-[#FFA586]/60 bg-[#541A2E]/70 text-[#FFA586]'
                                  : 'border-[#384358] bg-[#242F49] text-slate-300 hover:border-[#FFA586]/40 hover:text-white'
                              }`}
                            >
                              <span>{rx.emoji}</span>
                              <span className="font-mono text-[10px]">{rx.count}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    )}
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
          <div className="relative mt-3">
            <AnimatePresence>
              {composerPickerOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: BROADCAST_EASE }}
                  role="group"
                  aria-label="Insert emoji into message"
                  className="absolute right-0 bottom-12 left-0 z-30 rounded-xl border border-[#384358] bg-[#242F49] p-2.5 shadow-xl shadow-black/45 sm:right-auto sm:w-64"
                >
                  <p className="mb-1.5 px-1 font-mono text-[9px] font-bold tracking-[0.12em] text-slate-400 uppercase">
                    Quick Emojis
                  </p>
                  <div className="grid grid-cols-6 gap-1">
                    {COMPOSER_EMOJIS.map((emoji) => (
                      <motion.button
                        key={emoji}
                        type="button"
                        whileHover={{ scale: 1.15 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => handleInsertEmoji(emoji)}
                        aria-label={`Insert ${emoji}`}
                        className="flex h-8 w-full items-center justify-center rounded-lg text-base transition hover:bg-[#384358]"
                      >
                        {emoji}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setComposerPickerOpen((open) => !open)}
                aria-label="Toggle emoji picker"
                aria-expanded={composerPickerOpen}
                title="Add emoji"
                className={`flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-lg border transition ${
                  composerPickerOpen
                    ? 'border-[#FFA586]/60 bg-[#541A2E]/60 text-[#FFA586]'
                    : 'border-[#384358] bg-[#1B2438] text-slate-400 hover:border-[#FFA586]/40 hover:text-[#FFA586]'
                }`}
              >
                <SmilePlus className="h-4 w-4" aria-hidden="true" />
              </button>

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
                className="inline-flex h-9.5 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#B51A2B] px-3.5 text-xs font-semibold text-white uppercase transition hover:bg-[#991524] disabled:cursor-not-allowed disabled:bg-[#384358] disabled:text-slate-500"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Send</span>
              </motion.button>
            </form>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] px-3.5 py-2.5 text-xs text-slate-400">
            <span>Sign in to chat and react with emojis.</span>
            <Link to="/login" className="font-semibold text-[#FFA586] hover:underline">
              Log in
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}
