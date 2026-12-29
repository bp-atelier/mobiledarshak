import { useEffect } from 'react';
import { BookOpen, Compass, ShieldCheck, Sparkles, WifiOff, X } from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { getDict } from '../../data/i18n';
import { useSettings } from '../../store/useSettingsStore';
import { JargonTooltip } from './JargonTooltip';

export interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AboutModal({ isOpen, onClose }: AboutModalProps) {
  const { settings } = useSettings();
  const dict = getDict(settings.lang);
  const isHi = settings.lang === 'hi';

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={dict.app.close}
        onClick={onClose}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
      />

      {/* Sheet / Modal */}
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
    </div>
  );
}
