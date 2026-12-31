import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, FileText, Repeat, Undo2 } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button } from '@/components/ui/primitives';
import { LanguageToggle, useI18n } from '@/app/providers/I18nProvider';

/** Illustrative sample register card (explicitly labeled as sample preview — no fake metrics or testimonials). */
const SAMPLE_DAYS: Array<{ d: number; state: 'ok' | 'extra' | 'skip' | 'miss'; label: string }> = [
  { d: 1, state: 'ok', label: '1L' }, { d: 2, state: 'ok', label: '1L' }, { d: 3, state: 'ok', label: '1L' },
  { d: 4, state: 'extra', label: '2L' }, { d: 5, state: 'ok', label: '1L' }, { d: 6, state: 'skip', label: '—' },
  { d: 7, state: 'ok', label: '1L' }, { d: 8, state: 'ok', label: '1L' }, { d: 9, state: 'ok', label: '1L' },
  { d: 10, state: 'ok', label: '1L' }, { d: 11, state: 'miss', label: '0L' }, { d: 12, state: 'ok', label: '1L' },
  { d: 13, state: 'ok', label: '1L' }, { d: 14, state: 'ok', label: '1L' },
];

export const LandingPage: React.FC = () => {
  const { locale, tr } = useI18n();

  return (
    <div className="min-h-screen bg-surface-canvas text-ink flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-20 bg-surface/95 border-b border-surface-border px-4 sm:px-6">
        <div className="max-w-5xl mx-auto h-16 flex items-center justify-between gap-3">
          <BrandLogo />
          <div className="flex items-center gap-2.5">
            <LanguageToggle />
            <Link to="/login">
              <Button size="sm">{tr('signIn')}</Button>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Hero: crisp register editorial split */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-12 md:pt-16 md:pb-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="inline-block px-3 py-1 rounded-md bg-butter text-butter-ink text-[13px] font-bold tracking-wide">
              {tr('registerSubtitle')}
            </p>
            <h1 className="text-[32px] sm:text-[40px] font-bold leading-[1.12] tracking-tight text-ink">
              {tr('heroTitle')}
            </h1>
            <p className="text-[16.5px] sm:text-[17.5px] text-ink-secondary leading-relaxed max-w-xl">
              {tr('heroLead')}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/login">
                <Button size="lg">
                  {tr('signInToDairy')} <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#milk-card-preview">
                <Button variant="outline" size="lg">
                  {tr('viewSample')}
                </Button>
              </a>
            </div>
            <p className="text-[13.5px] text-ink-muted">
              {locale === 'hi'
                ? 'सुबह की धूप में भी साफ़ दिखने वाला डिज़ाइन · अंग्रेज़ी और हिन्दी · भारतीय रुपये (₹)'
                : 'Built for early-morning outdoor use · English & Hindi · INR (₹) & IST'}
            </p>
          </div>

          {/* Real-UI preview of Today's Morning Run + Milk Card */}
          <div id="milk-card-preview" className="lg:col-span-6">
            <div className="bg-surface border-2 border-surface-border rounded-card overflow-hidden shadow-subtle">
              <div className="px-4 py-3 bg-forest text-white flex items-center justify-between">
                <div>
                  <p className="text-[14px] font-bold leading-snug">
                    {locale === 'hi' ? 'मासिक दूध कार्ड — नमूना' : 'Monthly Milk Card — Sample view'}
                  </p>
                  <p className="text-[12px] text-white/85">
                    {locale === 'hi' ? 'गाय का दूध · ₹60 / लीटर' : 'Cow Milk · ₹60 / litre'}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded bg-butter text-butter-ink text-[12px] font-bold tabular-nums">
                  {locale === 'hi' ? 'उदाहरण' : 'SAMPLE'}
                </span>
              </div>

              <div className="p-4 space-y-4">
                <div className="grid grid-cols-7 gap-1.5">
                  {SAMPLE_DAYS.map((cell) => {
                    const cls =
                      cell.state === 'ok'
                        ? 'bg-status-success-bg border-status-success/40 text-forest'
                        : cell.state === 'extra'
                          ? 'bg-butter-soft border-butter-ink/45 text-butter-ink'
                          : cell.state === 'skip'
                            ? 'bg-surface-subtle border-surface-border text-ink-secondary'
                            : 'bg-status-error-bg border-status-error/45 text-status-error';
                    return (
                      <div
                        key={cell.d}
                        className={`p-1.5 rounded-[7px] border flex flex-col justify-between min-h-[48px] ${cls}`}
                      >
                        <span className="text-[11px] font-bold tabular-nums leading-none">{cell.d}</span>
                        <span className="text-[12px] font-bold tabular-nums leading-none">{cell.label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* One-tap morning drop row preview */}
                <div className="border-t border-surface-border pt-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-bold text-ink">
                      {locale === 'hi' ? '6:30 AM · सुबह की डिलीवरी' : '6:30 AM · Morning doorstep drop'}
                    </p>
                    <p className="text-[13px] text-ink-secondary tabular-nums">
                      {locale === 'hi' ? '1 L गाय दूध · ₹60' : '1 L Cow Milk · ₹60'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-control bg-forest text-white text-[13.5px] font-semibold">
                    <Check className="h-4 w-4" /> {tr('delivered')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Plain, honest operational benefits (asymmetric ledger list, no generic icon card grid) */}
        <section className="border-t border-surface-border bg-surface">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <Undo2 className="h-5 w-5 text-forest" />
              <h2 className="text-[18px] font-bold text-ink">
                {locale === 'hi' ? 'एक टैप में डिलीवरी और तुरंत Undo' : 'One-tap marking with instant Undo'}
              </h2>
              <p className="text-[15px] text-ink-secondary leading-relaxed">
                {locale === 'hi'
                  ? 'बड़े बटन से तुरंत दे दिया, नहीं लिया या छूट गया दर्ज करें। गलत टैप होने पर 8 सेकंड में वापस लें।'
                  : 'Large outdoor buttons for Delivered, Partial, Skip, or Missed. Tap Undo right away if you hit the wrong house.'}
              </p>
            </div>

            <div className="space-y-2">
              <Repeat className="h-5 w-5 text-forest" />
              <h2 className="text-[18px] font-bold text-ink">
                {locale === 'hi' ? 'पुराने रेट सुरक्षित रहते हैं' : 'Rate history stays intact'}
              </h2>
              <p className="text-[15px] text-ink-secondary leading-relaxed">
                {locale === 'hi'
                  ? 'गाय और भैंस के दूध का रेट कभी भी बदलें — पिछले महीनों के बिल और डिलीवरी के रेट कभी नहीं बदलते।'
                  : 'Update Cow or Buffalo milk rates any day. Past deliveries and issued monthly bills always keep their original rate.'}
              </p>
            </div>

            <div className="space-y-2">
              <FileText className="h-5 w-5 text-forest" />
              <h2 className="text-[18px] font-bold text-ink">
                {locale === 'hi' ? 'ग्राहक को अपना दूध कार्ड मिलता है' : 'Clear customer milk card & bills'}
              </h2>
              <p className="text-[15px] text-ink-secondary leading-relaxed">
                {locale === 'hi'
                  ? 'व्हाट्सऐप लिंक से ग्राहक अपना अकाउंट खोलकर मासिक कैलेंडर, PDF बिल और बकाया देख सकते हैं।'
                  : 'Send a single invite link on WhatsApp. Customers check their own calendar, request extra milk, and download PDF bills.'}
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-surface-border bg-surface-canvas px-4 sm:px-6 py-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13.5px] text-ink-secondary">
          <p className="font-semibold text-ink">DoodhTrack · {tr('registerSubtitle')}</p>
          <p>
            {locale === 'hi'
              ? 'समय: IST (Asia/Kolkata) · मुद्रा: भारतीय रुपये (₹)'
              : 'Time zone: IST (Asia/Kolkata) · Currency: INR (₹)'}
          </p>
        </div>
      </footer>
    </div>
  );
};
