/**
 * RFC 5545 compliant iCalendar (.ics) exporter for Mobiledarshak.
 * Pure TypeScript with zero DOM dependencies in generate* functions so it
 * runs cleanly in both browsers and Node/Vitest environments.
 */

export interface IcsEventInput {
  uid?: string;
  title: string;
  description?: string;
  location?: string;
  /** Gregorian date in YYYY-MM-DD format */
  isoDate: string;
  /** Optional start timestamp for timed events */
  startTime?: Date;
  /** Optional end timestamp for timed events */
  endTime?: Date;
  /** Force all-day event (defaults to true when startTime is omitted) */
  allDay?: boolean;
}

const CRLF = '\r\n';
const PRODID = '-//Mobiledarshak//Offline Indian Almanac//EN';
const MAX_LINE_OCTETS = 75;

const utf8Encoder = new TextEncoder();

/**
 * Escapes text values per RFC 5545 Section 3.3.11:
 * backslash, semicolon, comma, and newlines.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/**
 * Folds a single RFC 5545 content line so no line exceeds 75 UTF-8 octets,
 * without ever splitting a multi-byte UTF-8 character or surrogate pair.
 */
export function foldIcsLine(line: string): string {
  if (utf8Encoder.encode(line).length <= MAX_LINE_OCTETS) {
    return line;
  }

  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = MAX_LINE_OCTETS;

  // Iterating with for..of iterates Unicode code points (safe for surrogate pairs).
  for (const char of line) {
    const charBytes = utf8Encoder.encode(char).length;
    if (currentBytes + charBytes > limit && current.length > 0) {
      parts.push(current);
      current = char;
      currentBytes = charBytes;
      // Continuation lines start with a single space (1 octet), leaving 74 octets.
      limit = MAX_LINE_OCTETS - 1;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  if (current.length > 0) {
    parts.push(current);
  }

  return parts.join(`${CRLF} `);
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Formats a Date as UTC basic RFC 5545 timestamp: YYYYMMDDTHHMMSSZ */
function formatUtcDateTime(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

/** Parses YYYY-MM-DD strictly into compact YYYYMMDD and next-day YYYYMMDD */
function parseIsoDateRange(isoDate: string): { start: string; nextDay: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid isoDate for ICS export: "${isoDate}" (expected YYYY-MM-DD)`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const startUtc = new Date(Date.UTC(year, month - 1, day));
  const nextUtc = new Date(Date.UTC(year, month - 1, day + 1));

  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;

  return { start: fmt(startUtc), nextDay: fmt(nextUtc) };
}

/** Deterministic FNV-1a hex hash for fallback event UIDs */
function stableHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function buildVEventLines(event: IcsEventInput, dtStamp: string): string[] {
  const isAllDay = event.allDay ?? !event.startTime;
  const uid =
    event.uid?.trim() ||
    `${event.isoDate.replace(/-/g, '')}-${stableHash(`${event.isoDate}|${event.title}`)}@mobiledarshak.local`;

  const lines: string[] = [
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${dtStamp}`,
  ];

  if (isAllDay || !event.startTime) {
    const { start, nextDay } = parseIsoDateRange(event.isoDate);
    lines.push(`DTSTART;VALUE=DATE:${start}`);
    lines.push(`DTEND;VALUE=DATE:${nextDay}`);
  } else {
    const startDate = event.startTime;
    const endDate =
      event.endTime && event.endTime.getTime() > startDate.getTime()
        ? event.endTime
        : new Date(startDate.getTime() + 60 * 60 * 1000);
    lines.push(`DTSTART:${formatUtcDateTime(startDate)}`);
    lines.push(`DTEND:${formatUtcDateTime(endDate)}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(event.title)}`);

  if (event.description && event.description.trim().length > 0) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description.trim())}`);
  }

  if (event.location && event.location.trim().length > 0) {
    lines.push(`LOCATION:${escapeIcsText(event.location.trim())}`);
  }

  lines.push('STATUS:CONFIRMED');
  lines.push('TRANSP:TRANSPARENT');
  lines.push('END:VEVENT');

  return lines;
}

function serializeLines(rawLines: string[]): string {
  return rawLines.map(foldIcsLine).join(CRLF) + CRLF;
}

/**
 * Generates a single-event RFC 5545 .ics string.
 */
export function generateSingleEventIcs(event: IcsEventInput): string {
  const dtStamp = formatUtcDateTime(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...buildVEventLines(event, dtStamp),
    'END:VCALENDAR',
  ];
  return serializeLines(lines);
}

/**
 * Generates a multi-event RFC 5545 .ics string.
 */
export function generateBatchIcs(
  events: IcsEventInput[],
  calendarName = 'Mobiledarshak Calendar'
): string {
  const dtStamp = formatUtcDateTime(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const event of events) {
    lines.push(...buildVEventLines(event, dtStamp));
  }

  lines.push('END:VCALENDAR');
  return serializeLines(lines);
}

/**
 * Triggers a browser file download for an .ics string.
 * Safely no-ops if called outside a browser DOM environment.
 */
export function downloadIcsFile(icsContent: string, filename: string): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }

  const safeName = filename.toLowerCase().endsWith('.ics') ? filename : `${filename}.ics`;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}
