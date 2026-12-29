export type LunarSystem = 'purnimanta' | 'amanta';
export type AppLanguage = 'en' | 'hi';
export type NumeralSystem = 'latin' | 'devanagari';
export type ThemeMode = 'light' | 'dark';
export type AppTab = 'calendar' | 'today' | 'finder' | 'personal';
export type Paksha = 'shukla' | 'krishna';
export type HolidayScope = 'national' | 'state' | 'bank' | 'international';
export type MuhuratCategory = 'vivah' | 'griha_pravesh' | 'vehicle' | 'naamkaran';
export type FamilyTithiCategory = 'birthday' | 'anniversary' | 'shraddha' | 'puja' | 'other';

export interface LocationEntry {
  id: string;
  name: string;
  nameHi?: string;
  district?: string;
  state?: string;
  stateCode?: string;
  country?: string;
  lat: number;
  lon: number;
  tzOffsetMin: number;
  ianaTz: string;
  isCustom?: boolean;
}

/** Compact State/UT location shard record: [name, district, lat2dp, lon2dp] */
export type LocationShardEntry = [string, string, number, number];

export interface TimingWindow {
  name: string;
  nameHi?: string;
  start: string | null;
  end: string | null;
  startIso?: string;
  endIso?: string;
  quality?: 'auspicious' | 'good' | 'neutral' | 'caution' | 'inauspicious';
  label?: string;
  labelHi?: string;
  description?: string;
  descriptionHi?: string;
}

export interface EclipseInfo {
  type: 'solar' | 'lunar';
  kind?: 'total' | 'partial' | 'annular' | 'penumbral';
  name: string;
  nameHi?: string;
  isoDate?: string;
  startTime?: string;
  peakTime?: string;
  endTime?: string;
  sutakStart?: string;
  sutakEnd?: string;
  visibleInIndia?: boolean;
  notes?: string;
  notesHi?: string;
}

export interface PanchangElementInfo {
  index: number;
  name: string;
  nameHi: string;
  endTime?: string | null;
  endIso?: string | null;
  paksha?: Paksha;
  pada?: number;
  lord?: string;
  lordHi?: string;
}

export interface DayPanchangSummary {
  isoDate: string;
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  weekday: number; // 0 (Sun) - 6 (Sat)
  weekdayName: string;
  weekdayNameHi: string;

  // Sun & Moon times (formatted for location timezone)
  sunrise: string | null;
  sunset: string | null;
  moonrise?: string | null;
  moonset?: string | null;
  moonPhase?: number; // 0 (new) .. 0.5 (full) .. 1 (new)
  moonIllumination?: number; // 0 .. 1

  // Core Panchang limbs
  tithi: PanchangElementInfo;
  nextTithi?: PanchangElementInfo | null;
  tithiInPaksha: number; // 1..15
  paksha: Paksha;
  isKshayaTithi?: boolean;
  isVriddhiTithi?: boolean;
  nakshatra: PanchangElementInfo;
  nextNakshatra?: PanchangElementInfo | null;
  yoga: PanchangElementInfo;
  karana: PanchangElementInfo;
  bhadraActive?: boolean;
  panchakActive?: boolean;

  // Lunar / Solar calendar systems
  masaIndex: number; // 0 (Chaitra) .. 11 (Phalguna)
  masaName: string;
  masaNameHi: string;
  lunarSystem: LunarSystem;
  isAdhikMasa?: boolean;
  vikramSamvat: number;
  shakaSamvat: number;
  samvatsara?: string;
  samvatsaraHi?: string;
  sunRashiIndex?: number;
  sunRashiName?: string;
  sunRashiNameHi?: string;
  moonRashiIndex?: number;
  moonRashiName?: string;
  moonRashiNameHi?: string;
  ayana?: string;
  ayanaHi?: string;
  ritu?: string;
  rituHi?: string;

  // Hijri date
  hijri?: {
    year: number;
    month: number; // 1..12
    day: number; // 1..30
    monthName: string;
    monthNameHi: string;
  };

  // Muhurat & Dosha windows
  abhijitMuhurta?: TimingWindow | null;
  brahmaMuhurta?: TimingWindow | null;
  amritKaal?: TimingWindow | null;
  rahuKaal?: TimingWindow | null;
  yamaganda?: TimingWindow | null;
  gulikaKaal?: TimingWindow | null;
  durMuhurta?: TimingWindow[];
  choghadiyaDay?: TimingWindow[];
  choghadiyaNight?: TimingWindow[];
  horaDay?: TimingWindow[];
  dishaShoola?: {
    direction: string;
    directionHi: string;
    remedy?: string;
    remedyHi?: string;
  };

  // Flags & overlays
  isEkadashi?: boolean;
  isPradosh?: boolean;
  isSankashti?: boolean;
  isPurnima?: boolean;
  isAmavasya?: boolean;
  isSankranti?: boolean;
  isKharmas?: boolean;
  isChandrashtama?: boolean;
  eclipse?: EclipseInfo | null;
}

export interface FamilyTithiEntry {
  id: string;
  title: string;
  category: FamilyTithiCategory;
  lunarSystem: LunarSystem;
  masaIndex: number; // 0 (Chaitra) .. 11 (Phalguna)
  paksha: Paksha;
  tithiInPaksha: number; // 1..15
  notes?: string;
  createdAt: number;
}

export interface DateMarginNote {
  isoDate: string;
  text: string;
  updatedAt: number;
}

export interface HolidayItem {
  id: string;
  isoDate: string;
  name: string;
  nameHi: string;
  scope: HolidayScope;
  stateCodes?: string[];
  isGazetted?: boolean;
  isRestricted?: boolean;
  description?: string;
  descriptionHi?: string;
  artworkKey?: string;
}

export interface FestivalItem {
  id: string;
  isoDate: string;
  name: string;
  nameHi: string;
  category?: 'major' | 'vrat' | 'regional' | 'solar' | 'lunar' | 'islamic' | 'sikh' | 'jain' | 'buddhist' | 'christian';
  isMajor?: boolean;
  isPanIndia?: boolean;
  isVrat?: boolean;
  stateCodes?: string[];
  description?: string;
  descriptionHi?: string;
  artworkKey?: string;
  tithiNote?: string;
  tithiNoteHi?: string;
}

export interface SettingsState {
  theme: ThemeMode;
  lang: AppLanguage;
  numerals: NumeralSystem;
  elderMode: boolean;
  startOnToday: boolean;
  lunarSystem: LunarSystem;
  hijriOffset: -1 | 0 | 1;
  weekStart: 0 | 1;
  location: LocationEntry;
  enabledStates: string[];
  holidayLayers: {
    national: boolean;
    bank: boolean;
    international: boolean;
    panIndiaFestivals: boolean;
  };
  soundHapticsEnabled: boolean;
  chandrashtamaEnabled: boolean;
  userMoonRashi: number | null;
  installPromptDismissedAt: number | null;
}

export interface MuhuratDate {
  isoDate: string;
  category: MuhuratCategory;
  score?: number; // 1..3 stars or quality score
  tithiName?: string;
  tithiNameHi?: string;
  nakshatraName?: string;
  nakshatraNameHi?: string;
  vara?: string;
  varaHi?: string;
  windows?: TimingWindow[];
  notes?: string;
  notesHi?: string;
}

export interface GrahanEntry {
  id: string;
  isoDate: string;
  type: 'solar' | 'lunar';
  kind: 'total' | 'partial' | 'annular' | 'penumbral';
  name: string;
  nameHi: string;
  startTime?: string;
  peakTime?: string;
  endTime?: string;
  sutakStart?: string;
  sutakEnd?: string;
  visibleInIndia: boolean;
  regions?: string;
  regionsHi?: string;
  notes?: string;
  notesHi?: string;
}

export interface GocharEntry {
  id: string;
  isoDate: string;
  planet: string;
  planetHi: string;
  fromRashi: string;
  fromRashiHi: string;
  toRashi: string;
  toRashiHi: string;
  timeLabel?: string;
  isRetrograde?: boolean;
  notes?: string;
  notesHi?: string;
}

export interface LongWeekend {
  id: string;
  startIso: string;
  endIso: string;
  daysCount: number;
  holidays: HolidayItem[];
  leaveDaysNeeded?: number;
  tip?: string;
  tipHi?: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  familyTithis: FamilyTithiEntry[];
  notes: DateMarginNote[];
  customLocations: LocationEntry[];
  settings?: Partial<SettingsState>;
}
