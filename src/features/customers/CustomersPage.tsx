import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Phone, MessageCircle, MapPin, UserPlus } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  EmptyState,
  FieldError,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  buildMapsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  formatINR,
  formatLitres,
  formatPhoneIN,
} from '@/lib/formatting';
import { customerSchema, type CustomerInput } from '@/lib/validation/schemas';

export const CustomersPage: React.FC = () => {
  const { db, addCustomer } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [localityFilter, setLocalityFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');

  const localities = useMemo(
    () => Array.from(new Set(db.customers.map((c) => c.locality))).sort(),
    [db.customers]
  );

  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: '',
      phone: '',
      whatsappNumber: '',
      email: '',
      address: '',
      landmark: '',
      locality: 'Indiranagar',
      deliveryInstructions: '',
      whatsappOptIn: true,
      status: 'active',
    },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.customers.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (localityFilter !== 'all' && c.locality !== localityFilter) return false;
      if (productFilter !== 'all') {
        const hasProd = db.subscriptions.some(
          (s) => s.customerId === c.id && s.productId === productFilter && s.status === 'active'
        );
        if (!hasProd) return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.locality.toLowerCase().includes(q) ||
        c.customerCode.toLowerCase().includes(q)
      );
    });
  }, [db.customers, db.subscriptions, query, statusFilter, localityFilter, productFilter]);

  const handleCreate = (values: CustomerInput) => {
    addCustomer({
      name: values.name,
      phone: values.phone,
      whatsappNumber: values.whatsappNumber,
      email: values.email || undefined,
      address: values.address,
      landmark: values.landmark,
      locality: values.locality,
      deliveryInstructions: values.deliveryInstructions ?? '',
      whatsappOptIn: values.whatsappOptIn,
      status: values.status,
      latitude: values.latitude,
      longitude: values.longitude,
    });
    form.reset();
    setModalOpen(false);
    setSearchParams({});
  };

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle={`${db.customers.length} registered accounts across ${localities.length} localities`}
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add customer
          </Button>
        }
      />

      {/* Search & Filters */}
      <Card className="p-4 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, mobile, ID, or locality..."
              className="pl-9"
            />
          </div>
          <div className="md:col-span-2">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select value={localityFilter} onChange={(e) => setLocalityFilter(e.target.value)}>
              <option value="all">All localities</option>
              {localities.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-2">
            <Select value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
              <option value="all">All products</option>
              {db.products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<UserPlus className="h-5 w-5" />}
          title="No matching customers"
          description="Try adjusting your search or filters, or add a new milk delivery customer."
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              Add customer
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-surface-border bg-surface-subtle/60 text-[11.5px] font-medium uppercase tracking-wider text-ink-secondary">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Locality</th>
                  <th className="py-3 px-4">Daily plan</th>
                  <th className="py-3 px-4 text-right">Balance due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border text-[13.5px]">
                {filtered.map((c) => {
                  const subs = db.subscriptions.filter((s) => s.customerId === c.id && s.status === 'active');
                  const dailyLitres = subs.reduce((sum, s) => sum + s.quantity, 0);
                  const balance = db.invoices
                    .filter((i) => i.customerId === c.id)
                    .reduce((sum, i) => sum + Math.max(0, i.balancePaise), 0);
                  return (
                    <tr key={c.id} className="hover:bg-surface-canvas/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <Link to={`/admin/customers/${c.id}`} className="font-medium text-ink hover:text-forest">
                          {c.name}
                        </Link>
                        <p className="text-[12px] text-ink-muted tabular-nums">
                          {c.customerCode} · {formatPhoneIN(c.phone)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-ink-secondary">
                        <p className="text-ink">{c.locality}</p>
                        <p className="text-[12px] text-ink-muted truncate max-w-[200px]">{c.landmark}</p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        {subs.length === 0 ? (
                          <span className="text-ink-muted">No active plan</span>
                        ) : (
                          <div>
                            <p className="font-medium text-ink">{formatLitres(dailyLitres)} / day</p>
                            <p className="text-[12px] text-ink-muted">{subs.length} subscription{subs.length > 1 ? 's' : ''}</p>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-medium">
                        <span className={balance > 0 ? 'text-status-error' : 'text-ink-secondary'}>
                          {formatINR(balance)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={buildTelUrl(c.phone)}
                            className="h-8 w-8 rounded-control border border-surface-border flex items-center justify-center text-ink-secondary hover:text-forest hover:bg-sage-light/60"
                            title="Call"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href={buildWhatsAppUrl(c.whatsappNumber)}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 w-8 rounded-control border border-surface-border flex items-center justify-center text-ink-secondary hover:text-forest hover:bg-sage-light/60"
                            title="WhatsApp"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href={buildMapsUrl(c)}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 w-8 rounded-control border border-surface-border flex items-center justify-center text-ink-secondary hover:text-forest hover:bg-sage-light/60"
                            title="Maps"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                          </a>
                          <Link to={`/admin/customers/${c.id}`}>
                            <Button variant="outline" size="sm">View</Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile List Cards */}
          <div className="md:hidden divide-y divide-surface-border">
            {filtered.map((c) => {
              const balance = db.invoices
                .filter((i) => i.customerId === c.id)
                .reduce((sum, i) => sum + Math.max(0, i.balancePaise), 0);
              return (
                <Link
                  key={c.id}
                  to={`/admin/customers/${c.id}`}
                  className="block p-4 hover:bg-surface-canvas/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[14.5px] font-medium text-ink">{c.name}</p>
                      <p className="text-[12px] text-ink-muted">{c.locality} · {formatPhoneIN(c.phone)}</p>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="flex items-center justify-between mt-2.5 text-[12.5px]">
                    <span className="text-ink-secondary">{c.customerCode}</span>
                    <span className={balance > 0 ? 'font-semibold text-status-error tabular-nums' : 'text-ink-secondary tabular-nums'}>
                      Due: {formatINR(balance)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>
      )}

      {/* Add Customer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSearchParams({});
        }}
        title="Add new customer"
        subtitle="Create a doorstep milk delivery profile. Subscriptions can be configured right after."
        size="lg"
      >
        <form onSubmit={form.handleSubmit(handleCreate)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="c-name">Full name *</Label>
              <Input id="c-name" placeholder="e.g. Rohan Gupta" {...form.register('name')} />
              <FieldError message={form.formState.errors.name?.message} />
            </div>
            <div>
              <Label htmlFor="c-email">Email (optional, for portal login)</Label>
              <Input id="c-email" type="email" placeholder="rohan@example.in" {...form.register('email')} />
              <FieldError message={form.formState.errors.email?.message} />
            </div>
            <div>
              <Label htmlFor="c-phone">Mobile number *</Label>
              <Input id="c-phone" placeholder="98450 11223" {...form.register('phone')} />
              <FieldError message={form.formState.errors.phone?.message} />
            </div>
            <div>
              <Label htmlFor="c-wa">WhatsApp number *</Label>
              <Input id="c-wa" placeholder="98450 11223" {...form.register('whatsappNumber')} />
              <FieldError message={form.formState.errors.whatsappNumber?.message} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="c-addr">Full address *</Label>
              <Input id="c-addr" placeholder="Flat 204, Neem Residency, 5th Main" {...form.register('address')} />
              <FieldError message={form.formState.errors.address?.message} />
            </div>
            <div>
              <Label htmlFor="c-land">Landmark *</Label>
              <Input id="c-land" placeholder="Near Metro Gate 2" {...form.register('landmark')} />
              <FieldError message={form.formState.errors.landmark?.message} />
            </div>
            <div>
              <Label htmlFor="c-loc">Locality *</Label>
              <Input id="c-loc" placeholder="Indiranagar" {...form.register('locality')} />
              <FieldError message={form.formState.errors.locality?.message} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="c-inst">Delivery instructions</Label>
              <Textarea id="c-inst" placeholder="Hang bag on door hook, ring bell once..." {...form.register('deliveryInstructions')} />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input id="c-optin" type="checkbox" className="h-4 w-4 accent-forest" {...form.register('whatsappOptIn')} />
              <label htmlFor="c-optin" className="text-[13px] text-ink-secondary">
                Customer consented to receive WhatsApp delivery & billing notifications
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-surface-border">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save customer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
