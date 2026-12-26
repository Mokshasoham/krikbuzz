import { motion } from 'framer-motion';
import { ArrowLeft, Lock, Mail, User, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BROADCAST_EASE } from '../components/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup({ name, email, password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0c0f14] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: BROADCAST_EASE }}
        className="surface-card w-full max-w-md overflow-hidden rounded-xl border border-slate-800"
      >
        <div aria-hidden="true" className="h-[3px] w-full bg-emerald-600" />

        <div className="p-6 sm:p-8">
          <Link
            to="/"
            className="mb-5 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase transition hover:text-white"
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            Back to matches
          </Link>

          <Link to="/" className="mb-6 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Zap className="h-5 w-5 fill-white" aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="font-display block text-xl font-bold tracking-tight text-white">
                Krikbuzz <span className="text-emerald-400">Live</span>
              </span>
              <span className="mt-0.5 block font-mono text-[9px] font-semibold tracking-[0.16em] text-slate-400 uppercase">
                Fan Account
              </span>
            </div>
          </Link>

          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Create your fan account
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Predict upcoming overs, join live fan chat, and climb the match leaderboard.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                Full Name
              </span>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-lg border border-slate-700 bg-[#0f131b] py-2.5 pr-3.5 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                Email
              </span>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@example.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#0f131b] py-2.5 pr-3.5 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                Password
              </span>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-lg border border-slate-700 bg-[#0f131b] py-2.5 pr-3.5 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </label>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.985 }}
              disabled={submitting}
              className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500"
            >
              {submitting ? 'Creating account...' : 'Sign up as Fan'}
            </motion.button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-emerald-400 hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
