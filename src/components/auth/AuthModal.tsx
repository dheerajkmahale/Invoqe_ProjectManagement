import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext.tsx';
import { PlanifyLogo } from '../common/PlanifyLogo.tsx';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export const AuthModal: React.FC = () => {
  const { login, signup, error, clearError, demoAccountsEnabled } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isLogin = mode === 'login';
  const activeError = localError || error;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);

    if (!isLogin) {
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long.');
        return;
      }
      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setLocalError('Password must include at least one letter and one number.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await signup(name.trim(), email.trim(), password);
      }
    } catch {
      // handled in context
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next);
    clearError();
    setLocalError(null);
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Left Brand Showcase Column */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[48%] bg-[#132220] text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden">
        {/* Subtle architectural grid background */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-teal-500/20 blur-3xl"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500 flex items-center justify-center shadow-lg shadow-teal-950/40">
              <svg viewBox="0 0 64 64" fill="none" className="w-[70%] h-[70%]" aria-hidden="true">
                <path
                  d="M12 16h34M12 31h22M12 46h12"
                  stroke="#0f1f1d"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M34 45l8 8 13-16"
                  stroke="#ffffff"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <div className="font-display font-bold text-lg tracking-tight">Planify</div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-teal-300/80 font-medium">
                Workspace Platform
              </div>
            </div>
          </div>

          <h1 className="mt-14 font-display text-3xl xl:text-4xl font-bold tracking-tight leading-[1.15] text-white max-w-md">
            Clarity for every sprint, board, and release.
          </h1>
          <p className="mt-4 text-sm text-zinc-300/90 leading-relaxed max-w-md">
            Coordinate engineering tasks with real-time Socket.IO sync, strict project-level
            access control, structured checklists, and live team analytics — backed by PostgreSQL
            and Prisma.
          </p>

          {/* Compact tactile board preview card */}
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xs p-4 max-w-md space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="font-mono">planify-core / active-sprint</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Live sync
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { label: 'To Do', count: 3, dot: 'bg-zinc-400' },
                { label: 'In Progress', count: 2, dot: 'bg-amber-400' },
                { label: 'Done', count: 5, dot: 'bg-emerald-400' },
              ].map((col) => (
                <div
                  key={col.label}
                  className="rounded-lg bg-white/[0.05] border border-white/10 p-2.5"
                >
                  <div className="flex items-center gap-1.5 text-[10px] text-zinc-300">
                    <span className={`w-1.5 h-1.5 rounded-full ${col.dot}`} />
                    {col.label}
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-white font-tabular">
                    {col.count}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 pt-8 border-t border-white/10 text-xs">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">Project RBAC</div>
              <div className="text-[11px] text-zinc-400">Server-verified roles</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Zap className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">Real-time Rooms</div>
              <div className="text-[11px] text-zinc-400">JWT-secured sockets</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">PostgreSQL</div>
              <div className="text-[11px] text-zinc-400">Prisma ORM schema</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Authentication Form Column */}
      <main className="flex-1 flex items-center justify-center p-5 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="w-full max-w-[420px]"
        >
          <div className="lg:hidden mb-8">
            <PlanifyLogo size="md" subtitle="Workspace Platform" />
          </div>

          <div className="surface-card p-6 sm:p-8 shadow-sm shadow-zinc-900/5">
            <div className="mb-6">
              <h2 className="font-display text-xl font-bold tracking-tight text-ink">
                {isLogin ? 'Sign in to Planify' : 'Create your account'}
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                {isLogin
                  ? 'Enter your credentials to access your team workspaces.'
                  : 'New accounts start as standard members. Create a workspace to become its admin.'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 p-1 bg-track rounded-xl mb-5 border border-line"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isLogin}
                onClick={() => switchMode('login')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  isLogin ? 'bg-white text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLogin}
                onClick={() => switchMode('signup')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  !isLogin ? 'bg-white text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Create Account
              </button>
            </div>

            {activeError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{activeError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-ink mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dheerajkumar Mahale"
                    className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted/70 focus:border-brand transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  Work email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted/70 focus:border-brand transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isLogin ? 1 : 8}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isLogin ? 'Enter your password' : 'Min 8 characters with a number'}
                    className="w-full pl-3 pr-10 py-2 text-sm bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted/70 focus:border-brand transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-1 rounded cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {!isLogin && (
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                    <span
                      className={`inline-flex items-center gap-1 ${
                        password.length >= 8 ? 'text-emerald-700 font-medium' : ''
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" /> 8+ characters
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        /[A-Za-z]/.test(password) && /[0-9]/.test(password)
                          ? 'text-emerald-700 font-medium'
                          : ''
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" /> Letter & number
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-brand hover:bg-brand-hover text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-xs"
              >
                <span>
                  {submitting
                    ? isLogin
                      ? 'Signing in...'
                      : 'Creating account...'
                    : isLogin
                    ? 'Sign in to workspace'
                    : 'Create account'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {demoAccountsEnabled && isLogin && (
              <div className="mt-6 pt-5 border-t border-line">
                <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider mb-2">
                  Seeded Demo Accounts (Dev)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['sarah@planify.io', 'alex@planify.io', 'elena@planify.io'].map((addr) => (
                    <button
                      key={addr}
                      type="button"
                      onClick={() => setEmail(addr)}
                      className="px-2.5 py-1 text-[11px] font-mono bg-track hover:bg-line text-ink rounded-md border border-line transition-colors cursor-pointer"
                    >
                      {addr}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-ink-muted mt-2">
                  Click an email to prefill, then enter your configured <code className="font-mono">SEED_DEMO_PASSWORD</code>.
                </p>
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-ink-muted mt-5">
            Planify · Invoqe Full-Stack Internship Submission
          </p>
        </motion.div>
      </main>
    </div>
  );
};
