import { motion } from 'framer-motion';
import { CheckCircle2, Lock, Target } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';
import { BROADCAST_EASE } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';
import { Card, SectionTitle } from './UI.jsx';

export function FixturePredictionPanel({ fixture }) {
  const { isAuthenticated, isFan } = useAuth();
  const [summary, setSummary] = useState(null);
  const [selected, setSelected] = useState('teamA');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fixtureId = fixture?.id;

  const loadSummary = useCallback(async () => {
    if (!fixtureId) return;
    try {
      const data = await apiRequest(`/api/fixtures/${encodeURIComponent(fixtureId)}/predictions`);
      setSummary(data);
    } catch {
      // Non-fatal
    }
  }, [fixtureId]);

  useEffect(() => {
    setFeedback(null);
    setSelected('teamA');
    setSummary(null);
    loadSummary();
  }, [loadSummary]);

  if (!fixture) return null;

  const allowDraw = Boolean(summary?.allowDraw ?? String(fixture.format).toUpperCase() === 'TEST');
  const closed = Boolean(summary?.closed ?? fixture.status === 'completed');
  const myPick = summary?.myPick || null;
  const totals = summary?.totals || { teamA: 0, teamB: 0, draw: 0, total: 0 };
  const percentages = summary?.percentages || { teamA: 0, teamB: 0, draw: 0 };

  const options = [
    {
      key: 'teamA',
      label: fixture.teamA?.name || 'Team A',
      short: fixture.teamA?.shortName || 'A',
      hasLogo: true,
    },
    {
      key: 'teamB',
      label: fixture.teamB?.name || 'Team B',
      short: fixture.teamB?.shortName || 'B',
      hasLogo: true,
    },
    ...(allowDraw ? [{ key: 'draw', label: 'Match Drawn', short: 'DRAW', hasLogo: false }] : []),
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fixtureId || closed || myPick) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const data = await apiRequest(`/api/fixtures/${encodeURIComponent(fixtureId)}/predictions`, {
        method: 'POST',
        body: { pick: selected },
      });
      setSummary(data);
      const pickedLabel = options.find((o) => o.key === selected)?.label || selected;
      setFeedback({ type: 'success', text: `Locked your winner pick: ${pickedLabel}` });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not submit prediction' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Target}
        title="Match Winner Poll"
        subtitle={`${fixture.teamA?.shortName} vs ${fixture.teamB?.shortName} • ${totals.total} vote${
          totals.total === 1 ? '' : 's'
        }`}
      />

      {/* Community Poll Bars */}
      <div className="mt-4 space-y-2.5">
        {options.map((opt) => {
          const pct = percentages[opt.key] ?? 0;
          const count = totals[opt.key] ?? 0;
          const isMine = myPick === opt.key;

          return (
            <div
              key={opt.key}
              className={`rounded-lg border p-2.5 ${
                isMine ? 'border-[#FFA586]/60 bg-[#541A2E]/45' : 'border-[#384358] bg-[#1B2438]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  {opt.hasLogo && <TeamLogo code={opt.short} name={opt.label} size="xs" />}
                  <span className="truncate font-semibold text-white">{opt.label}</span>
                  {isMine && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFA586]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFA586] uppercase">
                      <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                      Your Pick
                    </span>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[11px] font-bold text-[#FFA586] tabular-nums">
                  {pct}% <span className="text-[10px] font-normal text-slate-400">({count})</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#384358]">
                <motion.div
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.4, ease: BROADCAST_EASE }}
                  className={`h-full rounded-full ${isMine ? 'bg-[#FFA586]' : 'bg-[#B51A2B]'}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Voting Form / State */}
      <div className="mt-4">
        {closed ? (
          <div className="flex items-center gap-2 rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2.5 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#FFA586]" aria-hidden="true" />
            <span>Match completed — winner poll is closed.</span>
          </div>
        ) : myPick ? (
          <div className="flex items-center gap-2 rounded-lg border border-[#FFA586]/35 bg-[#541A2E]/45 px-3 py-2.5 text-xs text-[#FFA586]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Your prediction is locked for this match.</span>
          </div>
        ) : !isAuthenticated ? (
          <div className="rounded-lg border border-[#384358] bg-[#1B2438] p-3.5 text-center">
            <p className="text-xs text-slate-400">
              Sign in with a fan account to lock your pick for this match.
            </p>
            <div className="mt-2.5 flex justify-center gap-2">
              <Link
                to="/login"
                className="rounded-lg bg-[#B51A2B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#991524]"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg border border-[#384358] bg-[#384358]/55 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#384358]"
              >
                Sign up
              </Link>
            </div>
          </div>
        ) : !isFan ? (
          <div className="rounded-lg border border-[#384358] bg-[#384358]/50 px-3 py-2.5 text-xs text-[#FFA586]">
            Predictions are restricted to fan accounts. Signed in as <strong>admin</strong>.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div className={`grid gap-2 ${allowDraw ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {options.map((opt) => {
                const active = selected === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSelected(opt.key)}
                    aria-pressed={active}
                    className={`rounded-lg border px-2.5 py-2 font-mono text-[11px] font-bold uppercase transition ${
                      active
                        ? 'border-[#FFA586] bg-[#FFA586]/15 text-[#FFA586]'
                        : 'border-[#384358] bg-[#1B2438] text-slate-300 hover:border-[#FFA586]/40 hover:text-white'
                    }`}
                  >
                    {opt.short}
                  </button>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#B51A2B] py-2 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#991524] disabled:bg-[#384358] disabled:text-slate-500"
            >
              {submitting ? 'Locking...' : 'Lock Winner Pick'}
            </button>
          </form>
        )}

        {feedback && (
          <p
            role="status"
            className={`mt-2.5 rounded-lg border px-3 py-2 text-xs ${
              feedback.type === 'success'
                ? 'border-[#FFA586]/40 bg-[#541A2E]/45 text-[#FFA586]'
                : 'border-[#B51A2B]/65 bg-[#541A2E]/75 text-rose-100'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </Card>
  );
}
