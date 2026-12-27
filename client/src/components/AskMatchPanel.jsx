import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Send, ShieldCheck, ShieldOff, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { BROADCAST_EASE, TypingDots } from './MotionPrimitives.jsx';
import { Card, SectionTitle } from './UI.jsx';

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'How many runs have been scored?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'Who has taken the most wickets?',
  'What is the weather in Mumbai tomorrow?',
];

export function AskMatchPanel() {
  const { isAuthenticated } = useAuth();
  const { matchId } = useMatchSocket();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setHistory([]);
    setError('');
  }, [matchId]);

  const submitQuestion = async (rawQ) => {
    const q = rawQ.trim();
    if (!q || !isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: { question: q },
      });
      setHistory((prev) => [{ ...data, id: Date.now() }, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Unable to query match assistant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Sparkles}
        tone="peach"
        title="Ask the Match"
        subtitle="Instant answers strictly from live match statistics"
      />

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-[#384358] bg-[#1B2438] p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#FFA586]/40 bg-[#FFA586]/12 text-[#FFA586]">
            <Bot className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-white">Sign in to ask live match stats</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
            Every answer is calculated strictly from recorded match deliveries. Off-topic questions
            are declined automatically.
          </p>
          <Link
            to="/login"
            className="mt-4 inline-flex rounded-lg bg-[#B51A2B] px-5 py-2 text-xs font-semibold text-white uppercase transition hover:bg-[#991524]"
          >
            Log in to ask
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => submitQuestion(q)}
                className="rounded-full border border-[#384358] bg-[#1B2438] px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-[#FFA586]/40 hover:text-[#FFA586] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              maxLength={400}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask anything about the live match stats..."
              aria-label="Ask a question about the match"
              className="min-w-0 flex-1 rounded-lg border border-[#384358] bg-[#1B2438] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FFA586] focus:outline-none"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={loading || !question.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#B51A2B] px-4 py-2.5 text-xs font-semibold text-white uppercase transition hover:bg-[#991524] disabled:cursor-not-allowed disabled:bg-[#384358] disabled:text-slate-500"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? 'Checking' : 'Ask'}</span>
            </motion.button>
          </form>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#B51A2B]/65 bg-[#541A2E]/75 px-3 py-2 text-xs text-rose-100"
            >
              {error}
            </div>
          )}

          <AnimatePresence>
            {loading && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 rounded-xl border border-[#FFA586]/40 bg-[#FFA586]/12 px-4 py-3 text-xs text-[#FFA586]"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-[#FFA586]" aria-hidden="true" />
                <span>Checking live match statistics</span>
                <TypingDots className="ml-auto" />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {history.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: BROADCAST_EASE }}
                  className={`rounded-xl border p-4 ${
                    item.refused
                      ? 'border-[#FFA586]/35 bg-[#541A2E]/45'
                      : 'border-[#FFA586]/40 bg-[#FFA586]/[0.07]'
                  }`}
                >
                  <p className="font-mono text-[11px] font-medium text-slate-400">
                    Q: <span className="text-slate-200">{item.question}</span>
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-white">{item.answer}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                    {item.refused ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#FFA586]/35 bg-[#541A2E]/60 px-2.5 py-0.5 font-semibold text-[#FFA586]">
                        <ShieldOff className="h-3 w-3" aria-hidden="true" />
                        Outside Match Coverage
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#FFA586]/40 bg-[#FFA586]/12 px-2.5 py-0.5 font-semibold text-[#FFA586]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Verified Match Stat
                      </span>
                    )}
                    {item.groundedFacts?.currentScore && (
                      <span className="rounded-full border border-[#384358] bg-[#384358]/60 px-2.5 py-0.5 font-mono text-[#FFA586] tabular-nums">
                        {item.groundedFacts.currentScore.battingShortName}{' '}
                        {item.groundedFacts.currentScore.runs}/
                        {item.groundedFacts.currentScore.wickets} (
                        {item.groundedFacts.currentScore.overs})
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </Card>
  );
}
