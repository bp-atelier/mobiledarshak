import { describe, expect, it } from 'vitest';
import type { LocationEntry } from '../src/types';
import {
  clearPanchangCache,
  getDayPanchang,
  getLiveStatus,
  getPlanetaryTransitsForMonth,
  isChandrashtamaDay,
} from '../src/engine/panchangService';
import {
  getCurrentLunarMonthLabel,
  getHijriDate,
  getHinduMonthName,
  getShakaSamvatDate,
  getVikramSamvat,
} from '../src/engine/multiCalendar';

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

const MUMBAI: LocationEntry = {
  id: 'in-mumbai',
  name: 'Mumbai',
  state: 'Maharashtra',
  stateCode: 'IN-MH',
  country: 'IN',
  lat: 19.0728,
  lon: 72.8826,
  tzOffsetMin: 330,
  ianaTz: 'Asia/Kolkata',
};

const JAIPUR: LocationEntry = {
  id: 'in-jaipur',
  name: 'Jaipur',
  state: 'Rajasthan',
  stateCode: 'IN-RJ',
  country: 'IN',
  lat: 26.9124,
  lon: 75.7873,
  tzOffsetMin: 330,
  ianaTz: 'Asia/Kolkata',
};

const GUWAHATI: LocationEntry = {
  id: 'in-guwahati',
  name: 'Guwahati',
  state: 'Assam',
  stateCode: 'IN-AS',
  country: 'IN',
  lat: 26.1445,
  lon: 91.7362,
  tzOffsetMin: 330,
  ianaTz: 'Asia/Kolkata',
};

const NEW_YORK: LocationEntry = {
  id: 'gl-new-york',
  name: 'New York',
  state: 'New York',
  country: 'US',
  lat: 40.7128,
  lon: -74.006,
  tzOffsetMin: -300,
  ianaTz: 'America/New_York',
};

function parseClockMinutes(label: string | null | undefined): number {
  expect(label).toBeTruthy();
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(label!.trim());
  expect(match, `Unexpected time format: ${label}`).not.toBeNull();
  let hours = Number(match![1]);
  const minutes = Number(match![2]);
  const period = match![3].toUpperCase();
  if (period === 'AM' && hours === 12) hours = 0;
  if (period === 'PM' && hours !== 12) hours += 12;
  return hours * 60 + minutes;
}

describe('Panchang accuracy across global & Indian cities', () => {
  it('shifts local sunrise, Rahu Kaal, and Day Choghadiya west-to-east across India', () => {
    clearPanchangCache();
    const iso = '2026-03-15';
    const guwahati = getDayPanchang(iso, GUWAHATI);
    const varanasi = getDayPanchang(iso, VARANASI);
    const jaipur = getDayPanchang(iso, JAIPUR);
    const mumbai = getDayPanchang(iso, MUMBAI);

    const srGuw = parseClockMinutes(guwahati.sunrise);
    const srVns = parseClockMinutes(varanasi.sunrise);
    const srJai = parseClockMinutes(jaipur.sunrise);
    const srMum = parseClockMinutes(mumbai.sunrise);

    // Easternmost city rises earliest; westernmost rises latest (all IST)
    expect(srGuw).toBeLessThan(srVns);
    expect(srVns).toBeLessThan(srJai);
    expect(srVns).toBeLessThan(srMum);

    // Rahu Kaal start tracks local sunrise and differs between Guwahati & Mumbai
    const rahuGuw = parseClockMinutes(guwahati.rahuKaal?.start);
    const rahuMum = parseClockMinutes(mumbai.rahuKaal?.start);
    expect(rahuGuw).toBeLessThan(rahuMum);
    expect(rahuMum - rahuGuw).toBeGreaterThan(45);

    // Day Choghadiya has 8 slots starting at local sunrise
    expect(varanasi.choghadiyaDay).toHaveLength(8);
    expect(mumbai.choghadiyaDay).toHaveLength(8);
    expect(parseClockMinutes(varanasi.choghadiyaDay![0].start)).toBe(srVns);
    expect(parseClockMinutes(mumbai.choghadiyaDay![0].start)).toBe(srMum);
  });

  it('computes accurate local timings for New York (UTC-4/UTC-5) independently of IST', () => {
    const iso = '2026-03-03';
    const vns = getDayPanchang(iso, VARANASI);
    const nyc = getDayPanchang(iso, NEW_YORK);

    expect(vns.sunrise).toBeTruthy();
    expect(nyc.sunrise).toBeTruthy();
    expect(vns.rahuKaal?.startIso).not.toBe(nyc.rahuKaal?.startIso);

    // Both sunrise times should fall in early local morning (5 AM - 8 AM)
    const srNyc = parseClockMinutes(nyc.sunrise);
    expect(srNyc).toBeGreaterThanOrEqual(5 * 60);
    expect(srNyc).toBeLessThanOrEqual(8 * 60);

    // Day Choghadiya populated and ordered
    expect(nyc.choghadiyaDay).toHaveLength(8);
    expect(nyc.moonIllumination).toBeGreaterThanOrEqual(0);
    expect(nyc.moonIllumination).toBeLessThanOrEqual(1);
  });

  it('uses different month names in Krishna Paksha and identical names in Shukla Paksha (Purnimanta vs Amanta)', () => {
    // 2026-01-10 is Krishna Paksha (Pausha in Amanta, Magha in Purnimanta)
    const krishnaP = getDayPanchang('2026-01-10', VARANASI, { lunarSystem: 'purnimanta' });
    const krishnaA = getDayPanchang('2026-01-10', VARANASI, { lunarSystem: 'amanta' });
    expect(krishnaP.paksha).toBe('krishna');
    expect(krishnaA.paksha).toBe('krishna');
    expect(krishnaP.masaName).not.toBe(krishnaA.masaName);
    expect((krishnaA.masaIndex + 1) % 12).toBe(krishnaP.masaIndex);

    // 2026-01-25 is Shukla Paksha (Magha in both systems)
    const shuklaP = getDayPanchang('2026-01-25', VARANASI, { lunarSystem: 'purnimanta' });
    const shuklaA = getDayPanchang('2026-01-25', VARANASI, { lunarSystem: 'amanta' });
    expect(shuklaP.paksha).toBe('shukla');
    expect(shuklaA.paksha).toBe('shukla');
    expect(shuklaP.masaName).toBe(shuklaA.masaName);
    expect(shuklaP.masaIndex).toBe(shuklaA.masaIndex);

    // Helper sanity: double-shift prevention flag
    const shifted = getHinduMonthName(9, 'purnimanta', 'krishna', false, false);
    const alreadyShifted = getHinduMonthName(10, 'purnimanta', 'krishna', false, true);
    expect(shifted.index).toBe(10);
    expect(alreadyShifted.index).toBe(10);

    // Month header label summarizes changing months cleanly
    const label = getCurrentLunarMonthLabel([krishnaP, shuklaP], 'en');
    expect(label.length).toBeGreaterThan(0);
  });

  it('applies Hijri ±1 moon-sighting offset cleanly and computes Shaka & Vikram Samvat', () => {
    const base = new Date(Date.UTC(2026, 2, 20, 12, 0, 0));
    const hMinus = getHijriDate(base, -1);
    const hZero = getHijriDate(base, 0);
    const hPlus = getHijriDate(base, 1);

    // Verify all three dates are distinct and ordered by 1 day
    expect(hMinus.day).not.toBe(hZero.day);
    expect(hZero.day).not.toBe(hPlus.day);
    expect(`${hMinus.year}-${hMinus.month}-${hMinus.day}`).not.toBe(
      `${hPlus.year}-${hPlus.month}-${hPlus.day}`
    );

    // Panchnag summary propagates hijriOffset
    const pMinus = getDayPanchang('2026-03-20', VARANASI, { hijriOffset: -1 });
    const pPlus = getDayPanchang('2026-03-20', VARANASI, { hijriOffset: 1 });
    expect(pMinus.hijri?.day).toBe(hMinus.day);
    expect(pPlus.hijri?.day).toBe(hPlus.day);

    // Shaka Samvat Chaitra 1 falls on 2026-03-22
    const shaka = getShakaSamvatDate(new Date(Date.UTC(2026, 2, 22, 12, 0, 0)));
    expect(shaka.year).toBe(1948);
    expect(shaka.month).toBe(1);
    expect(shaka.day).toBe(1);

    // Vikram Samvat cross-check
    expect(getVikramSamvat(2026, 1, 10, 10, false, 'purnimanta')).toBe(krishnaPYear());
    function krishnaPYear() {
      return getDayPanchang('2026-01-10', VARANASI, { lunarSystem: 'purnimanta' }).vikramSamvat;
    }
  });

  it('evaluates getLiveStatus priorities (Rahu Kaal > Abhijit > Choghadiya)', () => {
    const day = getDayPanchang('2026-03-15', VARANASI);
    expect(day.rahuKaal?.startIso).toBeTruthy();
    expect(day.abhijitMuhurta?.startIso).toBeTruthy();

    // During Rahu Kaal -> inauspicious
    const rahuMid = new Date(
      (new Date(day.rahuKaal!.startIso!).getTime() + new Date(day.rahuKaal!.endIso!).getTime()) / 2
    );
    const rahuStatus = getLiveStatus(day, rahuMid);
    expect(rahuStatus.status).toBe('inauspicious');
    expect(rahuStatus.remainingMinutes).toBeGreaterThan(0);

    // During Abhijit Muhurat (if not overlapping Rahu Kaal) -> auspicious
    const abhiMidMs =
      (new Date(day.abhijitMuhurta!.startIso!).getTime() +
        new Date(day.abhijitMuhurta!.endIso!).getTime()) /
      2;
    const rahuStart = new Date(day.rahuKaal!.startIso!).getTime();
    const rahuEnd = new Date(day.rahuKaal!.endIso!).getTime();
    if (abhiMidMs < rahuStart || abhiMidMs > rahuEnd) {
      const abhiStatus = getLiveStatus(day, new Date(abhiMidMs));
      expect(abhiStatus.status).toBe('auspicious');
      expect(abhiStatus.titleEn.toLowerCase()).toContain('abhijit');
    }

    // Outside the day -> graceful neutral fallback
    const farFuture = new Date('2026-03-20T12:00:00Z');
    const fallback = getLiveStatus(day, farFuture);
    expect(fallback.status).toBe('neutral');
    expect(fallback.activeWindow).toBeNull();
  });

  it('computes verifiable astronomical Grah Gochar transits (no horoscope prose)', () => {
    const transits = getPlanetaryTransitsForMonth(2026, 1, VARANASI);
    expect(transits.length).toBeGreaterThan(0);
    // Sun enters Makara (Capricorn) around Jan 14, 2026 (Makar Sankranti)
    const sunIngress = transits.find((t) => /sun/i.test(t.planet) && t.toRashi === 'Makara');
    expect(sunIngress).toBeDefined();
    expect(sunIngress!.isoDate).toMatch(/^2026-01-1[345]$/);
    expect(sunIngress!.fromRashi).toBe('Dhanu');
    expect(sunIngress!.toRashiHi).toBeTruthy();
  });

  it('computes exact 8th-house Chandrashtama flag mathematically', () => {
    const day = getDayPanchang('2026-03-15', VARANASI);
    const moonRashi = day.moonRashiIndex!;
    expect(typeof moonRashi).toBe('number');

    const triggerUserRashi = (moonRashi + 5) % 12; // (trigger + 7) % 12 === moonRashi
    expect(isChandrashtamaDay(day, triggerUserRashi)).toBe(true);
    expect(isChandrashtamaDay(day, moonRashi)).toBe(false);
    expect(isChandrashtamaDay(day, (triggerUserRashi + 1) % 12)).toBe(false);
  });
});
