import { Bot, Send, ShieldCheck, ShieldOff, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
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
        title="Ask the Match AI"
        subtitle="Grounded strictly in verified MongoDB statistics calculated by the backend"
      />

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center">
          <Bot className="mx-auto h-9 w-9 text-emerald-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-white">Sign in to ask live match stats</p>
          <p className="mt-1 text-xs text-slate-400">
            Questions are answered only from stored MongoDB deliveries — unsupported queries are refused.
          </p>
          <Link
            to="/login"
            className="mt-4 inline-flex rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Log in to ask
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => submitQuestion(q)}
                className="rounded-full border border-slate-700/80 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-200"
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
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? 'Thinking...' : 'Ask'}</span>
            </button>
          </form>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="space-y-3">
            {history.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-4 ${
                  item.refused
                    ? 'border-amber-500/30 bg-amber-500/[0.06]'
                    : 'border-emerald-500/25 bg-emerald-500/[0.05]'
                }`}
              >
                <p className="text-xs font-medium text-slate-400">Q: {item.question}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-white">{item.answer}</p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px]">
                  {item.refused ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-300">
                      <ShieldOff className="h-3 w-3" aria-hidden="true" />
                      Refused (Outside Stored Match Data)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-300">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      Verified DB Grounding
                    </span>
                  )}
                  <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-400">
                    Source: {item.source}
                  </span>
                  {item.groundedFacts?.currentScore && (
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-slate-300 tabular-nums">
                      {item.groundedFacts.currentScore.battingShortName}{' '}
                      {item.groundedFacts.currentScore.runs}/
                      {item.groundedFacts.currentScore.wickets} (
                      {item.groundedFacts.currentScore.overs})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
