import React, { useState } from 'react';
import { LogOut, MessageCircle, Pencil } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Switch,
  Textarea,
} from '@/components/ui/primitives';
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

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [locality, setLocality] = useState('');
  const [instructions, setInstructions] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [formError, setFormError] = useState('');

  const openEdit = () => {
    if (!customer) return;
    setName(customer.name);
    setPhone(customer.phone);
    setWhatsappNumber(customer.whatsappNumber || customer.phone);
    setAddress(customer.address === 'Update address in Edit profile' ? '' : customer.address);
    setLandmark(customer.landmark === '—' ? '' : customer.landmark);
    setLocality(customer.locality);
    setInstructions(customer.deliveryInstructions ?? '');
    setWhatsappOptIn(customer.whatsappOptIn);
    setFormError('');
    setEditOpen(true);
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    if (name.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    const cleanPhone = phone.replace(/[^\d]/g, '');
    if (cleanPhone.length < 10) {
      setFormError('Enter a valid 10-digit mobile number.');
      return;
    }
    const cleanWa = whatsappNumber.replace(/[^\d]/g, '');
    if (cleanWa.length < 10) {
      setFormError('Enter a valid 10-digit WhatsApp number.');
      return;
    }
    if (address.trim().length < 5) {
      setFormError('Please enter your complete delivery address.');
      return;
    }
    if (locality.trim().length < 2) {
      setFormError('Please enter your locality / area.');
      return;
    }

    // Only send keys allowed by firestore.rules customer self-update whitelist
    updateCustomer(customer.id, {
      name: name.trim(),
      phone: phone.trim(),
      whatsappNumber: whatsappNumber.trim(),
      address: address.trim(),
      landmark: landmark.trim() || '—',
      locality: locality.trim(),
      deliveryInstructions: instructions.trim(),
      whatsappOptIn,
    });
    setEditOpen(false);
  };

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
      <PageHeader
        title="My Profile"
        subtitle="Contact details, delivery instructions, and alert preferences."
        actions={
          customer && (
            <Button variant="secondary" size="sm" onClick={openEdit}>
              <Pencil className="h-3.5 w-3.5" /> Edit details
            </Button>
          )
        }
      />

      <Card className="p-5 space-y-2.5 text-[13.5px]">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[16px] font-semibold text-ink">{displayName}</p>
          {customer?.customerCode && (
            <span className="text-[11.5px] font-medium px-2 py-0.5 rounded bg-surface-subtle text-ink-secondary">
              {customer.customerCode}
            </span>
          )}
        </div>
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
                {[customer.address, customer.landmark !== '—' ? customer.landmark : '', customer.locality]
                  .filter(Boolean)
                  .join(', ') || '—'}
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

      {/* Edit Profile Details Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Update your details"
        subtitle="Changes save immediately and sync to your milk supplier for doorstep delivery."
        size="md"
      >
        <form onSubmit={handleSaveDetails} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <Label htmlFor="pp-name">Full name *</Label>
              <Input id="pp-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="pp-phone">Mobile number *</Label>
              <Input id="pp-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98450 11223" required />
            </div>
            <div>
              <Label htmlFor="pp-wa">WhatsApp number *</Label>
              <Input id="pp-wa" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="98450 11223" required />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="pp-addr">Full delivery address *</Label>
              <Input id="pp-addr" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / Flat no., Street" required />
            </div>
            <div>
              <Label htmlFor="pp-land">Landmark</Label>
              <Input id="pp-land" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Near park / school" />
            </div>
            <div>
              <Label htmlFor="pp-loc">Locality / Area *</Label>
              <Input id="pp-loc" value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Gomti Nagar" required />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="pp-inst">Delivery instructions</Label>
              <Textarea
                id="pp-inst"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Hang bag on door hook, ring bell once..."
              />
            </div>
            <label className="sm:col-span-2 flex items-center gap-2 text-[13px] text-ink-secondary">
              <input
                type="checkbox"
                checked={whatsappOptIn}
                onChange={(e) => setWhatsappOptIn(e.target.checked)}
                className="h-4 w-4 accent-forest"
              />
              Receive WhatsApp delivery & billing updates
            </label>
          </div>
          {formError && <p className="text-[12.5px] text-status-error">{formError}</p>}
          <div className="flex justify-end gap-2 pt-2 border-t border-surface-border">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
