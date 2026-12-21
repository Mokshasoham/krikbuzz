import { CheckCircle2, Lock, Target } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { getBucketDescription } from '../lib/format.js';
import { Card, SectionTitle } from './UI.jsx';

const BUCKETS = ['0-5', '6-10', '11+'];

export function PredictionPanel({ compact = false }) {
  const { isAuthenticated, isFan } = useAuth();
  const { match, matchId, lastOverScoredToast } = useMatchSocket();

  const currentInnings = match?.innings || 1;
  const maxStartedOver = match?.scoreboard?.maxStartedOver || 0;
  const defaultNextOver = match?.scoreboard?.nextPredictableOver || Math.min(20, maxStartedOver + 1);

  const [selectedInnings, setSelectedInnings] = useState(currentInnings);
  const [selectedOver, setSelectedOver] = useState(defaultNextOver);
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [myPredictions, setMyPredictions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text }

  useEffect(() => {
    setSelectedInnings((prev) => (prev < currentInnings ? currentInnings : prev));
  }, [currentInnings]);

  useEffect(() => {
    if (defaultNextOver && selectedInnings === currentInnings && selectedOver <= maxStartedOver) {
      setSelectedOver(defaultNextOver);
    }
  }, [currentInnings, defaultNextOver, maxStartedOver, selectedInnings, selectedOver]);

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
    loadMyPredictions();
  }, [loadMyPredictions, lastOverScoredToast]);

  const isOverLocked =
    match?.status === 'completed' ||
    selectedInnings < currentInnings ||
    (selectedInnings === currentInnings && selectedOver <= maxStartedOver);

  const alreadyPredicted = myPredictions.some(
    (p) =>
      p.cycle === (match?.cycle || 1) &&
      p.innings === selectedInnings &&
      p.over === selectedOver
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiRequest(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        body: {
          innings: Number(selectedInnings),
          over: Number(selectedOver),
          bucket: selectedBucket,
        },
      });
      setFeedback({
        type: 'success',
        text: `Locked in "${selectedBucket}" for Inn ${selectedInnings}, Over ${selectedOver}!`,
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
        subtitle="Exact: 10 pts • Adjacent: 3 pts • Miss: 0 pts"
      />

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-center">
          <p className="text-xs text-slate-300">
            Sign in with a fan account to lock predictions before each over begins.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Link
              to="/login"
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Log in to predict
            </Link>
            <Link
              to="/signup"
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              Sign up
            </Link>
          </div>
        </div>
      ) : !isFan ? (
        <div className="mt-4 rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-xs text-sky-200">
          Predictions are restricted to fan accounts. Your account has the <strong>admin</strong> role.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-400">Innings</span>
              <select
                value={selectedInnings}
                onChange={(e) => setSelectedInnings(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value={1} disabled={currentInnings > 1}>
                  Innings 1
                </option>
                <option value={2}>Innings 2</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-400">
                Over (Next: {defaultNextOver ?? '-'})
              </span>
              <input
                type="number"
                min={1}
                max={20}
                value={selectedOver}
                onChange={(e) => setSelectedOver(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none tabular-nums"
              />
            </label>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-[11px] font-medium text-slate-400">
              Total runs in Over {selectedOver}
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((bucket) => {
                const active = selectedBucket === bucket;
                return (
                  <button
                    key={bucket}
                    type="button"
                    onClick={() => setSelectedBucket(bucket)}
                    className={`rounded-xl border px-2 py-2.5 text-center transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/18 text-white shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                        : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="block font-mono text-sm font-bold">{bucket}</span>
                    <span className="block text-[10px] text-slate-400">
                      {getBucketDescription(bucket)}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {feedback && (
            <div
              role="status"
              className={`rounded-xl border px-3 py-2 text-xs ${
                feedback.type === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200'
                  : 'border-rose-500/35 bg-rose-500/12 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || isOverLocked || alreadyPredicted}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            {alreadyPredicted ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Already Predicted
              </>
            ) : isOverLocked ? (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                Over Locked
              </>
            ) : submitting ? (
              'Submitting...'
            ) : (
              `Lock Prediction (${selectedBucket})`
            )}
          </button>
        </form>
      )}

      {/* User Prediction History */}
      {isAuthenticated && myPredictions.length > 0 && (
        <div className="mt-4 border-t border-slate-800/80 pt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Your Recent Picks
          </p>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {myPredictions.slice(0, compact ? 4 : 15).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-2.5 py-2 text-xs"
              >
                <span className="font-mono text-slate-300 tabular-nums">
                  C{p.cycle} • I{p.innings} O{p.over}
                </span>
                <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-white">
                  {p.bucket}
                </span>
                {p.scored ? (
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      p.points === 10
                        ? 'text-emerald-400'
                        : p.points === 3
                        ? 'text-amber-300'
                        : 'text-slate-500'
                    }`}
                  >
                    +{p.points} ({p.actualRuns}r)
                  </span>
                ) : (
                  <span className="text-[11px] text-sky-400">Pending</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
