import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Send, ShieldCheck, ShieldOff, Sparkles } from 'lucide-react';
import { useState } from 'react';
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
        tone="lime"
        title="Ask the Match AI"
        subtitle="Grounded strictly in verified MongoDB match statistics"
      />

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#090b0e] p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#c6ff00]/25 bg-[#c6ff00]/10 text-[#c6ff00]">
            <Bot className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-white">Sign in to query live match data</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
            Every answer is calculated from persisted MongoDB deliveries. Unsupported questions are
            explicitly refused.
          </p>
          <Link
            to="/login"
            className="mt-4 inline-flex rounded-lg bg-[#c6ff00] px-5 py-2 text-xs font-bold text-[#050506] uppercase transition hover:bg-[#d5ff38]"
          >
            Log in to ask
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Quick Suggestion Chips */}
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => submitQuestion(q)}
                className="rounded-full border border-white/10 bg-[#0d1014] px-3 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-[#c6ff00]/40 hover:bg-[#c6ff00]/[0.06] hover:text-[#e4ff82] disabled:opacity-50"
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
              className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#0b0d11] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#c6ff00]/65 focus:outline-none"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={loading || !question.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#c6ff00] px-4 py-2.5 text-xs font-bold text-[#050506] uppercase transition hover:bg-[#d5ff38] disabled:cursor-not-allowed disabled:bg-zinc-900 disabled:text-zinc-500"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? 'Querying' : 'Ask'}</span>
            </motion.button>
          </form>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#ff3b5c]/35 bg-[#ff3b5c]/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          {/* Animated AI Thinking Bubble */}
          <AnimatePresence>
            {loading && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 rounded-xl border border-[#c6ff00]/25 bg-[#c6ff00]/[0.05] px-4 py-3 text-xs text-[#dfff6e]"
              >
                <Sparkles className="h-4 w-4 shrink-0 animate-pulse text-[#c6ff00]" aria-hidden="true" />
                <span>Verifying MongoDB stats & formulating response</span>
                <TypingDots className="ml-auto" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Answer Feed */}
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {history.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: -10, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: BROADCAST_EASE }}
                  className={`rounded-xl border p-4 ${
                    item.refused
                      ? 'border-[#ffb800]/30 bg-[#ffb800]/[0.05]'
                      : 'border-[#c6ff00]/25 bg-[#c6ff00]/[0.04]'
                  }`}
                >
                  <p className="font-mono text-[11px] font-medium text-zinc-400">
                    Q: <span className="text-zinc-200">{item.question}</span>
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-white">{item.answer}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                    {item.refused ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#ffb800]/35 bg-[#ffb800]/12 px-2.5 py-0.5 font-semibold text-[#ffd15c]">
                        <ShieldOff className="h-3 w-3" aria-hidden="true" />
                        Refused — Outside Stored Data
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#c6ff00]/30 bg-[#c6ff00]/12 px-2.5 py-0.5 font-semibold text-[#d6ff4d]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Verified DB Grounding
                      </span>
                    )}
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-zinc-400">
                      {item.source}
                    </span>
                    {item.groundedFacts?.currentScore && (
                      <span className="rounded-full border border-[#00e5ff]/25 bg-[#00e5ff]/[0.08] px-2.5 py-0.5 font-mono text-[#75f2ff] tabular-nums">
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
