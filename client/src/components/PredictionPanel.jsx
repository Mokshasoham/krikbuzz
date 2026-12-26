import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Lock, Target } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { getBucketDescription } from '../lib/format.js';
import { BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { Card, SectionTitle } from './UI.jsx';

const BUCKETS = ['0-5', '6-10', '11+'];

export function PredictionPanel({ compact = false }) {
  const { isAuthenticated, isFan } = useAuth();
  const { match, matchId, lastPredictionUpdateAt } = useMatchSocket();

  const currentCycle = match?.cycle || 1;
  const currentInnings = match?.innings || 1;
  const oversLimit = match?.oversPerInnings || 20;
  const maxStartedOver = match?.scoreboard?.maxStartedOver || 0;

  const nextTarget =
    match?.scoreboard?.nextPredictionTarget !== undefined
      ? match.scoreboard.nextPredictionTarget
      : match?.status === 'completed'
      ? null
      : maxStartedOver < oversLimit
      ? { innings: currentInnings, over: maxStartedOver + 1 }
      : currentInnings === 1
      ? { innings: 2, over: 1 }
      : null;

  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [myPredictions, setMyPredictions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadMyPredictions = useCallback(async () => {
    if (!isAuthenticated) {
      setMyPredictions([]);
      return;
    }
    try {
      const data = await apiRequest(`/api/matches/${matchId}/predictions/me`);
      setMyPredictions(data.predictions || []);
    } catch {
      // Ignore quietly
    }
  }, [isAuthenticated, matchId]);

  useEffect(() => {
    setFeedback(null);
    setSelectedBucket('6-10');
    loadMyPredictions();
  }, [currentCycle, currentInnings, loadMyPredictions]);

  useEffect(() => {
    if (lastPredictionUpdateAt) {
      loadMyPredictions();
    }
  }, [lastPredictionUpdateAt, loadMyPredictions]);

  const noOpenOver = !nextTarget || match?.status === 'completed';

  const alreadyPredicted = nextTarget
    ? myPredictions.some(
        (p) =>
          p.cycle === currentCycle &&
          p.innings === nextTarget.innings &&
          p.over === nextTarget.over
      )
    : false;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nextTarget) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiRequest(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        body: {
          innings: nextTarget.innings,
          over: nextTarget.over,
          bucket: selectedBucket,
        },
      });
      setFeedback({
        type: 'success',
        text: `Locked "${selectedBucket}" for Inn ${nextTarget.innings}, Over ${nextTarget.over}!`,
      });
      await loadMyPredictions();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not submit prediction',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Target}
        title="Next-Over Prediction"
        subtitle="Exact +10 • Close +3 • Miss 0"
      />

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-[#0f131b] p-4 text-center">
          <p className="text-xs leading-relaxed text-slate-400">
            Sign in with a fan account to lock run-bucket predictions before each over begins.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Link
              to="/login"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              Log in to predict
            </Link>
            <Link
              to="/signup"
              className="rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              Sign up
            </Link>
          </div>
        </div>
      ) : !isFan ? (
        <div className="mt-4 rounded-xl border border-sky-500/25 bg-sky-500/10 p-3.5 text-xs text-sky-300">
          Predictions are restricted to fan accounts. Signed in as <strong>admin</strong>.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0f131b] px-3.5 py-2.5">
            <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
              Target Over
            </span>
            {nextTarget ? (
              <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                INN {nextTarget.innings} • OVER {nextTarget.over}
              </span>
            ) : (
              <span className="font-mono text-xs font-bold text-amber-400 uppercase">Closed</span>
            )}
          </div>

          <fieldset disabled={noOpenOver || alreadyPredicted}>
            <legend className="mb-2 text-[11px] font-medium text-slate-400">
              {nextTarget
                ? `Projected runs in Innings ${nextTarget.innings}, Over ${nextTarget.over}`
                : 'No further overs open in this match'}
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((bucket) => {
                const active = selectedBucket === bucket;
                return (
                  <button
                    key={bucket}
                    type="button"
                    onClick={() => setSelectedBucket(bucket)}
                    className={`relative overflow-hidden rounded-lg border px-2 py-2.5 text-center transition disabled:opacity-45 ${
                      active
                        ? 'border-emerald-500 text-white'
                        : 'border-slate-800 bg-[#0f131b] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`bucket-active-${compact ? 'c' : 'f'}`}
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 bg-emerald-500/15"
                      />
                    )}
                    <span
                      className={`relative z-10 block font-score text-xl font-bold leading-none tabular-nums ${
                        active ? 'text-emerald-400' : 'text-white'
                      }`}
                    >
                      {bucket}
                    </span>
                    <span className="relative z-10 mt-1 block text-[10px] text-slate-400">
                      {getBucketDescription(bucket)}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <AnimatePresence>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: BROADCAST_EASE }}
                role="status"
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/35 bg-red-500/10 text-red-200'
                }`}
              >
                {feedback.text}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.985 }}
            disabled={submitting || noOpenOver || alreadyPredicted}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold tracking-wide text-white uppercase transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:border disabled:border-slate-800 disabled:bg-slate-800/60 disabled:text-slate-500"
          >
            {alreadyPredicted ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Already Locked
              </>
            ) : noOpenOver ? (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                No Open Over
              </>
            ) : submitting ? (
              'Locking Pick...'
            ) : (
              `Lock I${nextTarget.innings} O${nextTarget.over} • ${selectedBucket}`
            )}
          </motion.button>
        </form>
      )}

      {isAuthenticated && myPredictions.length > 0 && (
        <div className="mt-4 border-t border-slate-800 pt-3.5">
          <p className="mb-2 font-mono text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
            Your Recent Picks
          </p>
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {myPredictions.slice(0, compact ? 4 : 15).map((p) => {
              const isVoid = p.status === 'void';
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0f131b] px-2.5 py-2 text-xs"
                >
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    I{p.innings} • O{p.over}
                  </span>
                  <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {p.bucket}
                  </span>
                  {isVoid ? (
                    <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-400 uppercase">
                      Void
                    </span>
                  ) : p.scored ? (
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums ${
                        p.points === 10
                          ? 'text-emerald-400'
                          : p.points === 3
                          ? 'text-amber-400'
                          : 'text-slate-500'
                      }`}
                    >
                      +{p.points} ({p.actualRuns}r)
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] font-semibold text-sky-400 uppercase">
                      Pending
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
