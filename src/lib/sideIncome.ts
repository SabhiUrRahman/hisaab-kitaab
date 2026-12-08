// "Mera agla qadam": one or two practical side-income ideas matched to the user's skill,
// hours, device and starting budget. Earnings are estimates from stated, editable assumptions.

export type Skill = 'wordpress' | 'web' | 'design' | 'maths' | 'english' | 'video' | 'social' | 'excel';
export type Device = 'phone' | 'laptop' | 'both';

export const SKILL_LABEL: Record<Skill, string> = {
  wordpress: 'WordPress / website',
  web: 'Coding (HTML, JS, apps)',
  design: 'Graphic design (Canva, Figma)',
  maths: 'Maths / science parhana',
  english: 'English likhna, CV, translation',
  video: 'Video editing (reels)',
  social: 'Social media sambhalna',
  excel: 'Excel / Google Sheets',
};

export interface SideProfile {
  skills: Skill[];
  hoursPerWeek: number;
  device: Device;
  budget: number;
}

export interface Idea {
  id: string;
  skills: Skill[];
  title: string;
  needsLaptop: boolean;
  minHoursPerWeek: number;
  startCost: number;
  thisWeek: string[];
  firstCustomer: string;
  /** Default assumptions for the estimate — the user can change both. */
  unitLabel: string;
  defaultRate: number;
  defaultUnitsPerMonth: number;
  assumptions: string;
}

export const IDEAS: Idea[] = [
  {
    id: 'salon-booking-page',
    skills: ['wordpress', 'web'],
    title: 'Local salon ke liye booking-page demo',
    needsLaptop: true,
    minHoursPerWeek: 6,
    startCost: 0,
    thisWeek: [
      'Apne area ka ek salon chunein jiski website nahi (Google Maps par "salon near me").',
      'Free WordPress / static hosting par 1 page banayein: services, rates, timings, WhatsApp "Book karein" button.',
      'Unki asal photos ki jagah placeholder rakhein; owner ko 2 minute ka screen recording bhejein.',
    ],
    firstCustomer: 'Google Maps listings jin par website nahi, salons ke Instagram pages, aur rishtedaron/doston ke apne kaam.',
    unitLabel: 'website',
    defaultRate: 15_000,
    defaultUnitsPerMonth: 1,
    assumptions: 'Ek simple 1–3 page site, takreeban 10–15 ghante kaam; domain/hosting client deta hai.',
  },
  {
    id: 'tuition-demo',
    skills: ['maths', 'english'],
    title: 'Tuition ka demo lesson',
    needsLaptop: false,
    minHoursPerWeek: 3,
    startCost: 0,
    thisWeek: [
      'Matric / O-Level ka ek mushkil topic chunein aur 30 minute ka demo lesson tayyar karein.',
      'Lesson ka 1 minute ka clip phone par record karein.',
      'Do families ko free demo class offer karein.',
    ],
    firstCustomer: 'Mohallay aur school ke parents WhatsApp groups, cousins, aur qareebi academies.',
    unitLabel: 'student (mahana)',
    defaultRate: 6_000,
    defaultUnitsPerMonth: 2,
    assumptions: 'Har student hafte mein 3 din, 1 ghanta; rate area aur class ke hisaab se badalta hai.',
  },
  {
    id: 'menu-post-set',
    skills: ['design'],
    title: 'Restaurant / dukaan ke liye 10 social posts ka set',
    needsLaptop: false,
    minHoursPerWeek: 4,
    startCost: 0,
    thisWeek: [
      'Ek local food spot ka Instagram dekhein jiske posts kamzor hain.',
      'Free Canva (phone par bhi) mein unke menu ke 3 sample posts banayein.',
      'Owner ko DM mein before/after dikhayein aur 10 posts ka set offer karein.',
    ],
    firstCustomer: 'Instagram par local restaurants, bakeries aur clothing pages jinke followers hain lekin design kamzor.',
    unitLabel: '10 posts ka set',
    defaultRate: 5_000,
    defaultUnitsPerMonth: 1,
    assumptions: 'Ek set mein 10 static posts, takreeban 6–8 ghante.',
  },
  {
    id: 'cv-writing',
    skills: ['english'],
    title: 'Juniors aur fresh graduates ke CV aur LinkedIn',
    needsLaptop: false,
    minHoursPerWeek: 3,
    startCost: 0,
    thisWeek: [
      'Apna aur ek dost ka CV ek saaf template par dobara likhein — yeh aapke samples hain.',
      'University ke groups mein "CV review Rs ___" ka seedha post karein.',
    ],
    firstCustomer: 'University/college WhatsApp groups, society pages, final-year students.',
    unitLabel: 'CV',
    defaultRate: 1_500,
    defaultUnitsPerMonth: 4,
    assumptions: 'Ek CV ~2 ghante; LinkedIn profile alag charge ho sakta hai.',
  },
  {
    id: 'reels-editing',
    skills: ['video'],
    title: 'Local creators / realtors ke reels edit karna',
    needsLaptop: false,
    minHoursPerWeek: 5,
    startCost: 0,
    thisWeek: [
      'CapCut (free) mein kisi creator ki purani video se 2 sample reels banayein — captions ke saath.',
      'Unhe DM karein: "Aapki 1 video free edit kar deta hoon."',
    ],
    firstCustomer: 'Instagram/TikTok par 2k–20k followers wale local creators, property dealers, gyms.',
    unitLabel: 'reel',
    defaultRate: 2_000,
    defaultUnitsPerMonth: 4,
    assumptions: '30–60 second ki reel, 1–2 ghante kaam; client raw footage deta hai.',
  },
  {
    id: 'social-management',
    skills: ['social', 'design'],
    title: 'Ek local business ka Instagram 1 mahina',
    needsLaptop: false,
    minHoursPerWeek: 5,
    startCost: 0,
    thisWeek: [
      'Kisi qareebi dukaan ke liye 1 hafte ka content plan (3 posts, 3 stories) likhein.',
      'Owner ko plan dikhayein aur pehla hafta kam rate par offer karein.',
    ],
    firstCustomer: 'Mohallay ki dukaanein, salons, tuition academies jinka page hai lekin regular nahi.',
    unitLabel: 'business (mahana)',
    defaultRate: 10_000,
    defaultUnitsPerMonth: 1,
    assumptions: 'Hafte mein 3 posts + stories; ads budget client ka.',
  },
  {
    id: 'shop-sheet',
    skills: ['excel'],
    title: 'Dukaan ka stock / udhaar hisaab sheet',
    needsLaptop: true,
    minHoursPerWeek: 3,
    startCost: 0,
    thisWeek: [
      'Google Sheets mein stock in/out aur udhaar (credit) ki simple sheet banayein, phone par chalne wali.',
      'Kisi jaan-pehchaan ki dukaan par 15 minute dikha kar setup offer karein.',
    ],
    firstCustomer: 'Kiryana, mobile accessories aur medical stores jo abhi register par hisaab rakhte hain.',
    unitLabel: 'sheet setup',
    defaultRate: 4_000,
    defaultUnitsPerMonth: 2,
    assumptions: 'Ek setup ~3 ghante + 1 follow-up visit.',
  },
  {
    id: 'web-landing',
    skills: ['web'],
    title: 'Clinic / tutor ke liye 1-page site (HTML)',
    needsLaptop: true,
    minHoursPerWeek: 6,
    startCost: 0,
    thisWeek: [
      'Ek clinic ya tutor ka demo page banayein: timings, location map, WhatsApp button.',
      'GitHub Pages par free live karke link bhejein.',
    ],
    firstCustomer: 'Google Maps par clinics/tutors jinki listing hai lekin website nahi.',
    unitLabel: 'website',
    defaultRate: 12_000,
    defaultUnitsPerMonth: 1,
    assumptions: 'Ek page, 8–12 ghante; domain client ka.',
  },
];

/** Best one or two ideas for the profile. Empty when no skill is chosen. */
export function suggestIdeas(p: SideProfile, limit = 2): Idea[] {
  if (p.skills.length === 0) return [];
  const hasLaptop = p.device !== 'phone';
  return IDEAS.map((idea) => {
    const skillHits = idea.skills.filter((s) => p.skills.includes(s)).length;
    if (skillHits === 0) return null;
    if (idea.needsLaptop && !hasLaptop) return null;
    if (idea.startCost > p.budget) return null;
    const hoursOk = p.hoursPerWeek >= idea.minHoursPerWeek;
    const score = skillHits * 10 + (hoursOk ? 5 : 0) - idea.minHoursPerWeek * 0.1;
    return { idea, score };
  })
    .filter((x): x is { idea: Idea; score: number } => x !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.idea);
}

/** Monthly estimate = rate × units; both are the user's assumptions. */
export function monthlyEstimate(rate: number, unitsPerMonth: number): number {
  return Math.max(0, Math.round(rate)) * Math.max(0, Math.round(unitsPerMonth));
}
