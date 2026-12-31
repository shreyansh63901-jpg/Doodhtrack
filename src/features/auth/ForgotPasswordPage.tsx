import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button, Input, Label } from '@/components/ui/primitives';
import { forgotPasswordSchema } from '@/lib/validation/schemas';
import { isFirebaseConfigured } from '@/lib/firebase/config';
import { firebaseSendPasswordReset } from '@/services/firebase/repository';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError('');
    if (isFirebaseConfigured) {
      try {
        await firebaseSendPasswordReset(email);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to send reset email.');
        return;
      }
    }
    setSent(true);
  };

  return (
    <main className="min-h-screen bg-surface-canvas flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="text-center mb-6">
          <BrandLogo className="justify-center" />
        </div>
        <div className="bg-surface border-2 border-surface-border rounded-card overflow-hidden">
          <div className="h-1.5 bg-forest" aria-hidden="true" />
          <div className="p-6">
          {sent ? (
            <div className="text-center py-2">
              <CheckCircle2 className="h-9 w-9 text-status-success mx-auto mb-3" />
              <h1 className="text-[17px] font-semibold text-ink">Reset link prepared</h1>
              <p className="text-[13px] text-ink-secondary mt-1.5">
                If an account exists for <span className="font-medium text-ink">{email}</span>, Firebase Auth sends a password reset link when email credentials are connected.
              </p>
              <Link to="/login" className="inline-block mt-5">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to login
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-[18px] font-semibold text-ink">Reset your password</h1>
              <p className="text-[13px] text-ink-secondary mt-1">
                Enter your registered email to receive a reset link.
              </p>
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="fp-email">Email address</Label>
                  <Input
                    id="fp-email"
                    type="email"
                    placeholder="you@example.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {error && <p className="text-[12px] text-status-error mt-1">{error}</p>}
                </div>
                <Button type="submit" className="w-full">Send reset link</Button>
              </form>
              <Link
                to="/login"
                className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] text-ink-secondary hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
              </Link>
            </>
          )}
          </div>
        </div>
      </div>
    </main>
  );
};
