import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Share2, Sparkles } from 'lucide-react';
import type { DayPanchangSummary } from '../../types';
import { useSettings } from '../../store/useSettingsStore';
import { formatNumeral, getDict } from '../../data/i18n';
import {
  renderShareCard,
  shareOrDownloadCard,
  type CardLanguage,
  type CardStyle,
  type PanchangCardData,
} from '../../utils/canvasCardRenderer';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';
import { SafeAreaBottomSheet } from '../layout/SafeAreaBottomSheet';

export interface ShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: DayPanchangSummary;
  festivalNameEn?: string;
  festivalNameHi?: string;
  defaultStyle?: CardStyle;
}

export function ShareCardModal({
  isOpen,
  onClose,
  summary,
  festivalNameEn,
  festivalNameHi,
  defaultStyle,
}: ShareCardModalProps) {
  const { settings } = useSettings();
  const dict = getDict(settings.lang);
  const enDict = getDict('en');
  const hiDict = getDict('hi');

  const initialStyle: CardStyle =
    defaultStyle ?? (festivalNameEn || festivalNameHi ? 'festival' : 'panchang');

  const [style, setStyle] = useState<CardStyle>(initialStyle);
  const [cardLang, setCardLang] = useState<CardLanguage>(
    settings.lang === 'hi' ? 'hi' : 'bilingual'
  );
  const [signature, setSignature] = useState('');
  const [customWish, setCustomWish] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const renderTokenRef = useRef(0);

  // Sync default style whenever modal opens for a different date/festival.
  useEffect(() => {
    if (isOpen) {
      setStyle(defaultStyle ?? (festivalNameEn || festivalNameHi ? 'festival' : 'panchang'));
      setStatusMessage(null);
    }
  }, [isOpen, defaultStyle, festivalNameEn, festivalNameHi, summary.isoDate]);

  const cardData: PanchangCardData = useMemo(() => {
    const gregMonthEn = enDict.months.gregorian[summary.month - 1] ?? '';
    const gregMonthHi = hiDict.months.gregorian[summary.month - 1] ?? '';
    const gregorianDateEn = `${summary.day} ${gregMonthEn} ${summary.year}`;
    const gregorianDateHi = `${formatNumeral(summary.day, 'devanagari')} ${gregMonthHi} ${formatNumeral(summary.year, 'devanagari')}`;

    const hasFestival = Boolean(festivalNameEn || festivalNameHi);
    const titleEn =
      festivalNameEn || (style === 'panchang' ? '' : `${summary.tithi.name}`);
    const titleHi =
      festivalNameHi || (style === 'panchang' ? '' : `${summary.tithi.nameHi}`);

    const pakshaEn =
      summary.paksha === 'shukla' ? enDict.paksha.shukla : enDict.paksha.krishna;
    const pakshaHi =
      summary.paksha === 'shukla' ? hiDict.paksha.shukla : hiDict.paksha.krishna;

    const abhijit =
      summary.abhijitMuhurta?.start && summary.abhijitMuhurta?.end
        ? `${summary.abhijitMuhurta.start} – ${summary.abhijitMuhurta.end}`
        : undefined;
    const rahu =
      summary.rahuKaal?.start && summary.rahuKaal?.end
        ? `${summary.rahuKaal.start} – ${summary.rahuKaal.end}`
        : undefined;

    const moonPhase = summary.moonPhase ?? 0.5;
    const illumination =
      typeof summary.moonIllumination === 'number'
        ? summary.moonIllumination
        : Math.max(0, Math.min(1, 1 - Math.abs(moonPhase - 0.5) * 2));

    const trimmedWish = customWish.trim();

    return {
      isoDate: summary.isoDate,
      gregorianDateEn,
      gregorianDateHi,
      weekdayEn: summary.weekdayName,
      weekdayHi: summary.weekdayNameHi,
      titleEn: titleEn || `${summary.tithi.name}`,
      titleHi: titleHi || `${summary.tithi.nameHi}`,
      wishEn:
        trimmedWish ||
        (hasFestival
          ? enDict.shareCard.defaultWishes.festival
          : enDict.shareCard.defaultWishes.general),
      wishHi:
        trimmedWish ||
        (hasFestival
          ? hiDict.shareCard.defaultWishes.festival
          : hiDict.shareCard.defaultWishes.general),
      locationName: settings.location.name,
      tithiEn: summary.tithi.name,
      tithiHi: summary.tithi.nameHi,
      nakshatraEn: summary.nakshatra.name,
      nakshatraHi: summary.nakshatra.nameHi,
      yogaEn: summary.yoga.name,
      yogaHi: summary.yoga.nameHi,
      sunrise: summary.sunrise ?? undefined,
      sunset: summary.sunset ?? undefined,
      abhijitMuhurat: abhijit,
      rahuKaal: rahu,
      hinduMonthEn: summary.masaName,
      hinduMonthHi: summary.masaNameHi,
      pakshaEn,
      pakshaHi,
      samvat:
        summary.vikramSamvat > 0 ? `VS ${summary.vikramSamvat}` : undefined,
      moonIllumination: illumination,
      moonWaxing: summary.paksha === 'shukla',
    };
  }, [
    summary,
    festivalNameEn,
    festivalNameHi,
    style,
    customWish,
    settings.location.name,
    enDict,
    hiDict,
  ]);

  // Debounced live canvas preview rendering
  useEffect(() => {
    if (!isOpen) return;
    const token = ++renderTokenRef.current;
    setRendering(true);

    const timer = window.setTimeout(() => {
      renderShareCard({
        style,
        lang: cardLang,
        data: cardData,
        signature: signature.trim() || undefined,
      })
        .then((res) => {
          if (token !== renderTokenRef.current) return;
          setPreviewUrl(res.dataUrl);
          setCardBlob(res.blob);
        })
        .catch(() => {
          if (token !== renderTokenRef.current) return;
          setPreviewUrl('');
          setCardBlob(null);
        })
        .finally(() => {
          if (token === renderTokenRef.current) {
            setRendering(false);
          }
        });
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isOpen, style, cardLang, cardData, signature]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const handleShareOrDownload = async () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(12, settings.soundHapticsEnabled);
    setSharing(true);

    try {
      let blob = cardBlob;
      if (!blob) {
        const res = await renderShareCard({
          style,
          lang: cardLang,
          data: cardData,
          signature: signature.trim() || undefined,
        });
        blob = res.blob;
        setCardBlob(res.blob);
        setPreviewUrl(res.dataUrl);
      }

      const filename = `mobiledarshak-${summary.isoDate}-${style}.png`;
      const shareTitle =
        festivalNameEn || festivalNameHi || `Panchang • ${summary.isoDate}`;
      const shareText = `${shareTitle} (${settings.location.name}) — Mobiledarshak`;

      const outcome = await shareOrDownloadCard(blob, filename, shareTitle, shareText);
      if (outcome === 'shared') {
        showToast(dict.shareCard.shareSuccess);
      } else if (outcome === 'downloaded') {
        showToast(
          settings.lang === 'hi'
            ? 'PNG कार्ड डाउनलोड हो गया!'
            : 'Saved PNG!'
        );
      }
    } finally {
      setSharing(false);
    }
  };

  const styleOptions: Array<{ key: CardStyle; label: string }> = [
    { key: 'festival', label: dict.shareCard.styles.festival },
    { key: 'panchang', label: dict.shareCard.styles.panchang },
    { key: 'minimal', label: dict.shareCard.styles.minimal },
  ];

  const langOptions: Array<{ key: CardLanguage; label: string }> = [
    { key: 'bilingual', label: dict.shareCard.langBilingual },
    { key: 'hi', label: dict.shareCard.langHi },
    { key: 'en', label: dict.shareCard.langEn },
  ];

  return (
    <SafeAreaBottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={dict.shareCard.title}
      subtitle={`${summary.isoDate} • ${settings.location.name}`}
      maxWidthClass="md:max-w-xl"
    >
      <div className="space-y-4">
        {/* Live Canvas Preview */}
        <div
          className="relative mx-auto w-full max-w-[260px] aspect-[4/5] rounded-2xl overflow-hidden border"
          style={{
            backgroundColor: 'var(--surface-muted)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={dict.shareCard.preview}
              className="w-full h-full object-cover block"
            />
          ) : (
            <div
              className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs"
              style={{ color: 'var(--ink-muted)' }}
            >
              <Sparkles className="w-5 h-5 animate-pulse" />
              <span>{dict.shareCard.generating}</span>
            </div>
          )}

          {rendering && previewUrl && (
            <div
              className="absolute top-2.5 right-2.5 px-2 py-1 rounded-full text-[10px] font-semibold"
              style={{
                backgroundColor: 'rgba(11, 16, 32, 0.7)',
                color: '#FFFFFF',
              }}
            >
              {dict.shareCard.generating}
            </div>
          )}
        </div>

        {/* Style selector */}
        <div>
          <label
            className="block text-xs font-semibold mb-1.5"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {dict.shareCard.style}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {styleOptions.map((opt) => {
              const active = style === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    playTapTick(settings.soundHapticsEnabled);
                    setStyle(opt.key);
                  }}
                  aria-pressed={active}
                  className="px-2 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-muted)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                    minHeight: 'auto',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Card Language selector */}
        <div>
          <label
            className="block text-xs font-semibold mb-1.5"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {dict.shareCard.language}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {langOptions.map((opt) => {
              const active = cardLang === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    playTapTick(settings.soundHapticsEnabled);
                    setCardLang(opt.key);
                  }}
                  aria-pressed={active}
                  className="px-2 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-muted)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                    minHeight: 'auto',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Signature & optional custom wish */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="md-card-signature"
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {dict.shareCard.signature}
            </label>
            <input
              id="md-card-signature"
              type="text"
              value={signature}
              maxLength={40}
              onChange={(e) => setSignature(e.target.value)}
              placeholder={dict.shareCard.signaturePlaceholder}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="md-card-wish"
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {dict.shareCard.customWish}
            </label>
            <input
              id="md-card-wish"
              type="text"
              value={customWish}
              maxLength={100}
              onChange={(e) => setCustomWish(e.target.value)}
              placeholder={dict.shareCard.customWishPlaceholder}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            />
          </div>
        </div>

        {/* Inline status toast */}
        {statusMessage && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--auspicious-soft)',
              color: 'var(--auspicious)',
            }}
          >
            <Check className="w-4 h-4" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Primary Share / Download CTA */}
        <button
          type="button"
          onClick={handleShareOrDownload}
          disabled={sharing}
          className="w-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: '#FFFFFF',
          }}
        >
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
            <>
              <Share2 className="w-4 h-4" />
              <span>{dict.shareCard.shareImage}</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>{dict.shareCard.downloadPng}</span>
            </>
          )}
        </button>
      </div>
    </SafeAreaBottomSheet>
  );
}
