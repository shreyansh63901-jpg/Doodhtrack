import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button, Input, Label } from '@/components/ui/primitives';
import { isFirebaseConfigured } from '@/lib/firebase/config';
import { fetchInviteRecord, redeemFirestoreInvite } from '@/services/firebase/repository';
import type { InviteRecord } from '@/types/domain';

export const InvitePage: React.FC = () => {
  const { token = '' } = useParams();
  const { db, business, acceptInvite, notify } = useApp();
  const navigate = useNavigate();

  const [invite, setInvite] = useState<InviteRecord | null | undefined>(
    isFirebaseConfigured ? undefined : db.invites.find((i) => i.token === token) ?? null
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      const found = db.invites.find((i) => i.token === token) ?? null;
      setInvite(found);
      if (found?.email) setEmail(found.email);
      return;
    }
    let active = true;
    void fetchInviteRecord(token)
      .then((rec) => {
        if (!active) return;
        setInvite(rec);
        if (rec?.email) setEmail(rec.email);
      })
      .catch(() => {
        if (active) setInvite(null);
      });
    return () => {
      active = false;
    };
  }, [db.invites, token]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!invite) return;
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address for your login.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    if (isFirebaseConfigured) {
      setSubmitting(true);
      try {
        await redeemFirestoreInvite({
          token,
          invite,
          email: email.trim(),
          password,
        });
        notify('success', 'Account activated', `Welcome, ${invite.customerName}!`);
        navigate('/portal/home');
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not activate your account. Ask your milk supplier for a fresh invite link.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const res = acceptInvite(token, password);
    if (!res.ok) {
      setError(res.error ?? 'Could not activate account.');
      return;
    }
    navigate('/portal/home');
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="text-center mb-6">
          <BrandLogo className="justify-center" />
        </div>
        <div className="bg-surface border border-surface-border rounded-card p-6">
          {invite === undefined ? (
            <div className="py-10 text-center text-[13px] text-ink-secondary flex flex-col items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-forest" />
              Checking your invitation link...
            </div>
          ) : !invite || (invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now() && !invite.usedAt) ? (
            <div className="text-center py-4">
              <KeyRound className="h-8 w-8 text-ink-muted mx-auto mb-2" />
              <h1 className="text-[17px] font-bold text-ink">
                {invite && invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now()
                  ? 'Invitation expired'
                  : 'Invalid invitation'}
              </h1>
              <p className="text-[14px] text-ink-secondary mt-1">
                This invite link was not found or has expired. Ask your milk supplier for a fresh invite link.
              </p>
              <Link to="/login" className="inline-block mt-5">
                <Button variant="outline" size="sm">Go to sign in</Button>
              </Link>
            </div>
          ) : invite.usedAt ? (
            <div className="text-center py-4">
              <CheckCircle2 className="h-8 w-8 text-status-success mx-auto mb-2" />
              <h1 className="text-[17px] font-semibold text-ink">Already activated</h1>
              <p className="text-[13px] text-ink-secondary mt-1">
                This invitation for {invite.customerName} has already been used.
              </p>
              <Link to="/login" className="inline-block mt-5">
                <Button size="sm">Sign in</Button>
              </Link>
            </div>
          ) : (
            <>
              <p className="text-[11.5px] font-medium uppercase tracking-wide text-forest">
                Customer Portal Invite
              </p>
              <h1 className="text-[19px] font-semibold text-ink mt-1">Welcome, {invite.customerName}</h1>
              <p className="text-[13px] text-ink-secondary mt-1">
                Set up your login with {business.name}. You’ll be able to track daily milk deliveries, request changes, and download monthly bills.
              </p>

              <div className="mt-4 p-3 rounded-control bg-surface-subtle text-[12.5px] space-y-0.5">
                <p className="text-ink-secondary">Mobile: <span className="text-ink font-medium">{invite.phone}</span></p>
              </div>

              <form onSubmit={handleActivate} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="inv-email">Email address (for sign in)</Label>
                  <Input
                    id="inv-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="inv-pw">Create password</Label>
                  <Input
                    id="inv-pw"
                    type="password"
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="inv-pw2">Confirm password</Label>
                  <Input
                    id="inv-pw2"
                    type="password"
                    placeholder="Repeat password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                  />
                </div>
                {error && <p className="text-[12.5px] text-status-error">{error}</p>}
                <Button type="submit" className="w-full" size="lg" loading={submitting}>
                  Activate customer portal
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
