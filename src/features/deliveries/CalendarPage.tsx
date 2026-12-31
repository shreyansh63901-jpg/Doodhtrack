import React, { useMemo, useState } from 'react';
import { useApp } from '@/app/providers/AppProvider';
import { useI18n } from '@/app/providers/I18nProvider';
import { MilkCardCalendar } from '@/components/shared/MilkCardCalendar';
import { PageHeader, Select } from '@/components/ui/primitives';

export const CalendarPage: React.FC = () => {
  const { db, todayIST } = useApp();
  const { locale, tr } = useI18n();
  const [customerFilter, setCustomerFilter] = useState('all');

  const filteredRecords = useMemo(() => {
    if (customerFilter === 'all') return db.deliveryRecords;
    return db.deliveryRecords.filter((d) => d.customerId === customerFilter);
  }, [db.deliveryRecords, customerFilter]);

  const selectedCustomer = db.customers.find((c) => c.id === customerFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title={tr('milkCard')}
        subtitle={
          locale === 'hi'
            ? 'हर दिन का दूध रिकॉर्ड — दिया गया, अतिरिक्त/आधा, छोड़ा गया और चूक गया।'
            : 'Filter by customer to view their exact monthly milk card, or view all routes combined.'
        }
        actions={
          <Select
            aria-label="Filter milk card by customer"
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            className="min-w-[210px]"
          >
            <option value="all">{locale === 'hi' ? 'सभी ग्राहक' : 'All customers'}</option>
            {db.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.locality})
              </option>
            ))}
          </Select>
        }
      />

      <MilkCardCalendar
        records={filteredRecords}
        products={db.products}
        initialMonth={todayIST.slice(0, 7)}
        todayKey={todayIST}
        title={
          selectedCustomer
            ? `${selectedCustomer.name} — ${tr('milkCard')}`
            : `${tr('milkCard')} (${locale === 'hi' ? 'सभी ग्राहक' : 'All routes'})`
        }
        subtitle={
          selectedCustomer
            ? `${selectedCustomer.customerCode} · ${selectedCustomer.locality}`
            : undefined
        }
      />
    </div>
  );
};
