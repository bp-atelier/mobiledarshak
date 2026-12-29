import type { HolidayScope } from '../types';

export interface StateOrUTEntry {
  code: string;
  shortCode: string;
  nameEn: string;
  nameHi: string;
  type: 'state' | 'ut';
  capitalEn: string;
  capitalHi: string;
}

export const FESTIVAL_ARTWORK_KEYS = [
  'diwali',
  'holi',
  'sankranti',
  'navratri',
  'ganesh',
  'janmashtami',
  'shivratri',
  'rakhi',
  'eid',
  'republic',
  'independence',
  'dussehra',
  'chhath',
  'onam',
  'pongal',
  'ugadi',
  'gurunanak',
  'christmas',
  'buddha',
  'mahavir',
] as const;

export type FestivalArtworkKey = (typeof FESTIVAL_ARTWORK_KEYS)[number];

export interface FixedHolidayRule {
  id: string;
  month: number; // 1-12
  day: number; // 1-31
  nameEn: string;
  nameHi: string;
  scope: HolidayScope;
  states?: string[];
  isBankHoliday?: boolean;
  isGazetted?: boolean;
  isFormationDay?: boolean;
  artworkKey?: FestivalArtworkKey;
  descriptionEn?: string;
  descriptionHi?: string;
}

export interface LunarFestivalStateRule {
  id: string;
  nameEn: string;
  nameHi: string;
  isPanIndia: boolean;
  states: string[];
  bankHolidayStates: string[];
  artworkKey?: FestivalArtworkKey;
  calendarSystem:
    | 'hindu'
    | 'solar'
    | 'sikh'
    | 'jain'
    | 'buddhist'
    | 'tibetan'
    | 'christian'
    | 'regional';
  descriptionEn?: string;
  descriptionHi?: string;
}

export interface IslamicHolidayRule {
  id: string;
  hijriMonth: number; // 1-12
  hijriDay: number; // 1-30
  nameEn: string;
  nameHi: string;
  scope: HolidayScope;
  isBankHoliday: boolean;
  isPanIndia: boolean;
  states: string[];
  artworkKey: FestivalArtworkKey;
  descriptionEn: string;
  descriptionHi: string;
}

/**
 * Complete list of all 28 Indian States and 8 Union Territories (36 total).
 * Note: IN-DN represents the merged UT of Dadra & Nagar Haveli and Daman & Diu.
 */
export const INDIAN_STATES_AND_UTS: StateOrUTEntry[] = [
  // 28 States
  { code: 'IN-AP', shortCode: 'AP', nameEn: 'Andhra Pradesh', nameHi: 'आंध्र प्रदेश', type: 'state', capitalEn: 'Amaravati', capitalHi: 'अमरावती' },
  { code: 'IN-AR', shortCode: 'AR', nameEn: 'Arunachal Pradesh', nameHi: 'अरुणाचल प्रदेश', type: 'state', capitalEn: 'Itanagar', capitalHi: 'ईटानगर' },
  { code: 'IN-AS', shortCode: 'AS', nameEn: 'Assam', nameHi: 'असम', type: 'state', capitalEn: 'Dispur', capitalHi: 'दिसपुर' },
  { code: 'IN-BR', shortCode: 'BR', nameEn: 'Bihar', nameHi: 'बिहार', type: 'state', capitalEn: 'Patna', capitalHi: 'पटना' },
  { code: 'IN-CG', shortCode: 'CG', nameEn: 'Chhattisgarh', nameHi: 'छत्तीसगढ़', type: 'state', capitalEn: 'Raipur', capitalHi: 'रायपुर' },
  { code: 'IN-GA', shortCode: 'GA', nameEn: 'Goa', nameHi: 'गोवा', type: 'state', capitalEn: 'Panaji', capitalHi: 'पणजी' },
  { code: 'IN-GJ', shortCode: 'GJ', nameEn: 'Gujarat', nameHi: 'गुजरात', type: 'state', capitalEn: 'Gandhinagar', capitalHi: 'गांधीनगर' },
  { code: 'IN-HR', shortCode: 'HR', nameEn: 'Haryana', nameHi: 'हरियाणा', type: 'state', capitalEn: 'Chandigarh', capitalHi: 'चंडीगढ़' },
  { code: 'IN-HP', shortCode: 'HP', nameEn: 'Himachal Pradesh', nameHi: 'हिमाचल प्रदेश', type: 'state', capitalEn: 'Shimla', capitalHi: 'शिमला' },
  { code: 'IN-JH', shortCode: 'JH', nameEn: 'Jharkhand', nameHi: 'झारखंड', type: 'state', capitalEn: 'Ranchi', capitalHi: 'रांची' },
  { code: 'IN-KA', shortCode: 'KA', nameEn: 'Karnataka', nameHi: 'कर्नाटक', type: 'state', capitalEn: 'Bengaluru', capitalHi: 'बेंगलुरु' },
  { code: 'IN-KL', shortCode: 'KL', nameEn: 'Kerala', nameHi: 'केरल', type: 'state', capitalEn: 'Thiruvananthapuram', capitalHi: 'तिरुवनंतपुरम' },
  { code: 'IN-MP', shortCode: 'MP', nameEn: 'Madhya Pradesh', nameHi: 'मध्य प्रदेश', type: 'state', capitalEn: 'Bhopal', capitalHi: 'भोपाल' },
  { code: 'IN-MH', shortCode: 'MH', nameEn: 'Maharashtra', nameHi: 'महाराष्ट्र', type: 'state', capitalEn: 'Mumbai', capitalHi: 'मुंबई' },
  { code: 'IN-MN', shortCode: 'MN', nameEn: 'Manipur', nameHi: 'मणिपुर', type: 'state', capitalEn: 'Imphal', capitalHi: 'इम्फाल' },
  { code: 'IN-ML', shortCode: 'ML', nameEn: 'Meghalaya', nameHi: 'मेघालय', type: 'state', capitalEn: 'Shillong', capitalHi: 'शिलांग' },
  { code: 'IN-MZ', shortCode: 'MZ', nameEn: 'Mizoram', nameHi: 'मिजोरम', type: 'state', capitalEn: 'Aizawl', capitalHi: 'आइजोल' },
  { code: 'IN-NL', shortCode: 'NL', nameEn: 'Nagaland', nameHi: 'नागालैंड', type: 'state', capitalEn: 'Kohima', capitalHi: 'कोहिमा' },
  { code: 'IN-OD', shortCode: 'OD', nameEn: 'Odisha', nameHi: 'ओडिशा', type: 'state', capitalEn: 'Bhubaneswar', capitalHi: 'भुवनेश्वर' },
  { code: 'IN-PB', shortCode: 'PB', nameEn: 'Punjab', nameHi: 'पंजाब', type: 'state', capitalEn: 'Chandigarh', capitalHi: 'चंडीगढ़' },
  { code: 'IN-RJ', shortCode: 'RJ', nameEn: 'Rajasthan', nameHi: 'राजस्थान', type: 'state', capitalEn: 'Jaipur', capitalHi: 'जयपुर' },
  { code: 'IN-SK', shortCode: 'SK', nameEn: 'Sikkim', nameHi: 'सिक्किम', type: 'state', capitalEn: 'Gangtok', capitalHi: 'गंगटोक' },
  { code: 'IN-TN', shortCode: 'TN', nameEn: 'Tamil Nadu', nameHi: 'तमिलनाडु', type: 'state', capitalEn: 'Chennai', capitalHi: 'चेन्नई' },
  { code: 'IN-TS', shortCode: 'TS', nameEn: 'Telangana', nameHi: 'तेलंगाना', type: 'state', capitalEn: 'Hyderabad', capitalHi: 'हैदराबाद' },
  { code: 'IN-TR', shortCode: 'TR', nameEn: 'Tripura', nameHi: 'त्रिपुरा', type: 'state', capitalEn: 'Agartala', capitalHi: 'अगरतला' },
  { code: 'IN-UP', shortCode: 'UP', nameEn: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', type: 'state', capitalEn: 'Lucknow', capitalHi: 'लखनऊ' },
  { code: 'IN-UK', shortCode: 'UK', nameEn: 'Uttarakhand', nameHi: 'उत्तराखंड', type: 'state', capitalEn: 'Dehradun', capitalHi: 'देहरादून' },
  { code: 'IN-WB', shortCode: 'WB', nameEn: 'West Bengal', nameHi: 'पश्चिम बंगाल', type: 'state', capitalEn: 'Kolkata', capitalHi: 'कोलकाता' },

  // 8 Union Territories
  { code: 'IN-AN', shortCode: 'AN', nameEn: 'Andaman and Nicobar Islands', nameHi: 'अंडमान और निकोबार द्वीप समूह', type: 'ut', capitalEn: 'Sri Vijaya Puram', capitalHi: 'श्री विजय पुरम' },
  { code: 'IN-CH', shortCode: 'CH', nameEn: 'Chandigarh', nameHi: 'चंडीगढ़', type: 'ut', capitalEn: 'Chandigarh', capitalHi: 'चंडीगढ़' },
  { code: 'IN-DN', shortCode: 'DN', nameEn: 'Dadra & Nagar Haveli and Daman & Diu', nameHi: 'दादरा और नगर हवेली तथा दमन और दीव', type: 'ut', capitalEn: 'Daman', capitalHi: 'दमन' },
  { code: 'IN-DL', shortCode: 'DL', nameEn: 'Delhi', nameHi: 'दिल्ली', type: 'ut', capitalEn: 'New Delhi', capitalHi: 'नई दिल्ली' },
  { code: 'IN-JK', shortCode: 'JK', nameEn: 'Jammu and Kashmir', nameHi: 'जम्मू और कश्मीर', type: 'ut', capitalEn: 'Srinagar / Jammu', capitalHi: 'श्रीनगर / जम्मू' },
  { code: 'IN-LA', shortCode: 'LA', nameEn: 'Ladakh', nameHi: 'लद्दाख', type: 'ut', capitalEn: 'Leh', capitalHi: 'लेह' },
  { code: 'IN-LD', shortCode: 'LD', nameEn: 'Lakshadweep', nameHi: 'लक्षद्वीप', type: 'ut', capitalEn: 'Kavaratti', capitalHi: 'कवरत्ती' },
  { code: 'IN-PY', shortCode: 'PY', nameEn: 'Puducherry', nameHi: 'पुडुचेरी', type: 'ut', capitalEn: 'Puducherry', capitalHi: 'पुडुचेरी' },
];

export const ALL_STATE_CODES: readonly string[] = INDIAN_STATES_AND_UTS.map((s) => s.code);

export const STATES_BY_CODE: Readonly<Record<string, StateOrUTEntry>> = Object.fromEntries(
  INDIAN_STATES_AND_UTS.map((entry) => [entry.code, entry]),
);

export function getStateByCode(code: string): StateOrUTEntry | undefined {
  return STATES_BY_CODE[code];
}

/**
 * Fixed-date national holidays observed across India.
 */
export const FIXED_NATIONAL_HOLIDAYS: FixedHolidayRule[] = [
  {
    id: 'republic_day',
    month: 1,
    day: 26,
    nameEn: 'Republic Day',
    nameHi: 'गणतंत्र दिवस',
    scope: 'national',
    isBankHoliday: true,
    isGazetted: true,
    artworkKey: 'republic',
    descriptionEn: 'National holiday celebrating the adoption of the Constitution of India in 1950.',
    descriptionHi: 'सन् 1950 में भारत के संविधान को लागू करने के उपलक्ष्य में राष्ट्रीय अवकाश।',
  },
  {
    id: 'ambedkar_jayanti',
    month: 4,
    day: 14,
    nameEn: 'Ambedkar Jayanti',
    nameHi: 'डॉ. भीमराव आंबेडकर जयंती',
    scope: 'national',
    isBankHoliday: true,
    isGazetted: true,
    descriptionEn: 'Birth anniversary of Bharat Ratna Dr. B.R. Ambedkar, architect of the Indian Constitution.',
    descriptionHi: 'भारतीय संविधान के निर्माता भारत रत्न डॉ. भीमराव आंबेडकर की जयंती।',
  },
  {
    id: 'independence_day',
    month: 8,
    day: 15,
    nameEn: 'Independence Day',
    nameHi: 'स्वतंत्रता दिवस',
    scope: 'national',
    isBankHoliday: true,
    isGazetted: true,
    artworkKey: 'independence',
    descriptionEn: 'National holiday commemorating India’s independence on 15 August 1947.',
    descriptionHi: '15 अगस्त 1947 को भारत की आज़ादी के उपलक्ष्य में राष्ट्रीय अवकाश।',
  },
  {
    id: 'gandhi_jayanti',
    month: 10,
    day: 2,
    nameEn: 'Gandhi Jayanti',
    nameHi: 'गांधी जयंती',
    scope: 'national',
    isBankHoliday: true,
    isGazetted: true,
    descriptionEn: 'National holiday marking the birth anniversary of Mahatma Gandhi and International Day of Non-Violence.',
    descriptionHi: 'राष्ट्रपिता महात्मा गांधी की जयंती और अंतरराष्ट्रीय अहिंसा दिवस पर राष्ट्रीय अवकाश।',
  },
  {
    id: 'christmas',
    month: 12,
    day: 25,
    nameEn: 'Christmas Day',
    nameHi: 'क्रिसमस',
    scope: 'national',
    isBankHoliday: true,
    isGazetted: true,
    artworkKey: 'christmas',
    descriptionEn: 'All-India gazetted holiday celebrating the birth of Jesus Christ.',
    descriptionHi: 'ईसा मसीह के जन्मदिन के उपलक्ष्य में अखिल भारतीय राजपत्रित अवकाश।',
  },
  {
    id: 'makar_sankranti_fixed',
    month: 1,
    day: 14,
    nameEn: 'Makar Sankranti',
    nameHi: 'मकर संक्रांति',
    scope: 'national',
    isBankHoliday: false,
    isGazetted: false,
    artworkKey: 'sankranti',
    descriptionEn: 'Solar harvest festival marking the Sun’s transit into Makara (Capricorn).',
    descriptionHi: 'सूर्य के मकर राशि में प्रवेश पर मनाया जाने वाला प्रमुख पर्व (तिथि अनुसार 14 या 15 जनवरी)।',
  },
];

/**
 * Fixed-date international and civic observances (non-gazetted unless separately declared).
 */
export const FIXED_INTERNATIONAL_OBSERVANCES: FixedHolidayRule[] = [
  { id: 'new_year_day', month: 1, day: 1, nameEn: "New Year's Day", nameHi: 'नव वर्ष दिवस', scope: 'international', isBankHoliday: false },
  { id: 'national_youth_day', month: 1, day: 12, nameEn: 'National Youth Day', nameHi: 'राष्ट्रीय युवा दिवस', scope: 'international', isBankHoliday: false, descriptionEn: 'Birth anniversary of Swami Vivekananda.', descriptionHi: 'स्वामी विवेकानंद की जयंती।' },
  { id: 'army_day', month: 1, day: 15, nameEn: 'Indian Army Day', nameHi: 'भारतीय थल सेना दिवस', scope: 'international', isBankHoliday: false },
  { id: 'parakram_diwas', month: 1, day: 23, nameEn: 'Parakram Diwas (Netaji Jayanti)', nameHi: 'पराक्रम दिवस (नेताजी जयंती)', scope: 'international', isBankHoliday: false },
  { id: 'national_girl_child_day', month: 1, day: 24, nameEn: 'National Girl Child Day', nameHi: 'राष्ट्रीय बालिका दिवस', scope: 'international', isBankHoliday: false },
  { id: 'national_voters_day', month: 1, day: 25, nameEn: "National Voters' Day", nameHi: 'राष्ट्रीय मतदाता दिवस', scope: 'international', isBankHoliday: false },
  { id: 'martyrs_day', month: 1, day: 30, nameEn: "Martyrs' Day (Shaheed Diwas)", nameHi: 'शहीद दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_cancer_day', month: 2, day: 4, nameEn: 'World Cancer Day', nameHi: 'विश्व कैंसर दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_radio_day', month: 2, day: 13, nameEn: 'World Radio Day', nameHi: 'विश्व रेडियो दिवस', scope: 'international', isBankHoliday: false },
  { id: 'national_science_day', month: 2, day: 28, nameEn: 'National Science Day', nameHi: 'राष्ट्रीय विज्ञान दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_wildlife_day', month: 3, day: 3, nameEn: 'World Wildlife Day', nameHi: 'विश्व वन्यजीव दिवस', scope: 'international', isBankHoliday: false },
  { id: 'womens_day', month: 3, day: 8, nameEn: "International Women's Day", nameHi: 'अंतरराष्ट्रीय महिला दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_happiness_day', month: 3, day: 20, nameEn: 'International Day of Happiness', nameHi: 'अंतरराष्ट्रीय प्रसन्नता दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_forestry_day', month: 3, day: 21, nameEn: 'World Forestry Day', nameHi: 'विश्व वानिकी दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_water_day', month: 3, day: 22, nameEn: 'World Water Day', nameHi: 'विश्व जल दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_health_day', month: 4, day: 7, nameEn: 'World Health Day', nameHi: 'विश्व स्वास्थ्य दिवस', scope: 'international', isBankHoliday: false },
  { id: 'earth_day', month: 4, day: 22, nameEn: 'Earth Day', nameHi: 'पृथ्वी दिवस', scope: 'international', isBankHoliday: false },
  { id: 'labour_day', month: 5, day: 1, nameEn: 'International Labour Day', nameHi: 'अंतरराष्ट्रीय श्रमिक दिवस', scope: 'international', isBankHoliday: false },
  { id: 'national_tech_day', month: 5, day: 11, nameEn: 'National Technology Day', nameHi: 'राष्ट्रीय प्रौद्योगिकी दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_no_tobacco_day', month: 5, day: 31, nameEn: 'World No Tobacco Day', nameHi: 'विश्व तंबाकू निषेध दिवस', scope: 'international', isBankHoliday: false },
  { id: 'environment_day', month: 6, day: 5, nameEn: 'World Environment Day', nameHi: 'विश्व पर्यावरण दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_oceans_day', month: 6, day: 8, nameEn: 'World Oceans Day', nameHi: 'विश्व महासागर दिवस', scope: 'international', isBankHoliday: false },
  { id: 'blood_donor_day', month: 6, day: 14, nameEn: 'World Blood Donor Day', nameHi: 'विश्व रक्तदाता दिवस', scope: 'international', isBankHoliday: false },
  { id: 'yoga_day', month: 6, day: 21, nameEn: 'International Yoga Day', nameHi: 'अंतरराष्ट्रीय योग दिवस', scope: 'international', isBankHoliday: false },
  { id: 'doctors_day', month: 7, day: 1, nameEn: "National Doctors' Day", nameHi: 'राष्ट्रीय चिकित्सक दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_population_day', month: 7, day: 11, nameEn: 'World Population Day', nameHi: 'विश्व जनसंख्या दिवस', scope: 'international', isBankHoliday: false },
  { id: 'intl_youth_day', month: 8, day: 12, nameEn: 'International Youth Day', nameHi: 'अंतरराष्ट्रीय युवा दिवस', scope: 'international', isBankHoliday: false },
  { id: 'national_sports_day', month: 8, day: 29, nameEn: 'National Sports Day', nameHi: 'राष्ट्रीय खेल दिवस', scope: 'international', isBankHoliday: false },
  { id: 'teachers_day', month: 9, day: 5, nameEn: "Teachers' Day", nameHi: 'शिक्षक दिवस', scope: 'international', isBankHoliday: false, descriptionEn: 'Birth anniversary of Dr. Sarvepalli Radhakrishnan.', descriptionHi: 'डॉ. सर्वपल्ली राधाकृष्णन की जयंती।' },
  { id: 'literacy_day', month: 9, day: 8, nameEn: 'International Literacy Day', nameHi: 'अंतरराष्ट्रीय साक्षरता दिवस', scope: 'international', isBankHoliday: false },
  { id: 'hindi_diwas', month: 9, day: 14, nameEn: 'Hindi Diwas', nameHi: 'हिन्दी दिवस', scope: 'international', isBankHoliday: false },
  { id: 'engineers_day', month: 9, day: 15, nameEn: "Engineers' Day", nameHi: 'अभियंता दिवस', scope: 'international', isBankHoliday: false },
  { id: 'ozone_day', month: 9, day: 16, nameEn: 'World Ozone Day', nameHi: 'विश्व ओज़ोन दिवस', scope: 'international', isBankHoliday: false },
  { id: 'tourism_day', month: 9, day: 27, nameEn: 'World Tourism Day', nameHi: 'विश्व पर्यटन दिवस', scope: 'international', isBankHoliday: false },
  { id: 'mental_health_day', month: 10, day: 10, nameEn: 'World Mental Health Day', nameHi: 'विश्व मानसिक स्वास्थ्य दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_food_day', month: 10, day: 16, nameEn: 'World Food Day', nameHi: 'विश्व खाद्य दिवस', scope: 'international', isBankHoliday: false },
  { id: 'un_day', month: 10, day: 24, nameEn: 'United Nations Day', nameHi: 'संयुक्त राष्ट्र दिवस', scope: 'international', isBankHoliday: false },
  { id: 'unity_day', month: 10, day: 31, nameEn: 'National Unity Day', nameHi: 'राष्ट्रीय एकता दिवस', scope: 'international', isBankHoliday: false, descriptionEn: 'Birth anniversary of Sardar Vallabhbhai Patel.', descriptionHi: 'सरदार वल्लभभाई पटेल की जयंती।' },
  { id: 'childrens_day', month: 11, day: 14, nameEn: "Children's Day", nameHi: 'बाल दिवस', scope: 'international', isBankHoliday: false, descriptionEn: 'Birth anniversary of Pandit Jawaharlal Nehru.', descriptionHi: 'पंडित जवाहरलाल नेहरू की जयंती।' },
  { id: 'constitution_day', month: 11, day: 26, nameEn: 'Constitution Day', nameHi: 'संविधान दिवस', scope: 'international', isBankHoliday: false },
  { id: 'world_aids_day', month: 12, day: 1, nameEn: 'World AIDS Day', nameHi: 'विश्व एड्स दिवस', scope: 'international', isBankHoliday: false },
  { id: 'navy_day', month: 12, day: 4, nameEn: 'Indian Navy Day', nameHi: 'भारतीय नौसेना दिवस', scope: 'international', isBankHoliday: false },
  { id: 'human_rights_day', month: 12, day: 10, nameEn: 'Human Rights Day', nameHi: 'मानवाधिकार दिवस', scope: 'international', isBankHoliday: false },
  { id: 'mathematics_day', month: 12, day: 22, nameEn: 'National Mathematics Day', nameHi: 'राष्ट्रीय गणित दिवस', scope: 'international', isBankHoliday: false },
  { id: 'kisan_diwas', month: 12, day: 23, nameEn: 'Kisan Diwas', nameHi: 'किसान दिवस', scope: 'international', isBankHoliday: false },
  { id: 'consumer_day', month: 12, day: 24, nameEn: 'National Consumer Day', nameHi: 'राष्ट्रीय उपभोक्ता दिवस', scope: 'international', isBankHoliday: false },
];

/**
 * Fixed-date state/UT formation days, liberation days, and solar/civil holidays across ALL 36 States & UTs.
 */
export const FIXED_STATE_HOLIDAYS: FixedHolidayRule[] = [
  // January
  { id: 'magh_bihu_as', month: 1, day: 14, nameEn: 'Magh Bihu (Bhogali Bihu)', nameHi: 'माघ बिहू (भोगाली बिहू)', scope: 'state', states: ['IN-AS'], isBankHoliday: true, artworkKey: 'sankranti' },
  { id: 'pongal_tn', month: 1, day: 14, nameEn: 'Thai Pongal', nameHi: 'थाई पोंगल', scope: 'state', states: ['IN-TN', 'IN-PY'], isBankHoliday: true, artworkKey: 'pongal' },
  { id: 'uttarayan_gj', month: 1, day: 14, nameEn: 'Uttarayan / Makar Sankranti', nameHi: 'उत्तरायण / मकर संक्रांति', scope: 'state', states: ['IN-GJ', 'IN-KA', 'IN-RJ', 'IN-AP', 'IN-TS', 'IN-UP', 'IN-UK', 'IN-BR', 'IN-JH', 'IN-OD'], isBankHoliday: true, artworkKey: 'sankranti' },
  { id: 'thiruvalluvar_day', month: 1, day: 15, nameEn: 'Thiruvalluvar Day', nameHi: 'तिरुवल्लुवर दिवस', scope: 'state', states: ['IN-TN', 'IN-PY'], isBankHoliday: true, artworkKey: 'pongal' },
  { id: 'kanuma_ap', month: 1, day: 15, nameEn: 'Kanuma Festival', nameHi: 'कनुमा पर्व', scope: 'state', states: ['IN-AP', 'IN-TS'], isBankHoliday: true, artworkKey: 'sankranti' },
  { id: 'manipur_day', month: 1, day: 21, nameEn: 'Manipur Statehood Day', nameHi: 'मणिपुर स्थापना दिवस', scope: 'state', states: ['IN-MN'], isBankHoliday: true, isFormationDay: true },
  { id: 'meghalaya_day', month: 1, day: 21, nameEn: 'Meghalaya Statehood Day', nameHi: 'मेघालय स्थापना दिवस', scope: 'state', states: ['IN-ML'], isBankHoliday: false, isFormationDay: true },
  { id: 'tripura_day', month: 1, day: 21, nameEn: 'Tripura Statehood Day', nameHi: 'त्रिपुरा स्थापना दिवस', scope: 'state', states: ['IN-TR'], isBankHoliday: false, isFormationDay: true },
  { id: 'netaji_jayanti_state', month: 1, day: 23, nameEn: 'Netaji Subhas Chandra Bose Jayanti', nameHi: 'नेताजी सुभाष चंद्र बोस जयंती', scope: 'state', states: ['IN-WB', 'IN-OD', 'IN-TR', 'IN-AS', 'IN-AN'], isBankHoliday: true },
  { id: 'up_diwas', month: 1, day: 24, nameEn: 'Uttar Pradesh Diwas', nameHi: 'उत्तर प्रदेश दिवस', scope: 'state', states: ['IN-UP'], isBankHoliday: false, isFormationDay: true },
  { id: 'hp_statehood_day', month: 1, day: 25, nameEn: 'Himachal Pradesh Statehood Day', nameHi: 'हिमाचल प्रदेश राज्यत्व दिवस', scope: 'state', states: ['IN-HP'], isBankHoliday: true, isFormationDay: true },
  { id: 'dnhdd_merger_day', month: 1, day: 26, nameEn: 'DNH & DD Formation Day', nameHi: 'दादरा-नगर हवेली व दमन-दीव गठन दिवस', scope: 'state', states: ['IN-DN'], isBankHoliday: false, isFormationDay: true },

  // February
  { id: 'arunachal_day', month: 2, day: 20, nameEn: 'Arunachal Pradesh Statehood Day', nameHi: 'अरुणाचल प्रदेश स्थापना दिवस', scope: 'state', states: ['IN-AR'], isBankHoliday: true, isFormationDay: true },
  { id: 'mizoram_day', month: 2, day: 20, nameEn: 'Mizoram Statehood Day', nameHi: 'मिजोरम स्थापना दिवस', scope: 'state', states: ['IN-MZ'], isBankHoliday: true, isFormationDay: true },

  // March
  { id: 'bihar_diwas', month: 3, day: 22, nameEn: 'Bihar Diwas', nameHi: 'बिहार दिवस', scope: 'state', states: ['IN-BR'], isBankHoliday: true, isFormationDay: true },
  { id: 'rajasthan_diwas', month: 3, day: 30, nameEn: 'Rajasthan Diwas', nameHi: 'राजस्थान दिवस', scope: 'state', states: ['IN-RJ'], isBankHoliday: false, isFormationDay: true },

  // April
  { id: 'utkal_divas', month: 4, day: 1, nameEn: 'Utkal Divas (Odisha Day)', nameHi: 'उत्कल दिवस (ओडिशा दिवस)', scope: 'state', states: ['IN-OD'], isBankHoliday: true, isFormationDay: true },
  { id: 'vaisakhi_pb', month: 4, day: 13, nameEn: 'Vaisakhi (Baisakhi)', nameHi: 'वैसाखी (बैसाखी)', scope: 'state', states: ['IN-PB', 'IN-HR', 'IN-CH', 'IN-DL', 'IN-JK'], isBankHoliday: true, artworkKey: 'sankranti' },
  { id: 'puthandu_tn', month: 4, day: 14, nameEn: 'Puthandu (Tamil New Year)', nameHi: 'पुथंडु (तमिल नव वर्ष)', scope: 'state', states: ['IN-TN', 'IN-PY'], isBankHoliday: true, artworkKey: 'ugadi' },
  { id: 'vishu_kl', month: 4, day: 14, nameEn: 'Vishu', nameHi: 'विशु', scope: 'state', states: ['IN-KL', 'IN-PY'], isBankHoliday: true, artworkKey: 'onam' },
  { id: 'pana_sankranti_od', month: 4, day: 14, nameEn: 'Maha Vishuba (Pana) Sankranti', nameHi: 'महा विषुव (पना) संक्रांति', scope: 'state', states: ['IN-OD'], isBankHoliday: true, artworkKey: 'sankranti' },
  { id: 'bohag_bihu_as', month: 4, day: 14, nameEn: 'Bohag Bihu (Rongali Bihu)', nameHi: 'बोहाग बिहू (रोंगाली बिहू)', scope: 'state', states: ['IN-AS'], isBankHoliday: true, artworkKey: 'sankranti' },
  { id: 'pohela_boishakh', month: 4, day: 15, nameEn: 'Pohela Boishakh (Bengali New Year)', nameHi: 'पोहेला बोइशाख (बंगाली नव वर्ष)', scope: 'state', states: ['IN-WB', 'IN-TR'], isBankHoliday: true, artworkKey: 'ugadi' },
  { id: 'himachal_day', month: 4, day: 15, nameEn: 'Himachal Day', nameHi: 'हिमाचल दिवस', scope: 'state', states: ['IN-HP'], isBankHoliday: true, isFormationDay: true },

  // May
  { id: 'maharashtra_day', month: 5, day: 1, nameEn: 'Maharashtra Day', nameHi: 'महाराष्ट्र दिवस', scope: 'state', states: ['IN-MH'], isBankHoliday: true, isFormationDay: true },
  { id: 'gujarat_day', month: 5, day: 1, nameEn: 'Gujarat Day', nameHi: 'गुजरात स्थापना दिवस', scope: 'state', states: ['IN-GJ'], isBankHoliday: true, isFormationDay: true },
  { id: 'may_day_states', month: 5, day: 1, nameEn: 'May Day (Labour Day)', nameHi: 'मई दिवस (श्रमिक दिवस)', scope: 'bank', states: ['IN-KA', 'IN-KL', 'IN-TN', 'IN-TS', 'IN-AP', 'IN-WB', 'IN-AS', 'IN-BR', 'IN-GA', 'IN-JH', 'IN-MN', 'IN-PY', 'IN-TR'], isBankHoliday: true },
  { id: 'rabindra_jayanti', month: 5, day: 9, nameEn: 'Rabindra Jayanti', nameHi: 'रवीन्द्र जयंती', scope: 'state', states: ['IN-WB', 'IN-TR'], isBankHoliday: true },
  { id: 'sikkim_day', month: 5, day: 16, nameEn: 'Sikkim State Day', nameHi: 'सिक्किम स्थापना दिवस', scope: 'state', states: ['IN-SK'], isBankHoliday: true, isFormationDay: true },
  { id: 'goa_statehood_day', month: 5, day: 30, nameEn: 'Goa Statehood Day', nameHi: 'गोवा राज्यत्व दिवस', scope: 'state', states: ['IN-GA'], isBankHoliday: false, isFormationDay: true },

  // June
  { id: 'telangana_day', month: 6, day: 2, nameEn: 'Telangana Formation Day', nameHi: 'तेलंगाना स्थापना दिवस', scope: 'state', states: ['IN-TS'], isBankHoliday: true, isFormationDay: true },
  { id: 'raja_parba_od', month: 6, day: 15, nameEn: 'Raja Parba', nameHi: 'रज पर्व', scope: 'state', states: ['IN-OD'], isBankHoliday: true },
  { id: 'remna_ni_mz', month: 6, day: 30, nameEn: 'Remna Ni (Peace Accord Day)', nameHi: 'रेमना नी (शांति समझौता दिवस)', scope: 'state', states: ['IN-MZ'], isBankHoliday: true },

  // August
  { id: 'dnh_liberation', month: 8, day: 2, nameEn: 'Dadra & Nagar Haveli Liberation Day', nameHi: 'दादरा और नगर हवेली मुक्ति दिवस', scope: 'state', states: ['IN-DN'], isBankHoliday: true, isFormationDay: true },
  { id: 'manipur_patriots_day', month: 8, day: 13, nameEn: "Patriots' Day (Manipur)", nameHi: 'देशभक्त दिवस (मणिपुर)', scope: 'state', states: ['IN-MN'], isBankHoliday: true },
  { id: 'puducherry_de_jure', month: 8, day: 16, nameEn: 'De Jure Transfer Day', nameHi: 'पुडुचेरी विलय दिवस (डी ज्योर)', scope: 'state', states: ['IN-PY'], isBankHoliday: true },

  // September
  { id: 'hari_singh_jayanti', month: 9, day: 23, nameEn: 'Maharaja Hari Singh Jayanti', nameHi: 'महाराजा हरि सिंह जयंती', scope: 'state', states: ['IN-JK'], isBankHoliday: true },

  // October
  { id: 'jk_accession_day', month: 10, day: 26, nameEn: 'Accession Day (J&K)', nameHi: 'विलय दिवस (जम्मू-कश्मीर)', scope: 'state', states: ['IN-JK'], isBankHoliday: true },
  { id: 'jk_ut_day', month: 10, day: 31, nameEn: 'Jammu & Kashmir UT Day', nameHi: 'जम्मू और कश्मीर केंद्रशासित प्रदेश दिवस', scope: 'state', states: ['IN-JK'], isBankHoliday: false, isFormationDay: true },
  { id: 'ladakh_ut_day', month: 10, day: 31, nameEn: 'Ladakh UT Foundation Day', nameHi: 'लद्दाख केंद्रशासित प्रदेश स्थापना दिवस', scope: 'state', states: ['IN-LA'], isBankHoliday: false, isFormationDay: true },
  { id: 'patel_jayanti_gj', month: 10, day: 31, nameEn: 'Sardar Vallabhbhai Patel Jayanti', nameHi: 'सरदार वल्लभभाई पटेल जयंती', scope: 'state', states: ['IN-GJ'], isBankHoliday: true },

  // November
  { id: 'karnataka_rajyotsava', month: 11, day: 1, nameEn: 'Karnataka Rajyotsava', nameHi: 'कर्नाटक राज्योत्सव', scope: 'state', states: ['IN-KA'], isBankHoliday: true, isFormationDay: true },
  { id: 'kerala_piravi', month: 11, day: 1, nameEn: 'Kerala Piravi', nameHi: 'केरल पिरवी (स्थापना दिवस)', scope: 'state', states: ['IN-KL'], isBankHoliday: false, isFormationDay: true },
  { id: 'ap_formation_day', month: 11, day: 1, nameEn: 'Andhra Pradesh Formation Day', nameHi: 'आंध्र प्रदेश स्थापना दिवस', scope: 'state', states: ['IN-AP'], isBankHoliday: false, isFormationDay: true },
  { id: 'haryana_day', month: 11, day: 1, nameEn: 'Haryana Day', nameHi: 'हरियाणा दिवस', scope: 'state', states: ['IN-HR'], isBankHoliday: true, isFormationDay: true },
  { id: 'punjab_day', month: 11, day: 1, nameEn: 'Punjab Day', nameHi: 'पंजाब दिवस', scope: 'state', states: ['IN-PB'], isBankHoliday: false, isFormationDay: true },
  { id: 'mp_formation_day', month: 11, day: 1, nameEn: 'Madhya Pradesh Foundation Day', nameHi: 'मध्य प्रदेश स्थापना दिवस', scope: 'state', states: ['IN-MP'], isBankHoliday: false, isFormationDay: true },
  { id: 'cg_formation_day', month: 11, day: 1, nameEn: 'Chhattisgarh Rajyotsava', nameHi: 'छत्तीसगढ़ राज्योत्सव', scope: 'state', states: ['IN-CG'], isBankHoliday: false, isFormationDay: true },
  { id: 'puducherry_liberation', month: 11, day: 1, nameEn: 'Puducherry Liberation Day', nameHi: 'पुडुचेरी मुक्ति दिवस', scope: 'state', states: ['IN-PY'], isBankHoliday: true, isFormationDay: true },
  { id: 'an_formation_day', month: 11, day: 1, nameEn: 'A&N Islands Formation Day', nameHi: 'अंडमान और निकोबार स्थापना दिवस', scope: 'state', states: ['IN-AN'], isBankHoliday: false, isFormationDay: true },
  { id: 'chandigarh_day', month: 11, day: 1, nameEn: 'Chandigarh UT Formation Day', nameHi: 'चंडीगढ़ स्थापना दिवस', scope: 'state', states: ['IN-CH'], isBankHoliday: false, isFormationDay: true },
  { id: 'delhi_day', month: 11, day: 1, nameEn: 'Delhi Formation Day', nameHi: 'दिल्ली स्थापना दिवस', scope: 'state', states: ['IN-DL'], isBankHoliday: false, isFormationDay: true },
  { id: 'lakshadweep_day', month: 11, day: 1, nameEn: 'Lakshadweep Formation Day', nameHi: 'लक्षद्वीप स्थापना दिवस', scope: 'state', states: ['IN-LD'], isBankHoliday: true, isFormationDay: true },
  { id: 'uttarakhand_day', month: 11, day: 9, nameEn: 'Uttarakhand Foundation Day', nameHi: 'उत्तराखंड स्थापना दिवस', scope: 'state', states: ['IN-UK'], isBankHoliday: false, isFormationDay: true },
  { id: 'jharkhand_day', month: 11, day: 15, nameEn: 'Jharkhand Foundation Day (Birsa Munda Jayanti)', nameHi: 'झारखंड स्थापना दिवस (बिरसा मुंडा जयंती)', scope: 'state', states: ['IN-JH'], isBankHoliday: true, isFormationDay: true },

  // December
  { id: 'nagaland_day', month: 12, day: 1, nameEn: 'Nagaland Statehood Day', nameHi: 'नागालैंड स्थापना दिवस', scope: 'state', states: ['IN-NL'], isBankHoliday: true, isFormationDay: true },
  { id: 'asom_diwas', month: 12, day: 2, nameEn: 'Asom Diwas (Sukapha Divas)', nameHi: 'असम दिवस (सुकाफा दिवस)', scope: 'state', states: ['IN-AS'], isBankHoliday: true },
  { id: 'goa_liberation_day', month: 12, day: 19, nameEn: 'Goa Liberation Day', nameHi: 'गोवा मुक्ति दिवस', scope: 'state', states: ['IN-GA', 'IN-DN'], isBankHoliday: true, isFormationDay: true },
];

/**
 * Mapping of lunar/solar/community festivals to observing States/UTs, bank holiday status,
 * bilingual names, and lightweight SVG artwork keys.
 */
export const LUNAR_FESTIVAL_STATE_MAP: Record<string, LunarFestivalStateRule> = {
  makar_sankranti: {
    id: 'makar_sankranti',
    nameEn: 'Makar Sankranti',
    nameHi: 'मकर संक्रांति',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-GJ', 'IN-KA', 'IN-AP', 'IN-TS', 'IN-OD', 'IN-AS', 'IN-UP', 'IN-UK', 'IN-BR', 'IN-JH', 'IN-RJ', 'IN-WB'],
    artworkKey: 'sankranti',
    calendarSystem: 'solar',
  },
  pongal: {
    id: 'pongal',
    nameEn: 'Pongal',
    nameHi: 'पोंगल',
    isPanIndia: false,
    states: ['IN-TN', 'IN-PY', 'IN-AP', 'IN-TS', 'IN-KA'],
    bankHolidayStates: ['IN-TN', 'IN-PY', 'IN-AP', 'IN-TS'],
    artworkKey: 'pongal',
    calendarSystem: 'solar',
  },
  lohri: {
    id: 'lohri',
    nameEn: 'Lohri',
    nameHi: 'लोहड़ी',
    isPanIndia: false,
    states: ['IN-PB', 'IN-HR', 'IN-HP', 'IN-CH', 'IN-DL', 'IN-JK'],
    bankHolidayStates: ['IN-PB', 'IN-HR'],
    artworkKey: 'sankranti',
    calendarSystem: 'solar',
  },
  losar: {
    id: 'losar',
    nameEn: 'Losar (Tibetan New Year)',
    nameHi: 'लोसार (तिब्बती नव वर्ष)',
    isPanIndia: false,
    states: ['IN-LA', 'IN-SK', 'IN-AR', 'IN-HP'],
    bankHolidayStates: ['IN-LA', 'IN-SK'],
    artworkKey: 'buddha',
    calendarSystem: 'tibetan',
    descriptionEn: 'Major New Year festival celebrated in Ladakh, Sikkim, and Himalayan Buddhist communities.',
    descriptionHi: 'लद्दाख, सिक्किम और हिमालयी बौद्ध समुदायों में मनाया जाने वाला प्रमुख नव वर्ष पर्व।',
  },
  vasant_panchami: {
    id: 'vasant_panchami',
    nameEn: 'Vasant Panchami (Saraswati Puja)',
    nameHi: 'वसंत पंचमी (सरस्वती पूजा)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-WB', 'IN-TR', 'IN-HR', 'IN-OD', 'IN-BR'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  maha_shivratri: {
    id: 'maha_shivratri',
    nameEn: 'Maha Shivratri',
    nameHi: 'महाशिवरात्रि',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-AP', 'IN-CG', 'IN-GJ', 'IN-HP', 'IN-HR', 'IN-JH', 'IN-JK', 'IN-KA', 'IN-KL', 'IN-MH', 'IN-MP', 'IN-OD', 'IN-PB', 'IN-RJ', 'IN-TS', 'IN-UK', 'IN-UP', 'IN-DL', 'IN-CH'],
    artworkKey: 'shivratri',
    calendarSystem: 'hindu',
  },
  holika_dahan: {
    id: 'holika_dahan',
    nameEn: 'Holika Dahan (Chhoti Holi)',
    nameHi: 'होलिका दहन (छोटी होली)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-UK', 'IN-MP', 'IN-CG', 'IN-RJ', 'IN-BR', 'IN-JH', 'IN-GJ', 'IN-MH', 'IN-WB'],
    artworkKey: 'holi',
    calendarSystem: 'hindu',
  },
  holi: {
    id: 'holi',
    nameEn: 'Holi (Dhulandi)',
    nameHi: 'होली (धुलंडी)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-UK', 'IN-MP', 'IN-CG', 'IN-RJ', 'IN-BR', 'IN-JH', 'IN-GJ', 'IN-MH', 'IN-GA', 'IN-HR', 'IN-PB', 'IN-HP', 'IN-DL', 'IN-CH', 'IN-JK', 'IN-WB', 'IN-OD', 'IN-AS', 'IN-TR', 'IN-MN', 'IN-SK', 'IN-AP', 'IN-TS', 'IN-DN'],
    artworkKey: 'holi',
    calendarSystem: 'hindu',
  },
  gangaur: {
    id: 'gangaur',
    nameEn: 'Gangaur',
    nameHi: 'गणगौर',
    isPanIndia: false,
    states: ['IN-RJ', 'IN-MP', 'IN-GJ', 'IN-UP', 'IN-HR'],
    bankHolidayStates: ['IN-RJ'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  gudi_padwa: {
    id: 'gudi_padwa',
    nameEn: 'Gudi Padwa',
    nameHi: 'गुड़ी पड़वा',
    isPanIndia: false,
    states: ['IN-MH', 'IN-GA', 'IN-MP', 'IN-DN'],
    bankHolidayStates: ['IN-MH', 'IN-GA', 'IN-DN'],
    artworkKey: 'ugadi',
    calendarSystem: 'hindu',
  },
  ugadi: {
    id: 'ugadi',
    nameEn: 'Ugadi',
    nameHi: 'उगादि',
    isPanIndia: false,
    states: ['IN-KA', 'IN-AP', 'IN-TS', 'IN-TN'],
    bankHolidayStates: ['IN-KA', 'IN-AP', 'IN-TS'],
    artworkKey: 'ugadi',
    calendarSystem: 'hindu',
  },
  cheti_chand: {
    id: 'cheti_chand',
    nameEn: 'Cheti Chand',
    nameHi: 'चेटी चंड',
    isPanIndia: false,
    states: ['IN-GJ', 'IN-MH', 'IN-RJ', 'IN-MP', 'IN-UP'],
    bankHolidayStates: ['IN-GJ', 'IN-RJ'],
    artworkKey: 'ugadi',
    calendarSystem: 'hindu',
  },
  chaitra_navratri: {
    id: 'chaitra_navratri',
    nameEn: 'Chaitra Navratri Begins',
    nameHi: 'चैत्र नवरात्रि प्रारंभ',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-RJ', 'IN-JK'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  ram_navami: {
    id: 'ram_navami',
    nameEn: 'Ram Navami',
    nameHi: 'राम नवमी',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-UK', 'IN-MP', 'IN-CG', 'IN-BR', 'IN-JH', 'IN-RJ', 'IN-GJ', 'IN-MH', 'IN-OD', 'IN-WB', 'IN-AP', 'IN-TS', 'IN-HR', 'IN-HP', 'IN-PB', 'IN-DL', 'IN-CH', 'IN-SK'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  mahavir_jayanti: {
    id: 'mahavir_jayanti',
    nameEn: 'Mahavir Jayanti',
    nameHi: 'महावीर जयंती',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-DL', 'IN-MH', 'IN-GJ', 'IN-RJ', 'IN-MP', 'IN-CG', 'IN-UP', 'IN-HR', 'IN-KA', 'IN-TN', 'IN-WB', 'IN-JH', 'IN-PB', 'IN-CH'],
    artworkKey: 'mahavir',
    calendarSystem: 'jain',
  },
  hanuman_jayanti: {
    id: 'hanuman_jayanti',
    nameEn: 'Hanuman Jayanti',
    nameHi: 'हनुमान जयंती',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: [],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  akshaya_tritiya: {
    id: 'akshaya_tritiya',
    nameEn: 'Akshaya Tritiya',
    nameHi: 'अक्षय तृतीया',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-HP', 'IN-HR', 'IN-RJ', 'IN-UK'],
    artworkKey: 'diwali',
    calendarSystem: 'hindu',
  },
  buddha_purnima: {
    id: 'buddha_purnima',
    nameEn: 'Buddha Purnima',
    nameHi: 'बुद्ध पूर्णिमा',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-DL', 'IN-UP', 'IN-UK', 'IN-BR', 'IN-JH', 'IN-WB', 'IN-MH', 'IN-MP', 'IN-CG', 'IN-HP', 'IN-HR', 'IN-SK', 'IN-AR', 'IN-MZ', 'IN-TR', 'IN-LA', 'IN-JK'],
    artworkKey: 'buddha',
    calendarSystem: 'buddhist',
  },
  vat_savitri: {
    id: 'vat_savitri',
    nameEn: 'Vat Savitri Vrat',
    nameHi: 'वट सावित्री व्रत',
    isPanIndia: false,
    states: ['IN-UP', 'IN-BR', 'IN-JH', 'IN-MP', 'IN-CG', 'IN-MH', 'IN-GJ', 'IN-OD', 'IN-UK'],
    bankHolidayStates: [],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  rath_yatra: {
    id: 'rath_yatra',
    nameEn: 'Jagannath Rath Yatra',
    nameHi: 'जगन्नाथ रथ यात्रा',
    isPanIndia: false,
    states: ['IN-OD', 'IN-GJ', 'IN-WB', 'IN-JH', 'IN-MN'],
    bankHolidayStates: ['IN-OD', 'IN-MN'],
    artworkKey: 'ugadi',
    calendarSystem: 'hindu',
  },
  guru_purnima: {
    id: 'guru_purnima',
    nameEn: 'Guru Purnima',
    nameHi: 'गुरु पूर्णिमा',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: [],
    artworkKey: 'buddha',
    calendarSystem: 'hindu',
  },
  hariyali_teej: {
    id: 'hariyali_teej',
    nameEn: 'Hariyali Teej',
    nameHi: 'हरियाली तीज',
    isPanIndia: false,
    states: ['IN-RJ', 'IN-UP', 'IN-UK', 'IN-HR', 'IN-PB', 'IN-HP', 'IN-MP', 'IN-BR', 'IN-JH'],
    bankHolidayStates: ['IN-HR'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  nag_panchami: {
    id: 'nag_panchami',
    nameEn: 'Nag Panchami',
    nameHi: 'नाग पंचमी',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: [],
    artworkKey: 'shivratri',
    calendarSystem: 'hindu',
  },
  raksha_bandhan: {
    id: 'raksha_bandhan',
    nameEn: 'Raksha Bandhan',
    nameHi: 'रक्षाबंधन',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-UK', 'IN-MP', 'IN-CG', 'IN-RJ', 'IN-GJ', 'IN-HR', 'IN-PB', 'IN-HP', 'IN-DL', 'IN-CH', 'IN-JK', 'IN-BR', 'IN-JH'],
    artworkKey: 'rakhi',
    calendarSystem: 'hindu',
  },
  janmashtami: {
    id: 'janmashtami',
    nameEn: 'Krishna Janmashtami',
    nameHi: 'श्रीकृष्ण जन्माष्टमी',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-UK', 'IN-MP', 'IN-CG', 'IN-RJ', 'IN-GJ', 'IN-BR', 'IN-JH', 'IN-OD', 'IN-HR', 'IN-PB', 'IN-HP', 'IN-DL', 'IN-CH', 'IN-JK', 'IN-AP', 'IN-TS', 'IN-TN', 'IN-SK', 'IN-MN'],
    artworkKey: 'janmashtami',
    calendarSystem: 'hindu',
  },
  onam: {
    id: 'onam',
    nameEn: 'Onam (Thiruvonam)',
    nameHi: 'ओणम (थिरुवोणम)',
    isPanIndia: false,
    states: ['IN-KL', 'IN-PY', 'IN-TN'],
    bankHolidayStates: ['IN-KL'],
    artworkKey: 'onam',
    calendarSystem: 'regional',
  },
  hartalika_teej: {
    id: 'hartalika_teej',
    nameEn: 'Hartalika Teej',
    nameHi: 'हरतालिका तीज',
    isPanIndia: false,
    states: ['IN-UP', 'IN-BR', 'IN-JH', 'IN-MP', 'IN-CG', 'IN-RJ', 'IN-MH', 'IN-UK', 'IN-SK'],
    bankHolidayStates: ['IN-MP', 'IN-CG'],
    artworkKey: 'shivratri',
    calendarSystem: 'hindu',
  },
  ganesh_chaturthi: {
    id: 'ganesh_chaturthi',
    nameEn: 'Ganesh Chaturthi',
    nameHi: 'गणेश चतुर्थी',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-MH', 'IN-GA', 'IN-KA', 'IN-AP', 'IN-TS', 'IN-TN', 'IN-PY', 'IN-GJ', 'IN-OD', 'IN-DN'],
    artworkKey: 'ganesh',
    calendarSystem: 'hindu',
  },
  nuakhai: {
    id: 'nuakhai',
    nameEn: 'Nuakhai',
    nameHi: 'नुआखाई',
    isPanIndia: false,
    states: ['IN-OD', 'IN-CG'],
    bankHolidayStates: ['IN-OD'],
    artworkKey: 'onam',
    calendarSystem: 'regional',
  },
  mahalaya: {
    id: 'mahalaya',
    nameEn: 'Mahalaya Amavasya',
    nameHi: 'महालया अमावस्या',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-WB', 'IN-TR', 'IN-KA'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  sharad_navratri: {
    id: 'sharad_navratri',
    nameEn: 'Sharad Navratri Begins',
    nameHi: 'शारदीय नवरात्रि प्रारंभ',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-RJ', 'IN-GJ'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  durga_puja: {
    id: 'durga_puja',
    nameEn: 'Durga Puja (Maha Saptami)',
    nameHi: 'दुर्गा पूजा (महा सप्तमी)',
    isPanIndia: false,
    states: ['IN-WB', 'IN-AS', 'IN-TR', 'IN-OD', 'IN-BR', 'IN-JH', 'IN-MN', 'IN-SK'],
    bankHolidayStates: ['IN-WB', 'IN-AS', 'IN-TR', 'IN-OD', 'IN-SK'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  maha_ashtami: {
    id: 'maha_ashtami',
    nameEn: 'Maha Ashtami (Durga Ashtami)',
    nameHi: 'महा अष्टमी (दुर्गा अष्टमी)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-WB', 'IN-AS', 'IN-TR', 'IN-OD', 'IN-BR', 'IN-JH', 'IN-SK', 'IN-KL', 'IN-AP', 'IN-TS'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  maha_navami: {
    id: 'maha_navami',
    nameEn: 'Maha Navami (Ayudha Puja)',
    nameHi: 'महा नवमी (आयुध पूजा)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-WB', 'IN-AS', 'IN-TR', 'IN-OD', 'IN-BR', 'IN-JH', 'IN-TN', 'IN-KA', 'IN-KL', 'IN-PY', 'IN-UP', 'IN-RJ', 'IN-SK'],
    artworkKey: 'navratri',
    calendarSystem: 'hindu',
  },
  dussehra: {
    id: 'dussehra',
    nameEn: 'Dussehra (Vijayadashami)',
    nameHi: 'दशहरा (विजयादशमी)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: [...ALL_STATE_CODES],
    artworkKey: 'dussehra',
    calendarSystem: 'hindu',
  },
  karva_chauth: {
    id: 'karva_chauth',
    nameEn: 'Karva Chauth',
    nameHi: 'करवा चौथ',
    isPanIndia: false,
    states: ['IN-UP', 'IN-UK', 'IN-PB', 'IN-HR', 'IN-HP', 'IN-RJ', 'IN-MP', 'IN-DL', 'IN-CH', 'IN-JK'],
    bankHolidayStates: ['IN-HP'],
    artworkKey: 'rakhi',
    calendarSystem: 'hindu',
  },
  dhanteras: {
    id: 'dhanteras',
    nameEn: 'Dhanteras',
    nameHi: 'धनतेरस',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: [],
    artworkKey: 'diwali',
    calendarSystem: 'hindu',
  },
  naraka_chaturdashi: {
    id: 'naraka_chaturdashi',
    nameEn: 'Naraka Chaturdashi (Chhoti Diwali)',
    nameHi: 'नरक चतुर्दशी (छोटी दिवाली)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-KA', 'IN-TN', 'IN-UP', 'IN-HR', 'IN-HP'],
    artworkKey: 'diwali',
    calendarSystem: 'hindu',
  },
  diwali: {
    id: 'diwali',
    nameEn: 'Diwali (Deepavali)',
    nameHi: 'दीपावली (दिवाली)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: [...ALL_STATE_CODES],
    artworkKey: 'diwali',
    calendarSystem: 'hindu',
  },
  govardhan_puja: {
    id: 'govardhan_puja',
    nameEn: 'Govardhan Puja (Annakut)',
    nameHi: 'गोवर्धन पूजा (अन्नकूट)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-UK', 'IN-RJ', 'IN-GJ', 'IN-MH', 'IN-MP', 'IN-CG', 'IN-HR', 'IN-PB', 'IN-DL', 'IN-CH', 'IN-JH', 'IN-SK'],
    artworkKey: 'diwali',
    calendarSystem: 'hindu',
  },
  bhai_dooj: {
    id: 'bhai_dooj',
    nameEn: 'Bhai Dooj (Yama Dwitiya)',
    nameHi: 'भाई दूज (यम द्वितीया)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-UP', 'IN-UK', 'IN-BR', 'IN-JH', 'IN-MP', 'IN-WB', 'IN-MH', 'IN-GJ', 'IN-SK', 'IN-MN'],
    artworkKey: 'rakhi',
    calendarSystem: 'hindu',
  },
  chhath_puja: {
    id: 'chhath_puja',
    nameEn: 'Chhath Puja',
    nameHi: 'छठ पूजा',
    isPanIndia: false,
    states: ['IN-BR', 'IN-JH', 'IN-UP', 'IN-DL', 'IN-WB', 'IN-CG', 'IN-MP', 'IN-SK'],
    bankHolidayStates: ['IN-BR', 'IN-JH', 'IN-UP', 'IN-DL'],
    artworkKey: 'chhath',
    calendarSystem: 'hindu',
  },
  dev_uthani_ekadashi: {
    id: 'dev_uthani_ekadashi',
    nameEn: 'Dev Uthani Ekadashi',
    nameHi: 'देवउठनी एकादशी',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: [],
    artworkKey: 'diwali',
    calendarSystem: 'hindu',
  },
  dev_diwali: {
    id: 'dev_diwali',
    nameEn: 'Dev Deepavali (Kartik Purnima)',
    nameHi: 'देव दीपावली (कार्तिक पूर्णिमा)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-OD', 'IN-UP', 'IN-TS'],
    artworkKey: 'diwali',
    calendarSystem: 'hindu',
  },
  guru_nanak_jayanti: {
    id: 'guru_nanak_jayanti',
    nameEn: 'Guru Nanak Jayanti (Gurpurab)',
    nameHi: 'गुरु नानक जयंती (गुरुपर्व)',
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    bankHolidayStates: ['IN-PB', 'IN-HR', 'IN-CH', 'IN-DL', 'IN-UP', 'IN-UK', 'IN-HP', 'IN-JK', 'IN-LA', 'IN-RJ', 'IN-MP', 'IN-CG', 'IN-MH', 'IN-WB', 'IN-OD', 'IN-JH', 'IN-AR', 'IN-NL', 'IN-MZ'],
    artworkKey: 'gurunanak',
    calendarSystem: 'sikh',
  },
  guru_gobind_singh_jayanti: {
    id: 'guru_gobind_singh_jayanti',
    nameEn: 'Guru Gobind Singh Jayanti',
    nameHi: 'गुरु गोबिंद सिंह जयंती',
    isPanIndia: false,
    states: ['IN-PB', 'IN-HR', 'IN-CH', 'IN-DL', 'IN-BR', 'IN-HP', 'IN-JK', 'IN-UK'],
    bankHolidayStates: ['IN-PB', 'IN-HR', 'IN-CH'],
    artworkKey: 'gurunanak',
    calendarSystem: 'sikh',
  },
};

/**
 * Hijri lunar calendar holiday rules.
 * holidayEngine applies the user's hijriOffset (-1 | 0 | +1 days) automatically.
 */
export const ISLAMIC_HOLIDAY_RULES: IslamicHolidayRule[] = [
  {
    id: 'islamic_new_year',
    hijriMonth: 1,
    hijriDay: 1,
    nameEn: 'Islamic New Year (Al-Hijra)',
    nameHi: 'इस्लामी नव वर्ष (हिजरी नव वर्ष)',
    scope: 'state',
    isBankHoliday: false,
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    artworkKey: 'eid',
    descriptionEn: 'First day of Muharram marking the start of the new Hijri lunar year.',
    descriptionHi: 'मुहर्रम की पहली तारीख, हिजरी नव वर्ष की शुरुआत।',
  },
  {
    id: 'muharram_ashura',
    hijriMonth: 1,
    hijriDay: 10,
    nameEn: 'Muharram (Ashura)',
    nameHi: 'मुहर्रम (आशूरा)',
    scope: 'national',
    isBankHoliday: true,
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    artworkKey: 'eid',
    descriptionEn: 'Tenth day of Muharram observed as a solemn day of remembrance and mourning.',
    descriptionHi: 'मुहर्रम का दसवां दिन (आशूरा), शोक और स्मरण का दिन।',
  },
  {
    id: 'milad_un_nabi',
    hijriMonth: 3,
    hijriDay: 12,
    nameEn: 'Milad-un-Nabi (Eid-e-Milad)',
    nameHi: 'मिलाद-उन-नबी (ईद-ए-मिलाद)',
    scope: 'national',
    isBankHoliday: true,
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    artworkKey: 'eid',
    descriptionEn: 'Observance commemorating the birth anniversary of Prophet Muhammad.',
    descriptionHi: 'पैग़ंबर मुहम्मद के जन्मदिवस के रूप में मनाया जाने वाला पर्व।',
  },
  {
    id: 'shab_e_barat',
    hijriMonth: 8,
    hijriDay: 15,
    nameEn: 'Shab-e-Barat',
    nameHi: 'शब-ए-बरात',
    scope: 'state',
    isBankHoliday: false,
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    artworkKey: 'eid',
    descriptionEn: 'Night of forgiveness observed on the 15th of Shaban.',
    descriptionHi: 'शाबान महीने की 15वीं रात, इबादत और माफ़ी की रात।',
  },
  {
    id: 'shab_e_qadr',
    hijriMonth: 9,
    hijriDay: 27,
    nameEn: 'Shab-e-Qadr',
    nameHi: 'शब-ए-क़द्र',
    scope: 'state',
    isBankHoliday: false,
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    artworkKey: 'eid',
    descriptionEn: 'The Night of Power observed during the last ten nights of Ramadan.',
    descriptionHi: 'रमज़ान के अंतिम दस दिनों में पड़ने वाली अत्यंत पवित्र रात।',
  },
  {
    id: 'eid_ul_fitr',
    hijriMonth: 10,
    hijriDay: 1,
    nameEn: 'Eid-ul-Fitr',
    nameHi: 'ईद-उल-फ़ित्र',
    scope: 'national',
    isBankHoliday: true,
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    artworkKey: 'eid',
    descriptionEn: 'Festival marking the end of the holy fasting month of Ramadan.',
    descriptionHi: 'रमज़ान के पवित्र रोज़ों की समाप्ति पर मनाया जाने वाला खुशी का त्योहार।',
  },
  {
    id: 'eid_ul_adha',
    hijriMonth: 12,
    hijriDay: 10,
    nameEn: 'Eid-ul-Adha (Bakrid)',
    nameHi: 'ईद-उल-अज़हा (बकरीद)',
    scope: 'national',
    isBankHoliday: true,
    isPanIndia: true,
    states: [...ALL_STATE_CODES],
    artworkKey: 'eid',
    descriptionEn: 'Festival of Sacrifice celebrated on the 10th day of Dhu al-Hijjah.',
    descriptionHi: 'ज़िल-हिज्जा महीने की 10वीं तारीख को मनाया जाने वाला कुर्बानी का त्योहार।',
  },
];
