import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FamilyTithiEntry, LocationEntry, LocationShardEntry } from '../src/types';
import { ALL_STATE_CODES } from '../src/data/holidays';
import {
  escapeIcsText,
  foldIcsLine,
  generateBatchIcs,
  generateSingleEventIcs,
} from '../src/utils/icsExporter';
import {
  findGregorianDatesForTithi,
  gregorianToHinduCoords,
  resolveFamilyTithiNextDates,
} from '../src/engine/tithiMatcher';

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

const utf8Encoder = new TextEncoder();

describe('RFC 5545 .ics exporter', () => {
  it('escapes special characters and folds UTF-8 lines (including Devanagari) within 75 octets', () => {
    expect(escapeIcsText('A, B; C\\D\nE')).toBe('A\\, B\\; C\\\\D\\nE');

    const longDevanagari =
      'DESCRIPTION:दादी जी का वार्षिक श्राद्ध — कार्तिक कृष्ण पक्ष एकादशी, कृपया प्रातः संकल्प और तर्पण की तैयारी रखें।';
    const folded = foldIcsLine(longDevanagari);
    const physicalLines = folded.split('\r\n');
    expect(physicalLines.length).toBeGreaterThan(1);

    for (let i = 0; i < physicalLines.length; i++) {
      const octets = utf8Encoder.encode(physicalLines[i]).length;
      expect(octets).toBeLessThanOrEqual(75);
      if (i > 0) {
        expect(physicalLines[i].startsWith(' ')).toBe(true);
      }
    }

    // Unfolding recovers the exact original string with zero corrupted UTF-8 characters
    const unfolded = physicalLines
      .map((line, i) => (i === 0 ? line : line.slice(1)))
      .join('');
    expect(unfolded).toBe(longDevanagari);
  });

  it('generates valid single and batch VCALENDAR strings with CRLF endings', () => {
    const single = generateSingleEventIcs({
      title: 'Dadi Ji Shraddha, Varanasi; Annual',
      description: 'Pitru Paksha remembrance\nFamily gathering',
      location: 'Varanasi, UP',
      isoDate: '2026-10-06',
    });

    expect(single.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(single.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(single).toContain('VERSION:2.0\r\n');
    expect(single).toContain('PRODID:-//Mobiledarshak//Offline Indian Almanac//EN\r\n');
    expect(single).toContain('BEGIN:VEVENT\r\n');
    expect(single).toContain('END:VEVENT\r\n');
    expect(single).toContain('DTSTART;VALUE=DATE:20261006\r\n');
    expect(single).toContain('DTEND;VALUE=DATE:20261007\r\n');
    expect(single).toContain('SUMMARY:Dadi Ji Shraddha\\, Varanasi\\; Annual\r\n');

    // No bare LF outside CRLF pairs
    expect(single.replace(/\r\n/g, '')).not.toContain('\n');

    const batch = generateBatchIcs(
      [
        { title: 'Event One', isoDate: '2026-01-14' },
        {
          title: 'दीपावली पूजन (Diwali Puja) — लक्ष्मी गणेश आराधना एवं शुभ मुहूर्त',
          isoDate: '2026-11-08',
          startTime: new Date('2026-11-08T12:30:00Z'),
          endTime: new Date('2026-11-08T14:00:00Z'),
          allDay: false,
        },
      ],
      'Mobiledarshak Family Tithis'
    );

    expect(batch.match(/BEGIN:VEVENT\r\n/g)).toHaveLength(2);
    expect(batch.match(/END:VEVENT\r\n/g)).toHaveLength(2);
    expect(batch).toContain('X-WR-CALNAME:Mobiledarshak Family Tithis\r\n');
    for (const line of batch.split('\r\n')) {
      expect(utf8Encoder.encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

describe('Family Tithi Matcher (Gregorian ↔ Hindu round-trips)', () => {
  it('round-trips Gregorian → Hindu → Gregorian accurately', () => {
    const sampleIso = '2026-03-27'; // Chaitra Shukla Navami area
    const coords = gregorianToHinduCoords(sampleIso, VARANASI, 'purnimanta');

    expect(coords.masaIndex).toBeGreaterThanOrEqual(0);
    expect(coords.masaIndex).toBeLessThanOrEqual(11);
    expect(['shukla', 'krishna']).toContain(coords.paksha);
    expect(coords.tithiInPaksha).toBeGreaterThanOrEqual(1);
    expect(coords.tithiInPaksha).toBeLessThanOrEqual(15);

    const matches = findGregorianDatesForTithi({
      year: 2026,
      masaIndex: coords.masaIndex,
      paksha: coords.paksha,
      tithiInPaksha: coords.tithiInPaksha,
      lunarSystem: 'purnimanta',
      location: VARANASI,
    });

    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches.some((m) => m.isoDate === sampleIso)).toBe(true);
  });

  it('resolves a Family Tithi across 3 consecutive years (chronological & accurate)', () => {
    const entry: FamilyTithiEntry = {
      id: 'fam-1',
      title: 'Ram Navami Puja',
      category: 'puja',
      lunarSystem: 'purnimanta',
      masaIndex: 0, // Chaitra
      paksha: 'shukla',
      tithiInPaksha: 9, // Navami
      createdAt: Date.now(),
    };

    const resolved = resolveFamilyTithiNextDates(entry, '2026-01-01', VARANASI, 2);
    expect(resolved.length).toBeGreaterThanOrEqual(3);

    const years = new Set(resolved.map((r) => r.year));
    expect(years.has(2026)).toBe(true);
    expect(years.has(2027)).toBe(true);
    expect(years.has(2028)).toBe(true);

    // Dates are strictly ordered ascending and fall in Mar–Apr
    for (let i = 0; i < resolved.length; i++) {
      expect(resolved[i].isoDate).toMatch(/^\d{4}-0[34]-\d{2}$/);
      expect(resolved[i].daysUntil).toBeGreaterThanOrEqual(0);
      if (i > 0) {
        expect(resolved[i].isoDate > resolved[i - 1].isoDate).toBe(true);
      }
    }
  });
});

describe('Offline gazetteer assets integrity', () => {
  it('contains valid locations-core.json with Indian cities, NRI cities, and aliases', () => {
    const corePath = path.resolve(process.cwd(), 'public/data/locations-core.json');
    expect(fs.existsSync(corePath)).toBe(true);

    const core = JSON.parse(fs.readFileSync(corePath, 'utf8'));
    expect(Array.isArray(core.cities)).toBe(true);
    expect(core.cities.length).toBeGreaterThanOrEqual(4000);
    expect(core.cities.some((c: LocationEntry) => c.name === 'Varanasi' && c.stateCode === 'IN-UP')).toBe(true);
    expect(core.cities.some((c: LocationEntry) => c.name === 'London' && c.country === 'GB')).toBe(true);
    expect(core.aliases.banaras).toBe('Varanasi');
    expect(core.aliases.allahabad).toBe('Prayagraj');
    expect(core.aliases['वाराणसी']).toBe('Varanasi');
  });

  it('contains ALL 36 valid, non-empty State/UT location shards', () => {
    const locDir = path.resolve(process.cwd(), 'public/data/loc');
    expect(fs.existsSync(locDir)).toBe(true);

    for (const code of ALL_STATE_CODES) {
      const shardPath = path.join(locDir, `${code}.json`);
      expect(fs.existsSync(shardPath), `Missing shard ${code}.json`).toBe(true);

      const parsed = JSON.parse(fs.readFileSync(shardPath, 'utf8')) as LocationShardEntry[];
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length, `Empty shard ${code}.json`).toBeGreaterThan(0);

      const [name, district, lat, lon] = parsed[0];
      expect(typeof name).toBe('string');
      expect(typeof district).toBe('string');
      expect(typeof lat).toBe('number');
      expect(typeof lon).toBe('number');
    }
  });
});
