import React, { useState } from 'react';
import { History, Plus, Milk } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Switch,
  Textarea,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateDDMMMYYYY, formatINR } from '@/lib/formatting';
import type { Product } from '@/types/domain';

export const ProductsPage: React.FC = () => {
  const { db, todayIST, addProduct, updateProductPrice, toggleProductActive } = useApp();
  const [addOpen, setAddOpen] = useState(false);
  const [priceTarget, setPriceTarget] = useState<Product | null>(null);
  const [newPrice, setNewPrice] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayIST);

  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [unit, setUnit] = useState<Product['unit']>('litre');
  const [priceRupees, setPriceRupees] = useState('60');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || Number(priceRupees) <= 0) return;
    addProduct({ name: name.trim(), description: desc.trim(), unit, priceRupees: Number(priceRupees), active: true });
    setName('');
    setDesc('');
    setPriceRupees('60');
    setAddOpen(false);
  };

  const handlePriceSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceTarget || Number(newPrice) <= 0) return;
    updateProductPrice(priceTarget.id, Number(newPrice), effectiveDate);
    setPriceTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products & Pricing"
        subtitle="Manage milk varieties. Price updates create new effective-dated history without modifying past bills."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add product
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {db.products.map((prod) => {
          const history = db.productPriceHistory
            .filter((h) => h.productId === prod.id)
            .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
          const activeSubs = db.subscriptions.filter((s) => s.productId === prod.id && s.status === 'active').length;

          return (
            <Card key={prod.id} className="p-5 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-control bg-sage-light flex items-center justify-center text-forest">
                      <Milk className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-[16px] font-semibold text-ink">{prod.name}</h2>
                      <p className="text-[12px] text-ink-muted">{activeSubs} active subscription{activeSubs === 1 ? '' : 's'}</p>
                    </div>
                  </div>
                  <Switch
                    checked={prod.active}
                    onChange={() => toggleProductActive(prod.id)}
                    label={`Toggle ${prod.name}`}
                  />
                </div>
                <p className="text-[13px] text-ink-secondary mt-3">{prod.description || 'No description added.'}</p>

                <div className="mt-4 pt-4 border-t border-surface-border flex items-end justify-between">
                  <div>
                    <p className="text-[11.5px] uppercase tracking-wide text-ink-muted">Current rate</p>
                    <p className="text-[24px] font-semibold tabular-nums text-forest">
                      {formatINR(prod.currentPricePaise)}
                      <span className="text-[13px] font-normal text-ink-secondary"> / {prod.unit}</span>
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPriceTarget(prod);
                      setNewPrice(String(prod.currentPricePaise / 100));
                      setEffectiveDate(todayIST);
                    }}
                  >
                    Change price
                  </Button>
                </div>
              </div>

              <div className="bg-surface-canvas rounded-control p-3 border border-surface-border">
                <p className="text-[11.5px] font-medium text-ink-secondary flex items-center gap-1.5 mb-2">
                  <History className="h-3.5 w-3.5" /> Price history (immutable)
                </p>
                <div className="space-y-1.5">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-[12.5px]">
                      <span className="text-ink-secondary">
                        {formatDateDDMMMYYYY(h.effectiveFrom)} → {h.effectiveTo ? formatDateDDMMMYYYY(h.effectiveTo) : 'Present'}
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatINR(h.pricePerUnitPaise)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add Product Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add product" size="sm">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <Label htmlFor="p-name">Product name *</Label>
            <Input id="p-name" placeholder="e.g. A2 Gir Cow Milk" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="p-unit">Unit</Label>
              <Select id="p-unit" value={unit} onChange={(e) => setUnit(e.target.value as Product['unit'])}>
                <option value="litre">Litre</option>
                <option value="500ml">500 ml</option>
                <option value="pack">Pack</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="p-price">Price (₹) *</Label>
              <Input id="p-price" type="number" step="0.5" min="1" value={priceRupees} onChange={(e) => setPriceRupees(e.target.value)} required />
            </div>
          </div>
          <div>
            <Label htmlFor="p-desc">Description</Label>
            <Textarea id="p-desc" placeholder="Fresh morning milk..." value={desc} onChange={(e) => setDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit">Add product</Button>
          </div>
        </form>
      </Modal>

      {/* Change Price Modal */}
      <Modal
        open={Boolean(priceTarget)}
        onClose={() => setPriceTarget(null)}
        title={`Update price — ${priceTarget?.name ?? ''}`}
        subtitle="Past deliveries and issued invoices retain their original price per litre."
        size="sm"
      >
        <form onSubmit={handlePriceSave} className="space-y-4">
          <div>
            <Label>Current price</Label>
            <p className="text-[14px] font-medium tabular-nums text-ink-secondary">
              {priceTarget ? `${formatINR(priceTarget.currentPricePaise)} / ${priceTarget.unit}` : '—'}
            </p>
          </div>
          <div>
            <Label htmlFor="np-val">New price (₹)</Label>
            <Input id="np-val" type="number" step="0.5" min="1" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="np-date">Effective from (IST)</Label>
            <Input id="np-date" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} required />
          </div>
          <div className="flex items-center justify-between pt-2">
            <StatusBadge status="active" label="History preserved" />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setPriceTarget(null)}>Cancel</Button>
              <Button type="submit">Save new rate</Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
