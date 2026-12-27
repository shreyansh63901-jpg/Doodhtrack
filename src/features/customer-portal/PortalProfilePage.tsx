import React from 'react';
import { LogOut, MessageCircle } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, PageHeader, Switch } from '@/components/ui/primitives';
import { buildWhatsAppUrl, formatPhoneIN } from '@/lib/formatting';

const DEFAULT_PREFS = {
  pushEnabled: true,
  whatsappEnabled: true,
  deliveryReminders: true,
  deliveryConfirmations: true,
  billingAlerts: true,
  requestUpdates: true,
};

export const PortalProfilePage: React.FC = () => {
  const { db, business, currentUser, updateCustomer, logout } = useApp();
  const customer = db.customers.find((c) => c.id === currentUser?.customerId);
  const prefs = { ...DEFAULT_PREFS, ...(customer?.notificationPrefs ?? {}) };

  const updatePref = (key: keyof typeof DEFAULT_PREFS, val: boolean) => {
    if (!customer) return;
    updateCustomer(customer.id, {
      notificationPrefs: { ...prefs, [key]: val },
    });
  };

  const displayName = customer?.name ?? currentUser?.name ?? 'Customer';
  const displayPhone = customer?.phone ?? currentUser?.phone ?? '';
  const displayWa = customer?.whatsappNumber ?? displayPhone;
  const displayEmail = customer?.email ?? currentUser?.email ?? '';

  return (
    <div className="space-y-4">
      <PageHeader title="My Profile" subtitle="Contact details, delivery instructions, and alert preferences." />

      <Card className="p-5 space-y-2.5 text-[13.5px]">
        <p className="text-[16px] font-semibold text-ink">{displayName}</p>
        {displayEmail && (
          <p className="text-ink-secondary">Email: <span className="text-ink">{displayEmail}</span></p>
        )}
        <p className="text-ink-secondary">
          Mobile: <span className="text-ink">{displayPhone ? formatPhoneIN(displayPhone) : '—'}</span>
        </p>
        <p className="text-ink-secondary">
          WhatsApp: <span className="text-ink">{displayWa ? formatPhoneIN(displayWa) : '—'}</span>
        </p>
        {customer ? (
          <>
            <p className="text-ink-secondary">
              Address:{' '}
              <span className="text-ink">
                {[customer.address, customer.landmark, customer.locality].filter(Boolean).join(', ') || '—'}
              </span>
            </p>
            <p className="text-ink-secondary">
              Instructions: <span className="text-ink">{customer.deliveryInstructions || 'None'}</span>
            </p>
          </>
        ) : (
          <p className="text-[12.5px] text-ink-muted pt-1">
            Loading full delivery address details...
          </p>
        )}
      </Card>

      {customer && (
        <Card className="p-5 space-y-3.5">
          <h2 className="text-[15px] font-semibold text-ink">Notification preferences</h2>
          <div className="flex items-center justify-between text-[13.5px]">
            <span>Browser push alerts</span>
            <Switch checked={prefs.pushEnabled} onChange={(v) => updatePref('pushEnabled', v)} label="Browser push alerts" />
          </div>
          <div className="flex items-center justify-between text-[13.5px]">
            <span>WhatsApp updates</span>
            <Switch checked={prefs.whatsappEnabled} onChange={(v) => updatePref('whatsappEnabled', v)} label="WhatsApp updates" />
          </div>
          <div className="flex items-center justify-between text-[13.5px]">
            <span>Delivery reminders (15 min before)</span>
            <Switch checked={prefs.deliveryReminders} onChange={(v) => updatePref('deliveryReminders', v)} label="Delivery reminders" />
          </div>
          <div className="flex items-center justify-between text-[13.5px]">
            <span>Billing & payment alerts</span>
            <Switch checked={prefs.billingAlerts} onChange={(v) => updatePref('billingAlerts', v)} label="Billing alerts" />
          </div>
        </Card>
      )}

      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        {business.whatsappNumber ? (
          <a
            href={buildWhatsAppUrl(
              business.whatsappNumber,
              `Hi ${business.name}, I need help with my milk account${customer?.customerCode ? ` (${customer.customerCode})` : ''}.`
            )}
            target="_blank"
            rel="noreferrer"
          >
            <Button variant="secondary" size="sm">
              <MessageCircle className="h-4 w-4" /> Contact dairy on WhatsApp
            </Button>
          </a>
        ) : (
          <span />
        )}
        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </Card>
    </div>
  );
};
