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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050506] px-4 py-12">
      <div
        aria-hidden="true"
        className="broadcast-grid pointer-events-none absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
      />

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: BROADCAST_EASE }}
        className="glass-panel relative w-full max-w-md overflow-hidden rounded-xl border border-white/[0.1] p-6 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[#c6ff00] via-[#00e5ff]/60 to-transparent"
        />

        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase transition hover:text-[#c6ff00]"
        >
          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
          Back to broadcast
        </Link>

        <Link to="/" className="mb-6 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#c6ff00] text-[#050506] shadow-[0_0_24px_rgba(198,255,0,0.3)]">
            <Zap className="h-5 w-5 fill-[#050506]" aria-hidden="true" />
          </div>
          <div className="leading-none">
            <span className="font-display block text-xl font-bold tracking-tight text-white">
              KRIKBUZZ<span className="text-[#c6ff00]">.</span>
            </span>
            <span className="mt-0.5 block font-mono text-[9px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
              Fan Pass
            </span>
          </div>
        </Link>

        <h1 className="font-display text-2xl font-bold tracking-tight text-white">
          Create your fan account
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Predict upcoming overs, join live fan chat, and climb the match leaderboard.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#ff3b5c]/35 bg-[#ff3b5c]/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.12em] text-zinc-400 uppercase">
              Full Name
            </span>
            <div className="relative">
              <User
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500"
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
                className="w-full rounded-lg border border-white/12 bg-[#0a0c10] py-2.5 pr-3.5 pl-9 text-sm text-white placeholder:text-zinc-600 focus:border-[#c6ff00]/65 focus:outline-none"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.12em] text-zinc-400 uppercase">
              Email
            </span>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="w-full rounded-lg border border-white/12 bg-[#0a0c10] py-2.5 pr-3.5 pl-9 text-sm text-white placeholder:text-zinc-600 focus:border-[#c6ff00]/65 focus:outline-none"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.12em] text-zinc-400 uppercase">
              Password
            </span>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500"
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
                className="w-full rounded-lg border border-white/12 bg-[#0a0c10] py-2.5 pr-3.5 pl-9 text-sm text-white placeholder:text-zinc-600 focus:border-[#c6ff00]/65 focus:outline-none"
              />
            </div>
          </label>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.985 }}
            disabled={submitting}
            className="w-full rounded-lg bg-[#c6ff00] py-2.5 text-xs font-bold tracking-wider text-[#050506] uppercase transition hover:bg-[#d5ff38] disabled:bg-zinc-900 disabled:text-zinc-500"
          >
            {submitting ? 'Creating account...' : 'Sign up as Fan'}
          </motion.button>
        </form>

        <p className="mt-6 text-center text-xs text-zinc-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#c6ff00] hover:underline">
            Log in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
