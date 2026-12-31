import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { LanguageToggle, useI18n } from '@/app/providers/I18nProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button, Input, Label } from '@/components/ui/primitives';

export const LoginPage: React.FC = () => {
  const { login, loginAsDemoRole, mode, business } = useApp();
  const { tr } = useI18n();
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
        setError(res.error ?? 'Invalid email or password.');
        return;
      }
      navigate(res.user.role === 'customer' ? '/portal/home' : '/admin/dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      <a href="#login-form-main" className="skip-link">
        Skip to sign in form
      </a>

      <header className="px-4 sm:px-6 h-16 flex items-center justify-between max-w-5xl w-full mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-[14px] font-semibold text-ink-secondary hover:text-ink min-h-[44px]">
          <ArrowLeft className="h-4 w-4" />
          <span>DoodhTrack</span>
        </Link>
        <LanguageToggle />
      </header>

      <main id="login-form-main" className="flex-1 flex flex-col justify-center items-center px-4 py-8">
        <div className="w-full max-w-[430px]">
          <div className="text-center mb-6">
            <BrandLogo className="justify-center" />
            <p className="text-[14.5px] text-ink-secondary mt-2 font-medium">
              {tr('registerSubtitle')}
            </p>
          </div>

          <div className="bg-surface border-2 border-surface-border rounded-card overflow-hidden">
            <div className="h-1.5 bg-forest" aria-hidden="true" />
            <div className="p-6">
              <h1 className="text-[22px] font-bold text-ink">
                {tr('signIn')} — {business.name}
              </h1>
              <p className="text-[14px] text-ink-secondary mt-1">
                Owner dashboard or customer milk card portal.
              </p>

              {/* Fixed logical Tab order: Email -> Password -> Show password -> Sign in -> Forgot password */}
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="login-email">{tr('emailLabel')}</Label>
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="login-password">{tr('passwordLabel')}</Label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      name="password"
                      type={showPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-14"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? tr('hidePassword') : tr('showPassword')}
                      aria-pressed={showPw}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 h-[44px] w-[44px] rounded-control flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-subtle"
                    >
                      {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="text-[13.5px] font-medium text-status-error bg-status-error-bg border border-status-error/30 rounded-control px-3.5 py-2.5"
                  >
                    {error}
                  </div>
                )}

                <Button type="submit" className="w-full" size="lg" loading={submitting}>
                  {tr('signIn')}
                </Button>

                <div className="text-center pt-1">
                  <Link
                    to="/forgot-password"
                    className="inline-flex items-center justify-center min-h-[44px] px-3 text-[14px] font-semibold text-forest hover:underline"
                  >
                    {tr('forgotPassword')}
                  </Link>
                </div>
              </form>

              {mode === 'demo' && (
                <div className="mt-5 pt-5 border-t border-surface-border">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[12px] font-bold uppercase tracking-wide text-butter-ink bg-butter-soft px-2 py-0.5 rounded">
                      Demo / Seed Mode
                    </span>
                    <span className="text-[12px] text-ink-secondary">No Firebase keys</span>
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
                      <ShieldCheck className="h-4 w-4" /> Owner Admin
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
                      <UserCheck className="h-4 w-4" /> Customer
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="py-5 px-4 text-center text-[13px] text-ink-secondary">
        All timestamps displayed in IST (Asia/Kolkata) · Currency INR (₹)
      </footer>
    </div>
  );
};
