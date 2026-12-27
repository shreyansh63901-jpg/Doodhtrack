import React from 'react';
import { LogOut, MessageCircle } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, PageHeader, Switch } from '@/components/ui/primitives';
import { buildWhatsAppUrl, formatPhoneIN } from '@/lib/formatting';

export const PortalProfilePage: React.FC = () => {
  const { db, business, currentUser, updateCustomer, logout } = useApp();
  const customer = db.customers.find((c) => c.id === currentUser?.customerId);

  if (!customer) return null;

  const updatePref = (key: keyof typeof customer.notificationPrefs, val: boolean) => {
    updateCustomer(customer.id, {
      notificationPrefs: { ...customer.notificationPrefs, [key]: val },
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader title="My Profile" subtitle="Contact details, delivery instructions, and alert preferences." />

      <Card className="p-5 space-y-2.5 text-[13.5px]">
        <p className="text-[16px] font-semibold text-ink">{customer.name}</p>
        <p className="text-ink-secondary">Mobile: <span className="text-ink">{formatPhoneIN(customer.phone)}</span></p>
        <p className="text-ink-secondary">WhatsApp: <span className="text-ink">{formatPhoneIN(customer.whatsappNumber)}</span></p>
        <p className="text-ink-secondary">Address: <span className="text-ink">{customer.address}, {customer.landmark}, {customer.locality}</span></p>
        <p className="text-ink-secondary">Instructions: <span className="text-ink">{customer.deliveryInstructions || 'None'}</span></p>
      </Card>

      <Card className="p-5 space-y-3.5">
        <h2 className="text-[15px] font-semibold text-ink">Notification preferences</h2>
        <div className="flex items-center justify-between text-[13.5px]">
          <span>Browser push alerts</span>
          <Switch checked={customer.notificationPrefs.pushEnabled} onChange={(v) => updatePref('pushEnabled', v)} label="Browser push alerts" />
        </div>
        <div className="flex items-center justify-between text-[13.5px]">
          <span>WhatsApp updates</span>
          <Switch checked={customer.notificationPrefs.whatsappEnabled} onChange={(v) => updatePref('whatsappEnabled', v)} label="WhatsApp updates" />
        </div>
        <div className="flex items-center justify-between text-[13.5px]">
          <span>Delivery reminders (15 min before)</span>
          <Switch checked={customer.notificationPrefs.deliveryReminders} onChange={(v) => updatePref('deliveryReminders', v)} label="Delivery reminders" />
        </div>
        <div className="flex items-center justify-between text-[13.5px]">
          <span>Billing & payment alerts</span>
          <Switch checked={customer.notificationPrefs.billingAlerts} onChange={(v) => updatePref('billingAlerts', v)} label="Billing alerts" />
        </div>
      </Card>

      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <a href={buildWhatsAppUrl(business.whatsappNumber, `Hi ${business.name}, I need help with my milk account (${customer.customerCode}).`)} target="_blank" rel="noreferrer">
          <Button variant="secondary" size="sm">
            <MessageCircle className="h-4 w-4" /> Contact dairy on WhatsApp
          </Button>
        </a>
        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </Card>
    </div>
  );
};
