import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Coffee,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { getDict } from '../../data/i18n';
import { useSettings } from '../../store/useSettingsStore';
import { JargonTooltip } from './JargonTooltip';

export interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BP_WEBSITE_URL = 'https://bp-atelier.github.io/';
const BP_PAYEE_NAME = 'Bishal Poonia';
const BP_UPI_ID = '7742059898@PTYES';
const BP_UPI_NOTE = 'Tip for Mobiledarshak';
const BP_UPI_DEEP_LINK = `upi://pay?pa=${encodeURIComponent(BP_UPI_ID)}&pn=${encodeURIComponent(
  BP_PAYEE_NAME,
)}&tn=${encodeURIComponent(BP_UPI_NOTE)}&cu=INR`;
const BP_BMC_URL = 'https://buymeacoffee.com/beeshoepew';

export function AboutModal({ isOpen, onClose }: AboutModalProps) {
  const { settings } = useSettings();
  const dict = getDict(settings.lang);
  const isHi = settings.lang === 'hi';

  const [tipOpen, setTipOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setTipOpen(false);
      setCopied(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (tipOpen) {
          setTipOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, tipOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(BP_UPI_ID);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = BP_UPI_ID;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tipOpen ? 'tip-modal-title' : 'about-modal-title'}
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={dict.app.close}
        onClick={() => (tipOpen ? setTipOpen(false) : onClose())}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      {/* Send a Tip compact scrollbar-free modal */}
      {tipOpen ? (
        <div
          className="relative flex w-full max-w-sm flex-col rounded-t-3xl border border-b-0 px-5 py-4 sm:rounded-3xl sm:border-b"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--ink)',
            boxShadow: 'var(--shadow-sheet)',
            maxHeight: 'calc(100dvh - 24px)',
          }}
        >
          <button
            type="button"
            onClick={() => setTipOpen(false)}
            aria-label={dict.app.close}
            className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)', minHeight: 'auto' }}
          >
            <X className="h-4 w-4" />
          </button>

          <div className="text-center pr-6 sm:pr-0">
            <p
              className="m-0 text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent)' }}
            >
              {isHi ? 'कृतज्ञता सहित' : 'With Gratitude'}
            </p>
            <h2 id="tip-modal-title" className="m-0 mt-0.5 text-lg font-bold leading-tight">
              {isHi ? 'सहयोग करें' : 'Send a Tip'}
            </h2>
            <p className="m-0 mt-1 text-xs leading-snug" style={{ color: 'var(--ink-secondary)' }}>
              {isHi
                ? 'मोबाइलदर्शक हमेशा विज्ञापन-मुक्त व ऑफ़लाइन रहेगा।'
                : 'Mobiledarshak stays offline and ad-free. Support is purely optional.'}
            </p>
          </div>

          {/* Centered QR card */}
          <div
            className="mx-auto mt-3 flex flex-col items-center rounded-2xl border p-2.5"
            style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--border)' }}
          >
            <img
              src="./upi-qr.png"
              alt="UPI QR code for Bishal Poonia"
              className="block rounded-lg object-contain"
              style={{ width: 'clamp(128px, 22vh, 160px)', height: 'clamp(128px, 22vh, 160px)' }}
            />
            <span className="mt-1.5 text-[10px] font-semibold tracking-wide text-neutral-600">
              GPay · PhonePe · Paytm · BHIM
            </span>
          </div>

          {/* 3-row details card */}
          <div
            className="mt-3 divide-y rounded-2xl border text-xs"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--ink-muted)' }}>
                {isHi ? 'प्राप्तकर्ता' : 'Payee Name'}
              </span>
              <span className="font-semibold">{BP_PAYEE_NAME}</span>
            </div>

            <div className="flex items-center justify-between gap-2 px-3 py-1.5" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--ink-muted)' }}>UPI ID</span>
              <div className="flex items-center gap-1.5">
                <code className="font-mono text-[11px] font-semibold">{BP_UPI_ID}</code>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: copied ? 'var(--auspicious-soft)' : 'var(--surface)',
                    borderColor: copied ? 'var(--auspicious)' : 'var(--border-strong)',
                    color: copied ? 'var(--auspicious)' : 'var(--ink)',
                    minHeight: 'auto',
                  }}
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'कॉपी' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-3 py-2" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--ink-muted)' }}>{isHi ? 'नोट' : 'Note'}</span>
              <span className="font-medium">{BP_UPI_NOTE}</span>
            </div>
          </div>

          {/* 2-col Action buttons */}
          <div className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
            <a
              href={BP_UPI_DEEP_LINK}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--surface)' }}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>{isHi ? 'UPI ऐप खोलें' : 'Open UPI App'}</span>
            </a>
            <a
              href={BP_BMC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold no-underline"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink)',
              }}
            >
              <Coffee className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--marigold)' }} />
              <span>Buy Me a Coffee</span>
            </a>
          </div>

          <p className="m-0 mt-2.5 text-center text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {isHi
              ? 'आपकी उदारता और सहयोग के लिए हार्दिक धन्यवाद।'
              : 'Thank you sincerely for your kindness and support.'}
          </p>
        </div>
      ) : (
        /* Main About Modal */
        <div
          className="relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-3xl border border-b-0 sm:rounded-3xl sm:border-b"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--ink)',
            boxShadow: 'var(--shadow-sheet)',
          }}
        >
          {/* Sticky Header */}
          <div
            className="flex items-center justify-between border-b px-5 py-4"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3">
              <img
                src="./icons/icon-192.png"
                alt={APP_CONFIG.appName}
                width={44}
                height={44}
                className="h-11 w-11 rounded-xl border object-cover"
                style={{ borderColor: 'var(--border)' }}
              />
              <div>
                <h2 id="about-modal-title" className="text-base font-bold leading-tight">
                  {isHi ? APP_CONFIG.appNameHi : APP_CONFIG.appName}
                </h2>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {dict.settings.version} {APP_CONFIG.version} •{' '}
                  {isHi ? APP_CONFIG.appName : APP_CONFIG.appNameHi}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={dict.app.close}
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="overflow-y-auto px-5 py-4 pb-safe space-y-4">
            {/* Manifesto */}
            <div
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
            >
              <p className="text-sm font-semibold leading-relaxed" style={{ color: 'var(--ink)' }}>
                {dict.about.tagline}
              </p>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {dict.about.story}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{ backgroundColor: 'var(--auspicious-soft)', color: 'var(--auspicious)' }}
                >
                  <WifiOff className="h-3 w-3" />
                  {isHi ? '100% ऑफ़लाइन' : '100% Offline'}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {isHi ? 'कोई विज्ञापन नहीं' : 'No Ads'}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{ backgroundColor: 'var(--marigold-soft)', color: 'var(--marigold)' }}
                >
                  <Sparkles className="h-3 w-3" />
                  {isHi ? 'कोई राशिफल नहीं' : 'No Rashifal'}
                </span>
              </div>
            </div>

            {/* BP Atelier Website & Send a Tip Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={BP_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold no-underline transition-colors"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink)',
                }}
              >
                <Globe className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{isHi ? 'मेरी वेबसाइट' : 'My Website'}</span>
                <ExternalLink className="h-3 w-3 opacity-60 shrink-0" />
              </a>

              <button
                type="button"
                onClick={() => setTipOpen(true)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer transition-opacity active:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--surface)',
                }}
              >
                <Heart className="h-4 w-4 shrink-0" />
                <span>{isHi ? 'सहयोग करें' : 'Send a Tip'}</span>
              </button>
            </div>

            {/* Astronomy Methodology */}
            <section
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface-elevated)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <h3 className="text-sm font-bold">
                  {isHi ? 'खगोलीय गणना पद्धति' : 'Astronomy Methodology'}
                </h3>
              </div>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                <li className="flex items-start justify-between gap-2">
                  <span>
                    <strong style={{ color: 'var(--ink)' }}>
                      {isHi ? 'लाहिड़ी अयनांश (चित्रा पक्ष)' : 'Lahiri Ayanamsa (Chitra Paksha)'}
                    </strong>{' '}
                    —{' '}
                    {isHi
                      ? 'भारत सरकार द्वारा मान्य निरयण खगोलीय गणना।'
                      : 'Standard sidereal reference used across Indian almanacs.'}
                  </span>
                  <JargonTooltip termKey="lahiri_ayanamsa" />
                </li>
                <li className="flex items-start justify-between gap-2">
                  <span>
                    <strong style={{ color: 'var(--ink)' }}>
                      {isHi ? 'उदया तिथि नियम' : 'Udaya Tithi Rule'}
                    </strong>{' '}
                    —{' '}
                    {isHi
                      ? 'चुने गए शहर के स्थानीय सूर्योदय के समय की सक्रिय तिथि।'
                      : 'Tithi active at local sunrise governs the day, with Pradosh/Nishita overrides for key festivals.'}
                  </span>
                  <JargonTooltip termKey="udaya_tithi" />
                </li>
              </ul>
            </section>

            {/* Privacy */}
            <section
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface-elevated)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" style={{ color: 'var(--auspicious)' }} />
                <h3 className="text-sm font-bold">{dict.about.privacyTitle}</h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {dict.about.privacyDesc}
              </p>
            </section>

            {/* Attribution & Open Credits */}
            <section
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface-elevated)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" style={{ color: 'var(--marigold)' }} />
                <h3 className="text-sm font-bold">{dict.about.creditsTitle}</h3>
              </div>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>@ishubhamx/panchangam-js</strong> —{' '}
                  {isHi
                    ? 'डिवाइस के भीतर स्थानीय पंचांग, मुहूर्त व ग्रह गणना इंजन।'
                    : 'Local on-device astronomical Panchang & ephemeris calculation engine.'}
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>GeoNames (CC-BY 4.0) & OpenStreetMap (ODbL-1.0)</strong>{' '}
                  —{' '}
                  {isHi
                    ? 'भारतीय व प्रवासी शहरों का ऑफ़लाइन स्थान डेटासेट।'
                    : 'Offline Indian & NRI location gazetteer derived from open geographic datasets.'}
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Plus Jakarta Sans & Noto Sans Devanagari</strong>{' '}
                  — {isHi ? 'SIL OFL मुक्त फ़ॉन्ट, ऐप में स्थानीय रूप से शामिल।' : 'SIL OFL fonts bundled locally for offline reading.'}
                </li>
              </ul>
            </section>

            <p className="pb-2 text-center text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {dict.about.madeInIndia}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
