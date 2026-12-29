import { describe, expect, it } from 'vitest';
import type { LocationEntry } from '../src/types';
import {
  ALL_STATE_CODES,
  FIXED_STATE_HOLIDAYS,
  INDIAN_STATES_AND_UTS,
  ISLAMIC_HOLIDAY_RULES,
} from '../src/data/holidays';
import {
  getBankHolidaysForYear,
  getHolidaysForDay,
  getLongWeekends,
  isBankHolidaySaturday,
  type HolidaySettingsInput,
} from '../src/engine/holidayEngine';
import { getDayPanchang } from '../src/engine/panchangService';

const VARANASI: LocationEntry = {
  id: 'in-varanasi',
  name: 'Varanasi',
  state: 'Uttar Pradesh',
  stateCode: 'IN-UP',
  country: 'IN',
  lat: 25.3167,
  lon: 83.0104,
  tzOffsetMin: 330,
  ianaTz: 'Asia/Kolkata',
};

const BASE_LAYERS = {
  national: true,
  bank: true,
  international: true,
  panIndiaFestivals: true,
};

function makeSettings(overrides: Partial<HolidaySettingsInput> = {}): HolidaySettingsInput {
  return {
    enabledStates: [],
    holidayLayers: { ...BASE_LAYERS },
    hijriOffset: 0,
    ...overrides,
  };
}

describe('Holidays, State/UT coverage, Hijri shifts, and Long Weekends', () => {
  it('identifies 2nd and 4th Saturdays accurately as RBI Bank Holidays', () => {
    // January 2026 Saturdays: Jan 3 (1st), Jan 10 (2nd), Jan 17 (3rd), Jan 24 (4th), Jan 31 (5th)
    expect(isBankHolidaySaturday(new Date(2026, 0, 3))).toBe(false);
    expect(isBankHolidaySaturday(new Date(2026, 0, 10))).toBe(true);
    expect(isBankHolidaySaturday(new Date(2026, 0, 17))).toBe(false);
    expect(isBankHolidaySaturday(new Date(2026, 0, 24))).toBe(true);
    expect(isBankHolidaySaturday(new Date(2026, 0, 31))).toBe(false);

    // Non-Saturday returns false
    expect(isBankHolidaySaturday(new Date(2026, 0, 9))).toBe(false);
    expect(isBankHolidaySaturday(new Date(2026, 0, 11))).toBe(false);

    // Verify 2026 bank holiday list includes exactly 24 bank Saturdays (2 per month)
    const bankHolidays = getBankHolidaysForYear(2026, VARANASI, makeSettings());
    const bankSaturdays = bankHolidays.filter((h) => h.isSaturday);
    expect(bankSaturdays).toHaveLength(24);
    expect(bankSaturdays.some((h) => h.isoDate === '2026-01-10')).toBe(true);
    expect(bankSaturdays.some((h) => h.isoDate === '2026-01-24')).toBe(true);
  });

  it('covers ALL 36 Indian States and Union Territories in rules and toggles dynamically', () => {
    expect(INDIAN_STATES_AND_UTS).toHaveLength(36);
    expect(ALL_STATE_CODES).toHaveLength(36);

    // Every single one of the 36 States/UTs must have at least one fixed state holiday rule
    const coveredStates = new Set<string>();
    for (const rule of FIXED_STATE_HOLIDAYS) {
      for (const code of rule.states ?? []) {
        coveredStates.add(code);
      }
    }
    const uncovered = ALL_STATE_CODES.filter((code) => !coveredStates.has(code));
    expect(uncovered).toEqual([]);

    // Toggling IN-RJ enables Rajasthan Day (2026-03-30); disabled by default
    const rajDaySummary = getDayPanchang('2026-03-30', VARANASI);
    const withoutRj = getHolidaysForDay(rajDaySummary, makeSettings({ enabledStates: [] }));
    const withRj = getHolidaysForDay(rajDaySummary, makeSettings({ enabledStates: ['IN-RJ'] }));
    expect(withoutRj.some((h) => /rajasthan/i.test(h.name))).toBe(false);
    expect(withRj.some((h) => /rajasthan/i.test(h.name))).toBe(true);

    // Toggling IN-MH enables Maharashtra Day (2026-05-01); IN-KA enables Rajyotsava (2026-11-01)
    const may1Summary = getDayPanchang('2026-05-01', VARANASI);
    const withMh = getHolidaysForDay(may1Summary, makeSettings({ enabledStates: ['IN-MH'] }));
    expect(withMh.some((h) => /maharashtra/i.test(h.name))).toBe(true);

    const nov1Summary = getDayPanchang('2026-11-01', VARANASI);
    const withKa = getHolidaysForDay(nov1Summary, makeSettings({ enabledStates: ['IN-KA'] }));
    expect(withKa.some((h) => /karnataka/i.test(h.name))).toBe(true);

    // National Gazetted holiday (Republic Day) respects national layer flag
    const jan26Summary = getDayPanchang('2026-01-26', VARANASI);
    expect(getHolidaysForDay(jan26Summary, makeSettings()).some((h) => /republic day/i.test(h.name))).toBe(true);
    expect(
      getHolidaysForDay(
        jan26Summary,
        makeSettings({ holidayLayers: { ...BASE_LAYERS, national: false, bank: false } })
      ).some((h) => /republic day/i.test(h.name))
    ).toBe(false);
  });

  it('shifts Islamic holiday dates by ±1 day when hijriOffset changes', () => {
    const eidRule = ISLAMIC_HOLIDAY_RULES.find((r) => r.id === 'eid_ul_fitr');
    expect(eidRule).toBeDefined();

    // Scan March 2026 for Eid-ul-Fitr (10/1 Shawwal) under -1, 0, +1 offsets
    const findEidDate = (offset: -1 | 0 | 1): string | null => {
      for (let d = 15; d <= 25; d++) {
        const iso = `2026-03-${String(d).padStart(2, '0')}`;
        const summary = getDayPanchang(iso, VARANASI, { hijriOffset: offset });
        const holidays = getHolidaysForDay(summary, makeSettings({ hijriOffset: offset }));
        if (holidays.some((h) => h.id === 'eid_ul_fitr' || /eid-ul-fitr/i.test(h.name))) {
          return iso;
        }
      }
      return null;
    };

    const dateMinus = findEidDate(-1);
    const dateZero = findEidDate(0);
    const datePlus = findEidDate(1);

    expect(dateMinus).not.toBeNull();
    expect(dateZero).not.toBeNull();
    expect(datePlus).not.toBeNull();

    // +1 Hijri offset causes 1 Shawwal to land 1 Gregorian day EARLIER; -1 lands 1 day LATER
    const toTime = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();
    expect(toTime(dateZero!) - toTime(datePlus!)).toBe(86400000);
    expect(toTime(dateMinus!) - toTime(dateZero!)).toBe(86400000);
  });

  it('detects 3-day / 4-day long weekends and smart bridge-leave opportunities', () => {
    const weekends = getLongWeekends(2026, VARANASI, makeSettings({ enabledStates: ['IN-UP'] }));
    expect(weekends.length).toBeGreaterThanOrEqual(4);

    // Every long weekend spans at least 3 days and includes bilingual tips
    for (const lw of weekends) {
      expect(lw.daysCount).toBeGreaterThanOrEqual(3);
      expect(lw.holidays.length).toBeGreaterThanOrEqual(1);
      expect(lw.startIso <= lw.endIso).toBe(true);
      expect(lw.tip).toBeTruthy();
      expect(lw.tipHi).toBeTruthy();
    }

    // Republic Day 2026 is Monday, Jan 26 — paired with Sat/Sun (and Vasant Panchami Fri Jan 23 when festivals/state active!)
    const republicWeekend = weekends.find((lw) =>
      lw.holidays.some((h) => /republic day/i.test(h.name))
    );
    expect(republicWeekend).toBeDefined();
    expect(republicWeekend!.endIso).toBe('2026-01-26');
    expect(republicWeekend!.daysCount).toBeGreaterThanOrEqual(3);

    // Pure national-only layer guarantees Republic Day Sat–Sun–Mon 3-day weekend (2026-01-24..2026-01-26)
    const nationalOnlyWeekends = getLongWeekends(
      2026,
      VARANASI,
      makeSettings({
        enabledStates: [],
        holidayLayers: { national: true, bank: false, international: false, panIndiaFestivals: false },
      })
    );
    const pureRepublic = nationalOnlyWeekends.find((lw) =>
      lw.holidays.some((h) => /republic day/i.test(h.name))
    );
    expect(pureRepublic).toBeDefined();
    expect(pureRepublic!.startIso).toBe('2026-01-24');
    expect(pureRepublic!.endIso).toBe('2026-01-26');
    expect(pureRepublic!.daysCount).toBe(3);
  });
});
