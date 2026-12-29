import { useEffect, useMemo, useState } from 'react';
import type { AppLanguage, TimingWindow } from '../../types';

export interface TimelineBarProps {
  sunrise: string | null;
  sunset: string | null;
  brahmaMuhurta?: TimingWindow | null;
  abhijitMuhurta?: TimingWindow | null;
  rahuKaal?: TimingWindow | null;
  yamaganda?: TimingWindow | null;
  gulikaKaal?: TimingWindow | null;
  choghadiyaDay?: TimingWindow[];
  isToday?: boolean;
  lang?: AppLanguage;
  formatNum?: (value: string | number) => string;
  /** Optional minutes-since-midnight override for previews/tests */
  currentMinutesOverride?: number;
  onSelectWindow?: (window: TimingWindow) => void;
  className?: string;
}

const DEFAULT_MEANINGS: Record<string, { en: string; hi: string }> = {
  amrit: {
    en: 'Most auspicious window — ideal for prayers, journeys, and starting important work.',
    hi: 'सर्वोत्तम शुभ समय — पूजा, यात्रा और महत्वपूर्ण कार्य आरंभ करने के लिए उत्तम।',
  },
  shubh: {
    en: 'Auspicious period favored for ceremonies, learning, and family milestones.',
    hi: 'शुभ कार्य, अध्ययन और पारिवारिक आयोजनों के लिए अनुकूल समय।',
  },
  labh: {
    en: 'Beneficial window for business, financial decisions, and productive gains.',
    hi: 'व्यापार, धन संबंधी निर्णय और लाभकारी कार्यों के लिए उत्तम समय।',
  },
  char: {
    en: 'Dynamic, neutral-good period best suited for travel and routine movement.',
    hi: 'यात्रा और चलायमान कार्यों के लिए उपयुक्त समय।',
  },
  udveg: {
    en: 'Mildly unsettled period — avoid rushing major commitments if avoidable.',
    hi: 'अस्थिर समय — बड़े नए निर्णयों को यथासंभव टालना बेहतर है।',
  },
  rog: {
    en: 'Challenging period — stick to gentle routine work or rest.',
    hi: 'प्रतिकूल समय — केवल सामान्य दैनिक कार्य या विश्राम रखें।',
  },
  kaal: {
    en: 'Inauspicious period — pause new ventures or auspicious ceremonies.',
    hi: 'अशुभ समय — नए शुभ कार्य शुरू करने से बचें।',
  },
  brahma: {
    en: 'Pre-sunrise stillness ideal for meditation, study, prayer, and quiet planning.',
    hi: 'सूर्योदय से पूर्व का शांत समय — ध्यान, साधना और अध्ययन के लिए सर्वश्रेष्ठ।',
  },
  abhijit: {
    en: 'Highly auspicious midday window capable of offsetting mild timing flaws.',
    hi: 'मध्याह्न का अत्यंत शुभ मुहूर्त — अधिकांश शुभ कार्यों के लिए उत्तम।',
  },
  rahu: {
    en: 'Traditionally avoided for launching new ventures, contracts, or auspicious rituals.',
    hi: 'नए शुभ कार्य, अनुबंध या यात्रा आरंभ करने के लिए परंपरागत रूप से वर्जित।',
  },
  yamaganda: {
    en: 'Cautionary window — avoid starting journeys or key undertakings.',
    hi: 'सावधानी का समय — नई यात्रा या महत्वपूर्ण शुरुआत से बचें।',
  },
  gulika: {
    en: 'Neutral-caution period; repeating tasks are fine, new starts often avoided.',
    hi: 'मिश्रित समय — नियमित कार्य ठीक हैं, नए शुभ आरंभ प्रायः टाले जाते हैं।',
  },
};

function parseTimeToMinutes(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase();
  const match = /(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/.exec(cleaned);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3];
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;

  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function getSegmentMeaning(win: TimingWindow, lang: AppLanguage): string {
  if (lang === 'hi' && win.descriptionHi) return win.descriptionHi;
  if (lang === 'en' && win.description) return win.description;

  const key = win.name.toLowerCase();
  for (const token of Object.keys(DEFAULT_MEANINGS)) {
    if (key.includes(token)) {
      return DEFAULT_MEANINGS[token][lang];
    }
  }
  return lang === 'hi'
    ? 'दैनिक पंचांग समय खंड।'
    : 'Daily Panchang timing window.';
}

function getChoghadiyaColor(win: TimingWindow): { bg: string; label: string; border: string } {
  const n = win.name.toLowerCase();
  if (n.includes('amrit') || n.includes('shubh') || n.includes('labh')) {
    return {
      bg: 'var(--auspicious)',
      border: 'var(--auspicious)',
      label: '#FFFFFF',
    };
  }
  if (n.includes('char')) {
    return {
      bg: 'var(--marigold)',
      border: 'var(--marigold)',
      label: '#1F1B16',
    };
  }
  if (n.includes('kaal')) {
    return {
      bg: 'var(--caution)',
      border: 'var(--caution)',
      label: '#FFFFFF',
    };
  }
  // Udveg / Rog (neutral muted tone)
  return {
    bg: 'var(--border-strong)',
    border: 'var(--border-strong)',
    label: 'var(--ink)',
  };
}

function shortLabel(name: string): string {
  const first = name.trim().split(/\s+/)[0] || name;
  return first.length > 7 ? first.slice(0, 6) + '.' : first;
}

/**
 * Interactive Sunrise-to-Sunset horizontal timeline bar displaying Brahma Muhurat,
 * Day Choghadiya segments, Abhijit Muhurat, Rahu Kaal, Yamaganda, Gulika Kaal,
 * and a live "Now" marker when viewing today.
 */
export function TimelineBar({
  sunrise,
  sunset,
  brahmaMuhurta,
  abhijitMuhurta,
  rahuKaal,
  yamaganda,
  gulikaKaal,
  choghadiyaDay = [],
  isToday = false,
  lang = 'en',
  formatNum = (v) => String(v),
  currentMinutesOverride,
  onSelectWindow,
  className = '',
}: TimelineBarProps) {
  const [selected, setSelected] = useState<TimingWindow | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    if (typeof currentMinutesOverride === 'number') return currentMinutesOverride;
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    if (typeof currentMinutesOverride === 'number') {
      setNowMinutes(currentMinutesOverride);
      return;
    }
    if (!isToday) return;
    const tick = () => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    };
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [isToday, currentMinutesOverride]);

  const riseMin = parseTimeToMinutes(sunrise) ?? 6 * 60;
  const setMinRaw = parseTimeToMinutes(sunset) ?? 18 * 60;
  const span = Math.max(60, setMinRaw - riseMin);

  const toPercent = (min: number | null): number | null => {
    if (min === null) return null;
    return Math.max(0, Math.min(100, ((min - riseMin) / span) * 100));
  };

  const rangeStyle = (win?: TimingWindow | null): { left: string; width: string } | null => {
    if (!win?.start || !win?.end) return null;
    const s = parseTimeToMinutes(win.start);
    const e = parseTimeToMinutes(win.end);
    if (s === null || e === null || e <= s) return null;
    const leftPct = toPercent(s);
    const rightPct = toPercent(e);
    if (leftPct === null || rightPct === null || rightPct <= leftPct) return null;
    return { left: `${leftPct}%`, width: `${Math.max(2, rightPct - leftPct)}%` };
  };

  const nowPct = useMemo(() => {
    if (!isToday) return null;
    if (nowMinutes < riseMin || nowMinutes > riseMin + span) return null;
    return ((nowMinutes - riseMin) / span) * 100;
  }, [isToday, nowMinutes, riseMin, span]);

  const handleSelect = (win: TimingWindow) => {
    setSelected((prev) => (prev?.name === win.name && prev?.start === win.start ? null : win));
    onSelectWindow?.(win);
  };

  const overlays: Array<{
    key: string;
    win: TimingWindow;
    labelEn: string;
    labelHi: string;
    color: string;
  }> = [];

  if (abhijitMuhurta?.start && abhijitMuhurta?.end) {
    overlays.push({
      key: 'abhijit',
      win: abhijitMuhurta,
      labelEn: 'Abhijit',
      labelHi: 'अभिजित',
      color: 'var(--auspicious)',
    });
  }
  if (rahuKaal?.start && rahuKaal?.end) {
    overlays.push({
      key: 'rahu',
      win: rahuKaal,
      labelEn: 'Rahu Kaal',
      labelHi: 'राहु काल',
      color: 'var(--caution)',
    });
  }
  if (yamaganda?.start && yamaganda?.end) {
    overlays.push({
      key: 'yama',
      win: yamaganda,
      labelEn: 'Yamaganda',
      labelHi: 'यमगण्ड',
      color: 'var(--marigold)',
    });
  }
  if (gulikaKaal?.start && gulikaKaal?.end) {
    overlays.push({
      key: 'gulika',
      win: gulikaKaal,
      labelEn: 'Gulika',
      labelHi: 'गुलिक',
      color: 'var(--ink-muted)',
    });
  }

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 ${className}`}
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Header row with Brahma Muhurat chip & sunrise/sunset endpoints */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
          <span className="tabular-nums">
            {lang === 'hi' ? 'सूर्योदय' : 'Sunrise'}{' '}
            <strong style={{ color: 'var(--ink)' }}>{formatNum(sunrise ?? '—')}</strong>
          </span>
          <span aria-hidden="true" style={{ color: 'var(--border-strong)' }}>→</span>
          <span className="tabular-nums">
            {lang === 'hi' ? 'सूर्यास्त' : 'Sunset'}{' '}
            <strong style={{ color: 'var(--ink)' }}>{formatNum(sunset ?? '—')}</strong>
          </span>
        </div>

        {brahmaMuhurta?.start && (
          <button
            type="button"
            onClick={() => handleSelect(brahmaMuhurta)}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-transform active:scale-95 tabular-nums cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border)',
              color: 'var(--accent)',
              minHeight: 'auto',
            }}
          >
            {lang === 'hi' ? 'ब्रह्म मुहूर्त' : 'Brahma'}: {formatNum(brahmaMuhurta.start)}
          </button>
        )}
      </div>

      {/* Main horizontal Day Choghadiya bar */}
      <div className="relative pt-3 pb-1">
        {/* Live "Now" marker pin */}
        {nowPct !== null && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-20 flex flex-col items-center"
            style={{ left: `${nowPct}%`, transform: 'translateX(-50%)' }}
            aria-label={lang === 'hi' ? 'वर्तमान समय' : 'Current time'}
          >
            <span
              className="px-1.5 py-0.5 rounded text-[9px] font-bold leading-none shadow-sm"
              style={{
                backgroundColor: 'var(--accent)',
                color: '#FFFFFF',
              }}
            >
              {lang === 'hi' ? 'अभी' : 'NOW'}
            </span>
            <span
              className="w-0.5 flex-1"
              style={{
                backgroundColor: 'var(--accent)',
                boxShadow: '0 0 8px var(--accent)',
              }}
            />
          </div>
        )}

        <div
          className="relative flex w-full h-10 rounded-xl overflow-hidden border"
          style={{ borderColor: 'var(--border)' }}
          role="group"
          aria-label={lang === 'hi' ? 'दिन का चौघड़िया समय' : 'Day Choghadiya timeline'}
        >
          {choghadiyaDay.length > 0 ? (
            choghadiyaDay.map((seg, idx) => {
              const palette = getChoghadiyaColor(seg);
              const isSelected = selected?.name === seg.name && selected?.start === seg.start;
              const segTitle = lang === 'hi' && seg.nameHi ? seg.nameHi : seg.name;
              return (
                <button
                  key={`${seg.name}-${idx}`}
                  type="button"
                  onClick={() => handleSelect(seg)}
                  title={`${segTitle}: ${seg.start ?? ''} – ${seg.end ?? ''}`}
                  aria-pressed={isSelected}
                  className="flex-1 min-w-0 flex items-center justify-center px-0.5 text-[10px] font-semibold transition-opacity cursor-pointer focus:z-10"
                  style={{
                    backgroundColor: palette.bg,
                    color: palette.label,
                    opacity: isSelected ? 1 : 0.86,
                    borderRight:
                      idx < choghadiyaDay.length - 1 ? '1px solid rgba(255,255,255,0.28)' : 'none',
                    outline: isSelected ? '2px solid var(--ink)' : 'none',
                    outlineOffset: '-2px',
                    minHeight: 'auto',
                  }}
                >
                  <span className="truncate">{shortLabel(segTitle)}</span>
                </button>
              );
            })
          ) : (
            <div
              className="flex-1 flex items-center justify-center text-xs"
              style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}
            >
              {lang === 'hi' ? 'चौघड़िया उपलब्ध नहीं' : 'Day timeline'}
            </div>
          )}
        </div>
      </div>

      {/* Overlay tracks for Abhijit / Rahu Kaal / Yamaganda / Gulika Kaal */}
      {overlays.length > 0 && (
        <div className="mt-2.5 space-y-1.5">
          {overlays.map(({ key, win, labelEn, labelHi, color }) => {
            const pos = rangeStyle(win);
            if (!pos) return null;
            const isSelected = selected?.name === win.name && selected?.start === win.start;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelect(win)}
                className="w-full flex items-center gap-2 text-left group cursor-pointer"
                style={{ minHeight: 'auto' }}
              >
                <span
                  className="w-20 shrink-0 text-[10px] font-semibold truncate"
                  style={{ color: isSelected ? 'var(--ink)' : 'var(--ink-secondary)' }}
                >
                  {lang === 'hi' ? labelHi : labelEn}
                </span>
                <div
                  className="relative flex-1 h-2.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--surface-muted)' }}
                >
                  <span
                    className="absolute top-0 bottom-0 rounded-full transition-transform group-hover:scale-y-125"
                    style={{
                      left: pos.left,
                      width: pos.width,
                      backgroundColor: color,
                      opacity: isSelected ? 1 : 0.82,
                    }}
                  />
                </div>
                <span
                  className="text-[10px] tabular-nums shrink-0 w-24 text-right"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {formatNum(win.start ?? '')}–{formatNum(win.end ?? '')}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected segment explanation panel */}
      {selected ? (
        <div
          className="mt-3 rounded-xl border px-3 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--surface-muted)',
            borderColor: 'var(--border)',
            color: 'var(--ink)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <strong className="text-[13px]">
              {lang === 'hi' && selected.nameHi ? selected.nameHi : selected.name}
            </strong>
            <span className="tabular-nums font-semibold" style={{ color: 'var(--accent)' }}>
              {formatNum(selected.start ?? '—')} – {formatNum(selected.end ?? '—')}
            </span>
          </div>
          <p className="m-0 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {getSegmentMeaning(selected, lang)}
          </p>
        </div>
      ) : (
        <p className="mt-2.5 mb-0 text-[11px] text-center" style={{ color: 'var(--ink-muted)' }}>
          {lang === 'hi'
            ? 'सटीक समय और अर्थ जानने के लिए किसी भी खंड पर टैप करें।'
            : 'Tap any segment or window above to see exact times and meaning.'}
        </p>
      )}
    </div>
  );
}
