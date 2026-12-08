// "Kahan invest kar sakta hoon?" — general product facts for comparison, each with source and date.
// These are not recommendations; rates change, so every figure carries the date it was checked.

export interface Source {
  label: string;
  url: string;
  /** Date the figure applies from or was published. */
  date: string;
}

export interface RatePoint {
  label: string;
  /** Annual percentage, before tax. */
  pct: number;
  /** true = rate fixed for the product's term; false = past/expected return, can change. */
  fixed: boolean;
}

export interface InvestOption {
  id: string;
  name: string;
  group: 'bank' | 'nss' | 'fund' | 'equity';
  shariah: boolean;
  /** Who classifies it as Shariah-compliant, when it is. */
  shariahSource?: Source;
  liquidity: string;
  risk: string;
  riskLevel: 1 | 2 | 3 | 4;
  fees: string;
  horizon: string;
  minimum: number;
  rates: RatePoint[];
  rateNote?: string;
  sources: Source[];
}

const CHECKED = '2026-12-08';

export const SRC = {
  sbpPolicy: { label: 'SBP Monetary Policy press release', url: 'https://www.sbp.org.pk/assets/documents/press-release/PR-26-Oct-2026-Eng.pdf', date: '2026-10-26' },
  sbpMsr: { label: 'SBP BPRD Circular 7 of 2013 (minimum savings rate)', url: 'https://www.sbp.org.pk/bprd/2013/C7.htm', date: '2013' },
  sbpMsr2026: { label: 'SBP BPRD Circular Letter 15 of 2026 (Rs10m limit)', url: 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-15-of-2026', date: '2026-07-06' },
  sbpIslamic: { label: 'SBP — Islamic banking, Shariah Governance Framework', url: 'https://www.sbp.org.pk/our-operations/islamic-banking', date: CHECKED },
  nssRates: { label: 'CDNS profit rates (w.e.f. 18 Nov 2026)', url: 'https://savings.gov.pk/wp-content/uploads/2026/11/NSProfitwef181126.jpeg', date: '2026-11-18' },
  nssProducts: { label: 'CDNS products & FAQs', url: 'https://savings.gov.pk/products/', date: CHECKED },
  mufapDaily: { label: 'MUFAP — daily industry statistics', url: 'https://www.mufap.com.pk/Industry/IndustryStatDaily?tab=1', date: CHECKED },
  psxCharges: { label: 'PSX schedule of charges', url: 'https://psx.com.pk/psx/themes/psx/uploads/Schedule-of-Charges-Updated-as-on-December-18-2024.pdf', date: '2024-12-18' },
  psxSahulat: { label: 'PSX — Sahulat account', url: 'https://www.psx.com.pk/psx/resources-and-tools/investors/sahulat-account', date: CHECKED },
  psxIslamic: { label: 'PSX — Islamic capital market (KMI indices, SECP screening)', url: 'https://www.psx.com.pk/psx/resources-and-tools/islamic-capital-market', date: CHECKED },
  pbsCpi: { label: 'PBS CPI press release, November 2026', url: 'https://www.pbs.gov.pk/wp-content/uploads/2020/07/Press-Release-November-2026.pdf', date: '2026-12-01' },
  secpAdviser: { label: 'SECP — investment advisory services licence', url: 'https://www.secp.gov.pk/licensing/nbfcs/investment-advisory-services/', date: CHECKED },
  secpRa: { label: 'SECP — Research Analyst Regulations 2015 (updated Jan 2026)', url: 'https://www.secp.gov.pk/document/the-research-analyst-regulations-2015-updated-as-of-january-2-2026/', date: '2026-01-02' },
} satisfies Record<string, Source>;

export const MARKET_FACTS = {
  policyRate: { pct: 12, effective: '2026-10-27', nextReview: '2026-12-14', source: SRC.sbpPolicy },
  cpi: { pct: 9.74, month: 'Nov 2026', source: SRC.pbsCpi },
};

export const OPTIONS: InvestOption[] = [
  {
    id: 'bank-savings',
    name: 'Bank savings account',
    group: 'bank',
    shariah: false,
    liquidity: 'Usi din — app / ATM se',
    risk: 'Bahut kam. Raqam fixed rehti hai, sirf profit rate badalta hai.',
    riskLevel: 1,
    fees: 'Aam taur par koi nahi. Profit par tax: 20% (filer), 40% (non-filer).',
    horizon: 'Emergency fund aur 0–12 mahine ke kharche',
    minimum: 0,
    rates: [{ label: 'Kam az kam (SBP rule)', pct: 10.5, fixed: false }],
    rateNote:
      'SBP rule: profit kam az kam SBP repo floor rate se 0.5% kam. Floor 11% hai (26 Oct 2026 ke faisle ke baad), is liye 1 Nov 2026 se kam az kam 10.5%. Yeh hisaab rule se nikala gaya; SBP yeh number alag se publish nahi karta. Rs 1 crore tak ke individual balance par lagu.',
    sources: [SRC.sbpMsr, SRC.sbpMsr2026, SRC.sbpPolicy],
  },
  {
    id: 'islamic-savings',
    name: 'Islamic bank savings account',
    group: 'bank',
    shariah: true,
    shariahSource: SRC.sbpIslamic,
    liquidity: 'Usi din — app / ATM se',
    risk: 'Bahut kam. Profit-sharing hai, is liye profit pehle se fixed nahi.',
    riskLevel: 1,
    fees: 'Aam taur par koi nahi. Profit par tax: 20% (filer), 40% (non-filer).',
    horizon: 'Emergency fund aur 0–12 mahine ke kharche',
    minimum: 0,
    rates: [],
    rateNote: 'Har bank ka rate alag hota hai aur har mahine announce hota hai — apne bank ki profit rate sheet dekhein.',
    sources: [SRC.sbpIslamic],
  },
  {
    id: 'nss-savings',
    name: 'National Savings — Savings Account',
    group: 'nss',
    shariah: false,
    liquidity: 'Jaldi — hafte mein 3 withdrawals',
    risk: 'Bahut kam (government scheme).',
    riskLevel: 1,
    fees: 'Profit par withholding tax: 15% (filer), 30% (non-filer).',
    horizon: '0–12 mahine',
    minimum: 100,
    rates: [{ label: 'Profit rate', pct: 10.5, fixed: false }],
    sources: [SRC.nssRates, SRC.nssProducts],
  },
  {
    id: 'nss-sarwa-savings',
    name: 'National Savings — Sarwa Islamic Savings Account',
    group: 'nss',
    shariah: true,
    shariahSource: SRC.nssProducts,
    liquidity: 'Jaldi — profit har mahine',
    risk: 'Bahut kam (government scheme).',
    riskLevel: 1,
    fees: 'Profit par withholding tax: 15% (filer), 30% (non-filer).',
    horizon: '0–12 mahine',
    minimum: 100,
    rates: [{ label: 'Expected profit rate', pct: 12.04, fixed: false }],
    sources: [SRC.nssRates, SRC.nssProducts],
  },
  {
    id: 'nss-stsc',
    name: 'National Savings — Short Term Savings Certificates',
    group: 'nss',
    shariah: false,
    liquidity: '3 / 6 / 12 mahine ke liye lock; 1 mahine se pehle nahi nikal sakte, profit sirf maturity par',
    risk: 'Bahut kam (government scheme).',
    riskLevel: 1,
    fees: 'Profit par withholding tax: 15% (filer), 30% (non-filer).',
    horizon: '3–12 mahine ka goal (jaise agle semester ki fee)',
    minimum: 10_000,
    rates: [
      { label: '3 mahine', pct: 11.56, fixed: true },
      { label: '6 mahine', pct: 11.9, fixed: true },
      { label: '12 mahine', pct: 12.14, fixed: true },
    ],
    sources: [SRC.nssRates, SRC.nssProducts],
  },
  {
    id: 'nss-dsc',
    name: 'National Savings — Defence Savings Certificates',
    group: 'nss',
    shariah: false,
    liquidity: 'Kabhi bhi asal raqam wapas, lekin pehle saal koi profit nahi',
    risk: 'Bahut kam (government scheme); jaldi nikalne par profit kam.',
    riskLevel: 1,
    fees: 'Profit par withholding tax: 15% (filer), 30% (non-filer).',
    horizon: '10 saal (poora faida maturity par)',
    minimum: 500,
    rates: [{ label: '10 saal, compounded', pct: 11.94, fixed: true }],
    sources: [SRC.nssRates, SRC.nssProducts],
  },
  {
    id: 'mmf',
    name: 'Money market fund',
    group: 'fund',
    shariah: false,
    liquidity: 'Aam taur par 1–2 working days (kuch funds usi din); qanooni had 6 working days',
    risk: 'Kam — lekin bank deposit nahi; return guarantee nahi aur NAV kabhi kabhi gir sakta hai.',
    riskLevel: 2,
    fees: 'Management fee median ~0.46%, total expense ~0.75% saalana (return mein se kat kar dikhaya jata hai). Front-end load zyada tar 0% — fund se confirm karein. Capital gain par 15% tax fund khud kaat-ta hai.',
    horizon: 'Emergency fund ka hissa, aur 1 mahina – 2 saal',
    minimum: 500,
    rates: [{ label: 'Pichhle 365 din ka median return', pct: 10.64, fixed: false }],
    rateNote: 'Pichhla return hai, aage ki guarantee nahi. Har fund ka apna return MUFAP par dekhein. Minimum investment har fund ka alag hota hai.',
    sources: [SRC.mufapDaily],
  },
  {
    id: 'mmf-islamic',
    name: 'Shariah-compliant money market fund',
    group: 'fund',
    shariah: true,
    shariahSource: SRC.mufapDaily,
    liquidity: 'Aam taur par 1–2 working days (kuch funds usi din)',
    risk: 'Kam — lekin return guarantee nahi.',
    riskLevel: 2,
    fees: 'Management fee median ~0.40%, total expense ~0.77% saalana. Capital gain par 15% tax.',
    horizon: 'Emergency fund ka hissa, aur 1 mahina – 2 saal',
    minimum: 500,
    rates: [{ label: 'Pichhle 365 din ka median return', pct: 10.69, fixed: false }],
    rateNote: 'MUFAP ki "Shariah Compliant Money Market" category. Pichhla return, aage ki guarantee nahi.',
    sources: [SRC.mufapDaily],
  },
  {
    id: 'equity-fund',
    name: 'Equity fund / index ETF (KSE-100, KMI-30)',
    group: 'equity',
    shariah: false,
    liquidity: '2–3 working days',
    risk: 'Zyada — ek bura saal bhi bara nuqsan de sakta hai. Diversified hai, ek company par depend nahi.',
    riskLevel: 3,
    fees: 'Money market se zyada expense ratio — fund ka TER MUFAP par dekhein. Capital gain par 15% tax.',
    horizon: '5 saal ya zyada — sirf woh paisa jis ki jaldi zaroorat na ho',
    minimum: 500,
    rates: [],
    rateNote: 'Koi fixed rate nahi. Neeche sirf scenario dikhaya gaya hai.',
    sources: [SRC.mufapDaily, SRC.psxIslamic],
  },
  {
    id: 'psx-shares',
    name: 'PSX shares (Sahulat account)',
    group: 'equity',
    shariah: false,
    liquidity: 'Bechne ke baad T+1 settlement',
    risk: 'Sab se zyada — ek company ka share bahut gir bhi sakta hai.',
    riskLevel: 4,
    fees: 'Broker commission kam az kam 0.15% ya 3 paisa/share (jo zyada ho). PSX trading fee Rs 3.50 + SECP levy Rs 0.65 har Rs 1 lakh par; CDC/NCCPL charges alag. Capital gain par 15% tax (filer).',
    horizon: '5 saal ya zyada',
    minimum: 0,
    rates: [],
    rateNote: 'Sahulat account mein koi minimum deposit nahi (PSX). Shariah-compliant shares ki list: KMI All Share Index.',
    sources: [SRC.psxCharges, SRC.psxSahulat, SRC.psxIslamic],
  },
];

/** Shariah-compliant variant of an equity option when the preference is on. */
export const SHARIAH_EQUITY_NOTE: Source = SRC.psxIslamic;

export interface OptionEstimate {
  /** Profit over one year before tax, for each rate point. */
  rows: { label: string; pct: number; fixed: boolean; beforeTax: number }[];
  belowMinimum: boolean;
}

/** Simple one-year estimate: amount × rate. Not compounded, before tax, never a promise. */
export function oneYearEstimate(amount: number, option: InvestOption): OptionEstimate {
  return {
    belowMinimum: amount < option.minimum,
    rows: option.rates.map((r) => ({ label: r.label, pct: r.pct, fixed: r.fixed, beforeTax: Math.round((amount * r.pct) / 100) })),
  };
}

export function realReturn(nominalPct: number, inflationPct: number): number {
  return Math.round(((1 + nominalPct / 100) / (1 + inflationPct / 100) - 1) * 10_000) / 100;
}
