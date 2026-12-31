import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Locale = 'en' | 'hi';

const DICT: Record<Locale, Record<string, string>> = {
  en: {
    // Brand & Common
    brand: 'DoodhTrack',
    tagline: 'Fresh milk. Clear records. Simple management.',
    registerSubtitle: 'The Morning Milk Register',
    signIn: 'Sign in',
    signOut: 'Sign out',
    openApp: 'Open register',
    save: 'Save',
    cancel: 'Cancel',
    undo: 'Undo',
    retry: 'Retry',
    loading: 'Loading...',
    editDetails: 'Edit details',
    delivered: 'Delivered',
    partial: 'Partial',
    skipped: 'Skipped',
    missed: 'Missed',
    extra: 'Extra',
    scheduled: 'Scheduled',
    outForDelivery: 'On the way',
    cowMilk: 'Cow Milk',
    buffaloMilk: 'Buffalo Milk',
    due: 'Due',
    paid: 'Paid',
    total: 'Total',
    today: 'Today',
    tomorrow: 'Tomorrow',
    milkCard: 'Monthly Milk Card',
    // Nav
    navDashboard: 'Today',
    navDeliveries: 'Deliveries',
    navCustomers: 'Customers',
    navRequests: 'Requests',
    navBilling: 'Bills',
    navSubscriptions: 'Plans',
    navProducts: 'Rates',
    navCalendar: 'Milk Card',
    navPayments: 'Payments',
    navNotifications: 'Alerts',
    navReports: 'Reports',
    navSettings: 'Settings',
    navHome: 'Home',
    navPlan: 'Plan',
    navHistory: 'Milk Card',
    navBills: 'Bills',
    navProfile: 'Profile',
    navMore: 'More',
    // Dashboard & Actions
    todaysQueue: "Today's Morning Run",
    activeCustomers: 'Active customers',
    expectedLitres: "Today's expected",
    deliveredLitres: 'Delivered today',
    pendingDrops: 'Pending drops',
    monthSales: 'This month',
    outstandingDues: 'Total dues',
    addCustomer: 'Add customer',
    recordPayment: 'Record payment',
    deliveryRun: 'Delivery run',
    generateSync: 'Generate / sync date',
    markDelivered: 'Mark delivered',
    markSkipped: 'Skip',
    markMissed: 'Missed',
    attentionNeeded: 'Needs attention',
    noDeliveriesToday: 'No deliveries generated for today yet',
    // Portal
    todaysDelivery: "Today's Delivery",
    thisMonthSoFar: 'This month so far',
    outstandingBalance: 'Amount due',
    requestChange: 'Request change',
    submitUpiPayment: 'Pay via UPI reference',
    allBillsPaid: 'All bills settled',
    lastDelivered: 'Last delivered',
    downloadPdf: 'Download PDF',
    // Auth
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    forgotPassword: 'Forgot password?',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    // Landing
    heroTitle: 'Your morning milk register, now on your phone.',
    heroLead:
      'Replace torn paper milk cards and WhatsApp confusion with one clean register for daily litres, cow and buffalo rates, monthly bills, and customer dues.',
    viewSample: 'See how it works',
    signInToDairy: 'Sign in to your dairy',
  },
  hi: {
    brand: 'दूधट्रैक',
    tagline: 'ताज़ा दूध। साफ़ हिसाब। आसान प्रबंधन।',
    registerSubtitle: 'सुबह का दूध रजिस्टर',
    signIn: 'लॉग इन करें',
    signOut: 'लॉग आउट',
    openApp: 'रजिस्टर खोलें',
    save: 'सेव करें',
    cancel: 'रद्द करें',
    undo: 'वापस लें',
    retry: 'फिर से कोशिश करें',
    loading: 'लोड हो रहा है...',
    editDetails: 'जानकारी बदलें',
    delivered: 'दिया गया',
    partial: 'आधा दिया',
    skipped: 'छोड़ा गया',
    missed: 'चूक गया',
    extra: 'अतिरिक्त',
    scheduled: 'तय समय',
    outForDelivery: 'रास्ते में',
    cowMilk: 'गाय का दूध',
    buffaloMilk: 'भैंस का दूध',
    due: 'बकाया',
    paid: 'जमा',
    total: 'कुल',
    today: 'आज',
    tomorrow: 'कल',
    milkCard: 'मासिक दूध कार्ड',
    navDashboard: 'आज',
    navDeliveries: 'डिलीवरी',
    navCustomers: 'ग्राहक',
    navRequests: 'अनुरोध',
    navBilling: 'बिल',
    navSubscriptions: 'प्लान',
    navProducts: 'रेट',
    navCalendar: 'दूध कार्ड',
    navPayments: 'भुगतान',
    navNotifications: 'अलर्ट',
    navReports: 'रिपोर्ट',
    navSettings: 'सेटिंग्स',
    navHome: 'होम',
    navPlan: 'प्लान',
    navHistory: 'दूध कार्ड',
    navBills: 'बिल',
    navProfile: 'प्रोफ़ाइल',
    navMore: 'और',
    todaysQueue: 'आज की सुबह की डिलीवरी',
    activeCustomers: 'सक्रिय ग्राहक',
    expectedLitres: 'आज का अनुमान',
    deliveredLitres: 'आज दिया गया',
    pendingDrops: 'बाकी डिलीवरी',
    monthSales: 'इस महीने की बिक्री',
    outstandingDues: 'कुल बकाया',
    addCustomer: 'ग्राहक जोड़ें',
    recordPayment: 'पेमेंट लिखें',
    deliveryRun: 'डिलीवरी सूची',
    generateSync: 'सूची बनाएं / सिंक करें',
    markDelivered: 'दे दिया',
    markSkipped: 'नहीं लिया',
    markMissed: 'छूट गया',
    attentionNeeded: 'ध्यान देने योग्य',
    noDeliveriesToday: 'आज की डिलीवरी सूची अभी बनी नहीं है',
    todaysDelivery: 'आज की डिलीवरी',
    thisMonthSoFar: 'इस महीने अब तक',
    outstandingBalance: 'बकाया राशि',
    requestChange: 'बदलाव का अनुरोध',
    submitUpiPayment: 'UPI संदर्भ भेजें',
    allBillsPaid: 'सभी बिल जमा हैं',
    lastDelivered: 'पिछली डिलीवरी',
    downloadPdf: 'PDF डाउनलोड करें',
    emailLabel: 'ईमेल पता',
    passwordLabel: 'पासवर्ड',
    forgotPassword: 'पासवर्ड भूल गए?',
    showPassword: 'पासवर्ड दिखाएं',
    hidePassword: 'पासवर्ड छुपाएं',
    heroTitle: 'आपका सुबह का दूध रजिस्टर, अब आपके फ़ोन पर।',
    heroLead:
      'फटे दूध कार्ड और व्हाट्सऐप हिसाब की जगह रोज़ के लीटर, गाय-भैंस दूध के रेट, मासिक बिल और बकाया के लिए एक साफ़ रजिस्टर।',
    viewSample: 'कैसे काम करता है',
    signInToDairy: 'अपनी डेयरी में लॉग इन करें',
  },
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  tr: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  toggleLocale: () => {},
  tr: (key) => DICT.en[key] ?? key,
});

const STORAGE_KEY = 'doodhtrack_ui_locale';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'hi' : 'en');
  }, [locale, setLocale]);

  const tr = useCallback((key: string) => DICT[locale][key] ?? DICT.en[key] ?? key, [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, toggleLocale, tr }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export const LanguageToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { locale, toggleLocale } = useI18n();
  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label={locale === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
      className={`min-h-[40px] px-3 rounded-control border border-surface-border bg-surface text-[13.5px] font-semibold text-ink hover:bg-surface-subtle transition-colors ${className}`}
    >
      {locale === 'en' ? 'हिन्दी' : 'English'}
    </button>
  );
};
