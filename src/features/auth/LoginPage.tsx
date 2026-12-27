import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button, Input, Label } from '@/components/ui/primitives';

export const LoginPage: React.FC = () => {
  const { login, loginAsDemoRole, mode, business } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.ok || !res.user) {
        setError(res.error ?? 'Invalid credentials.');
        return;
      }
      navigate(res.user.role === 'customer' ? '/portal/home' : '/admin/dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-[410px]">
        <div className="text-center mb-7">
          <BrandLogo className="justify-center" />
          <p className="text-[13.5px] text-ink-secondary mt-2.5">
            Fresh milk. Clear records. Simple management.
          </p>
        </div>

        <div className="bg-surface border border-surface-border rounded-card p-6">
          <h1 className="text-[18px] font-semibold text-ink">Sign in to {business.name}</h1>
          <p className="text-[13px] text-ink-secondary mt-1">
            Access your dairy operations dashboard or customer portal.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <Label htmlFor="login-email">Email address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="login-password" className="mb-0">Password</Label>
                <Link to="/forgot-password" className="text-[12px] font-medium text-forest hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-1"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-[12.5px] text-status-error bg-status-error-bg border border-status-error/15 rounded-control px-3 py-2">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" loading={submitting}>
              Sign in
            </Button>
          </form>

          {mode === 'demo' && (
            <div className="mt-6 pt-5 border-t border-surface-border">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11.5px] font-semibold uppercase tracking-wide text-status-warning">
                  Demo / Seed Mode
                </span>
                <span className="text-[11px] text-ink-muted">No Firebase env keys detected</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    loginAsDemoRole('admin');
                    navigate('/admin/dashboard');
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Owner Admin
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    loginAsDemoRole('customer');
                    navigate('/portal/home');
                  }}
                >
                  <UserCheck className="h-3.5 w-3.5" /> Rahul (Customer)
                </Button>
              </div>
              <p className="text-[11px] text-ink-muted mt-2.5 text-center">
                Or test customer onboarding via{' '}
                <Link to="/invite/inv-rahul-demo-2026" className="text-forest hover:underline font-medium">
                  sample invite link
                </Link>
              </p>
            </div>
          )}
        </div>

        <p className="text-center text-[11.5px] text-ink-muted mt-5">
          All timestamps displayed in IST (Asia/Kolkata) · Currency INR (₹)
        </p>
      </div>
    </div>
  );
};
