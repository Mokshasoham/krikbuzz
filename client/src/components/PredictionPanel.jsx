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

  // Derive the single next valid unstarted over from server snapshot or live WS state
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

  // Reset UI feedback and bucket selection whenever match cycle or innings transitions.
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
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#090b0e] p-4 text-center">
          <p className="text-xs leading-relaxed text-zinc-400">
            Sign in with a fan account to lock run-bucket predictions before each over begins.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Link
              to="/login"
              className="rounded-lg bg-[#c6ff00] px-4 py-2 text-xs font-bold text-[#050506] transition hover:bg-[#d5ff38]"
            >
              Log in to predict
            </Link>
            <Link
              to="/signup"
              className="rounded-lg border border-white/12 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.07]"
            >
              Sign up
            </Link>
          </div>
        </div>
      ) : !isFan ? (
        <div className="mt-4 rounded-xl border border-[#00e5ff]/25 bg-[#00e5ff]/[0.07] p-3.5 text-xs text-[#8ff5ff]">
          Predictions are restricted to fan accounts. Signed in as <strong>admin</strong>.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Ticket target header */}
          <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#090b0e] px-3.5 py-2.5">
            <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-zinc-500 uppercase">
              Target Over
            </span>
            {nextTarget ? (
              <span className="font-mono text-xs font-bold text-[#c6ff00] tabular-nums">
                C#{currentCycle} • INN {nextTarget.innings} • OV {nextTarget.over}
              </span>
            ) : (
              <span className="font-mono text-xs font-bold text-[#ffb800] uppercase">Closed</span>
            )}
          </div>

          <fieldset disabled={noOpenOver || alreadyPredicted}>
            <legend className="mb-2 text-[11px] font-medium text-zinc-400">
              {nextTarget
                ? `Projected runs in Innings ${nextTarget.innings}, Over ${nextTarget.over}`
                : 'No further overs open in this cycle'}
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
                        ? 'border-[#c6ff00]/65 text-white'
                        : 'border-white/[0.08] bg-[#0b0d11] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`bucket-active-${compact ? 'c' : 'f'}`}
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 bg-[#c6ff00]/[0.12] shadow-[inset_0_0_20px_rgba(198,255,0,0.08)]"
                      />
                    )}
                    <span
                      className={`relative z-10 block font-score text-xl font-bold leading-none tabular-nums ${
                        active ? 'text-[#c6ff00]' : 'text-white'
                      }`}
                    >
                      {bucket}
                    </span>
                    <span className="relative z-10 mt-1 block text-[10px] text-zinc-400">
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
                    ? 'border-[#c6ff00]/35 bg-[#c6ff00]/10 text-[#e0ff75]'
                    : 'border-[#ff3b5c]/35 bg-[#ff3b5c]/10 text-rose-200'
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
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#c6ff00] px-4 py-2.5 text-xs font-bold tracking-wide text-[#050506] uppercase transition hover:bg-[#d5ff38] disabled:cursor-not-allowed disabled:bg-zinc-900 disabled:text-zinc-500 disabled:border disabled:border-white/10"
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

      {/* User Prediction History */}
      {isAuthenticated && myPredictions.length > 0 && (
        <div className="mt-4 border-t border-white/[0.07] pt-3.5">
          <p className="mb-2 font-mono text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
            Your Recent Picks
          </p>
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {myPredictions.slice(0, compact ? 4 : 15).map((p) => {
              const isVoid = p.status === 'void';
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#090b0e] px-2.5 py-2 text-xs"
                >
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                    C{p.cycle} • I{p.innings} O{p.over}
                  </span>
                  <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {p.bucket}
                  </span>
                  {isVoid ? (
                    <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-zinc-500 uppercase">
                      Void
                    </span>
                  ) : p.scored ? (
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums ${
                        p.points === 10
                          ? 'text-[#c6ff00]'
                          : p.points === 3
                          ? 'text-[#ffb800]'
                          : 'text-zinc-500'
                      }`}
                    >
                      +{p.points} ({p.actualRuns}r)
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] font-semibold text-[#00e5ff] uppercase">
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
