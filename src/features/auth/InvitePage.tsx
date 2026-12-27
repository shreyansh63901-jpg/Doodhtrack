import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button, Input, Label } from '@/components/ui/primitives';

export const InvitePage: React.FC = () => {
  const { token = '' } = useParams();
  const { db, business, acceptInvite } = useApp();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const invite = db.invites.find((i) => i.token === token);

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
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
          {!invite ? (
            <div className="text-center py-4">
              <KeyRound className="h-8 w-8 text-ink-muted mx-auto mb-2" />
              <h1 className="text-[17px] font-semibold text-ink">Invalid invitation</h1>
              <p className="text-[13px] text-ink-secondary mt-1">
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
                Set a password to activate your account with {business.name}. You’ll be able to track deliveries, request changes, and download monthly bills.
              </p>

              <div className="mt-4 p-3 rounded-control bg-surface-subtle text-[12.5px] space-y-0.5">
                <p className="text-ink-secondary">Mobile: <span className="text-ink font-medium">{invite.phone}</span></p>
                <p className="text-ink-secondary">Email: <span className="text-ink font-medium">{invite.email}</span></p>
              </div>

              <form onSubmit={handleActivate} className="mt-5 space-y-4">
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
                <Button type="submit" className="w-full" size="lg">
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
