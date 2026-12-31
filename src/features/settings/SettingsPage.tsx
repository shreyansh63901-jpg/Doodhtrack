import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, Input, Label, PageHeader, Select, Textarea } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { ReminderIntervalMinutes } from '@/types/domain';

export const SettingsPage: React.FC = () => {
  const { db, business, settings, todayIST, firebaseConfigured, fcmConfigured, whatsappConfigured, updateSettings, notify, logout } = useApp();

  const handleExportBackup = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      businessId: business.id,
      businessName: business.name,
      schemaVersion: '1.0',
      data: {
        businesses: db.businesses,
        businessSettings: db.businessSettings,
        customers: db.customers,
        products: db.products,
        productPriceHistory: db.productPriceHistory,
        subscriptions: db.subscriptions,
        subscriptionChanges: db.subscriptionChanges,
        customerPauses: db.customerPauses,
        changeRequests: db.changeRequests,
        deliveryRecords: db.deliveryRecords,
        deliveryEvents: db.deliveryEvents,
        invoices: db.invoices,
        payments: db.payments,
        paymentAllocations: db.paymentAllocations,
        expenses: db.expenses,
        auditLogs: db.auditLogs,
      },
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `doodhtrack-backup-${todayIST}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'Backup exported', `Saved doodhtrack-backup-${todayIST}.json`);
  };

  const [bizName, setBizName] = useState(business.name);
  const [phone, setPhone] = useState(business.phone);
  const [waNumber, setWaNumber] = useState(business.whatsappNumber);
  const [address, setAddress] = useState(business.address);
  const [reminder, setReminder] = useState<ReminderIntervalMinutes>(settings.defaultReminderMinutes);
  const [prefix, setPrefix] = useState(settings.invoiceNumberPrefix);
  const [dueDays, setDueDays] = useState(String(settings.invoiceDueDays));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(
      { name: bizName, phone, whatsappNumber: waNumber, address },
      {
        defaultReminderMinutes: reminder,
        invoiceNumberPrefix: prefix,
        invoiceDueDays: Number(dueDays) || 7,
      }
    );
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Settings"
        subtitle="Configure business details, delivery reminders, monthly billing defaults, and integration status."
      />

      <form onSubmit={handleSave} className="space-y-5">
        <Card className="p-5 space-y-4">
          <h2 className="text-[15.5px] font-semibold text-ink">Business Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>Business name</Label>
              <Input value={bizName} onChange={(e) => setBizName(e.target.value)} required />
            </div>
            <div>
              <Label>Phone number</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <div>
              <Label>WhatsApp Business number</Label>
              <Input value={waNumber} onChange={(e) => setWaNumber(e.target.value)} required />
            </div>
            <div className="sm:col-span-2">
              <Label>Business address</Label>
              <Textarea value={address} onChange={(e) => setAddress(e.target.value)} required />
            </div>
            <div>
              <Label>Timezone</Label>
              <Input value="Asia/Kolkata (IST)" disabled />
            </div>
            <div>
              <Label>Currency</Label>
              <Input value="INR (₹) — stored in integer paise" disabled />
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-[15.5px] font-semibold text-ink">Delivery & Billing Defaults</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label>Default reminder</Label>
              <Select value={String(reminder)} onChange={(e) => setReminder(Number(e.target.value) as ReminderIntervalMinutes)}>
                <option value="5">5 minutes before</option>
                <option value="10">10 minutes before</option>
                <option value="15">15 minutes before</option>
                <option value="30">30 minutes before</option>
              </Select>
            </div>
            <div>
              <Label>Invoice prefix</Label>
              <Input value={prefix} onChange={(e) => setPrefix(e.target.value)} maxLength={12} />
            </div>
            <div>
              <Label>Payment due days</Label>
              <Input type="number" min="1" max="31" value={dueDays} onChange={(e) => setDueDays(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button type="submit">Save settings</Button>
          </div>
        </Card>
      </form>

      {/* Honest Integration Status */}
      <Card className="p-5 space-y-3">
        <h2 className="text-[15.5px] font-semibold text-ink">External Integrations Status</h2>
        <div className="divide-y divide-surface-border text-[13.5px]">
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-ink">Firebase Auth & Cloud Firestore</p>
              <p className="text-[12px] text-ink-muted">Configure VITE_FIREBASE_* keys in .env.local</p>
            </div>
            <StatusBadge status={firebaseConfigured ? 'active' : 'pending'} label={firebaseConfigured ? 'Connected' : 'Not configured (Demo)'} />
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-ink">Firebase Cloud Messaging (Browser Push)</p>
              <p className="text-[12px] text-ink-muted">Requires VITE_FIREBASE_VAPID_KEY + service worker</p>
            </div>
            <StatusBadge status={fcmConfigured ? 'active' : 'pending'} label={fcmConfigured ? 'Configured' : 'Not configured'} />
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-ink">Meta WhatsApp Business Cloud API</p>
              <p className="text-[12px] text-ink-muted">Set WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID secrets</p>
            </div>
            <StatusBadge status={whatsappConfigured ? 'active' : 'pending'} label={whatsappConfigured ? 'Configured' : 'Not configured'} />
          </div>
        </div>
      </Card>

      {/* Free Backup Export */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[15px] font-bold text-ink">Free JSON Data Backup</p>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            Download a complete snapshot of your customers, rates, deliveries, invoices, payments, and audit logs. Save a copy weekly to Google Drive or your computer.
          </p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={handleExportBackup} className="shrink-0">
          <Download className="h-4 w-4" /> Export backup JSON
        </Button>
      </Card>

      <Card className="p-5 flex items-center justify-between">
        <div>
          <p className="text-[14px] font-medium text-ink">Session management</p>
          <p className="text-[12.5px] text-ink-secondary">Sign out from this browser session</p>
        </div>
        <Button variant="outline" size="sm" onClick={logout}>Sign out</Button>
      </Card>
    </div>
  );
};
