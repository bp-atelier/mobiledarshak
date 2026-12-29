/**
 * Offline 1080×1350 (4:5 portrait) HTML5 Canvas card renderer for Mobiledarshak.
 * Zero external image dependencies — draws moon phases, mandalas, borders,
 * and typography directly onto an offscreen canvas.
 */

export type CardStyle = 'festival' | 'panchang' | 'minimal';
export type CardLanguage = 'en' | 'hi' | 'bilingual';

export interface PanchangCardData {
  isoDate: string;
  gregorianDateEn: string;
  gregorianDateHi?: string;
  weekdayEn?: string;
  weekdayHi?: string;
  titleEn: string;
  titleHi?: string;
  subtitleEn?: string;
  subtitleHi?: string;
  wishEn?: string;
  wishHi?: string;
  locationName?: string;
  tithiEn?: string;
  tithiHi?: string;
  nakshatraEn?: string;
  nakshatraHi?: string;
  yogaEn?: string;
  yogaHi?: string;
  sunrise?: string;
  sunset?: string;
  abhijitMuhurat?: string;
  rahuKaal?: string;
  hinduMonthEn?: string;
  hinduMonthHi?: string;
  pakshaEn?: string;
  pakshaHi?: string;
  samvat?: string;
  /** Moon illumination fraction from 0 (New Moon) to 1 (Full Moon) */
  moonIllumination?: number;
  /** True for Shukla Paksha (waxing), false for Krishna Paksha (waning) */
  moonWaxing?: boolean;
  /** Optional tithi index 0..29 used if moonIllumination is omitted */
  tithiIndex?: number;
  /** Optional festival artwork accent key */
  artworkKey?: string;
}

export interface RenderCardOptions {
  style: CardStyle;
  lang: CardLanguage;
  data: PanchangCardData;
  signature?: string;
}

export interface RenderedCardResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;
const FONT_STACK = `'Plus Jakarta Sans', 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif`;
const FOOTER_TEXT = 'Mobiledarshak • Offline & Ad-Free';

async function waitForFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.ready) {
    return;
  }
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => setTimeout(resolve, 600)),
    ]);
  } catch {
    // Proceed with fallback fonts silently.
  }
}

function getMoonPhase(data: PanchangCardData): { illumination: number; waxing: boolean } {
  if (typeof data.moonIllumination === 'number' && Number.isFinite(data.moonIllumination)) {
    return {
      illumination: Math.max(0, Math.min(1, data.moonIllumination)),
      waxing: data.moonWaxing ?? true,
    };
  }
  if (typeof data.tithiIndex === 'number' && Number.isFinite(data.tithiIndex)) {
    const idx = ((data.tithiIndex % 30) + 30) % 30;
    const waxing = idx < 15;
    const phase = (idx + 1) / 15;
    const illumination = waxing ? Math.min(1, phase) : Math.max(0, 2 - phase);
    return { illumination, waxing };
  }
  return { illumination: 0.78, waxing: true };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        let rest = words.slice(i).join(' ');
        while (ctx.measureText(rest).width > maxWidth && rest.length > 3) {
          rest = rest.slice(0, -2) + '…';
        }
        lines.push(rest);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawCenteredWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const lines = wrapTextLines(ctx, text, maxWidth, maxLines);
  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, startY + idx * lineHeight);
  });
  return startY + lines.length * lineHeight;
}

function drawMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  illumination: number,
  waxing: boolean,
  litColor: string,
  shadowColor: string,
  glowColor: string
): void {
  ctx.save();

  // Outer soft glow
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * 2.1);
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Clip to moon disc
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  // Base disc (shadow side)
  ctx.fillStyle = shadowColor;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Lit side
  ctx.fillStyle = litColor;
  if (illumination >= 0.97) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  } else if (illumination > 0.03) {
    // Draw illuminated hemisphere
    ctx.beginPath();
    if (waxing) {
      ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI / 2, false);
    } else {
      ctx.arc(cx, cy, radius, Math.PI / 2, (3 * Math.PI) / 2, false);
    }
    ctx.closePath();
    ctx.fill();

    // Terminator ellipse adds or carves the inner half
    const k = Math.abs(1 - 2 * illumination);
    const rx = Math.max(0.5, radius * k);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, radius, 0, 0, Math.PI * 2);
    ctx.fillStyle = illumination >= 0.5 ? litColor : shadowColor;
    ctx.fill();
  }

  ctx.restore();

  // Delicate rim stroke
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawMandalaRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  color: string,
  petals = 16
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;

  for (let r = 0; r < 3; r++) {
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius + r * 38, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(baseRadius - 8, 0);
    ctx.quadraticCurveTo(baseRadius + 30, -18, baseRadius + 74, 0);
    ctx.quadraticCurveTo(baseRadius + 30, 18, baseRadius - 8, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawDiyaMotif(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Flame halo
  const halo = ctx.createRadialGradient(0, -24, 2, 0, -24, 42);
  halo.addColorStop(0, 'rgba(255, 224, 130, 0.85)');
  halo.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -24, 42, 0, Math.PI * 2);
  ctx.fill();

  // Flame
  ctx.fillStyle = '#FFE082';
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(16, -24, 0, -8);
  ctx.quadraticCurveTo(-16, -24, 0, -48);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FF9F1C';
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.quadraticCurveTo(8, -22, 0, -12);
  ctx.quadraticCurveTo(-8, -22, 0, -36);
  ctx.closePath();
  ctx.fill();

  // Lamp bowl
  ctx.fillStyle = '#E5B95C';
  ctx.beginPath();
  ctx.moveTo(-36, -6);
  ctx.quadraticCurveTo(0, 8, 36, -6);
  ctx.quadraticCurveTo(28, 22, 0, 22);
  ctx.quadraticCurveTo(-28, 22, -36, -6);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawPaperGrain(ctx: CanvasRenderingContext2D, alpha = 0.03): void {
  ctx.save();
  // Deterministic pseudo-random speckling for authentic paper texture
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * CARD_WIDTH;
    const y = rand() * CARD_HEIGHT;
    const size = rand() < 0.8 ? 1.5 : 2.5;
    ctx.fillStyle = rand() < 0.5 ? `rgba(120, 90, 50, ${alpha})` : `rgba(255, 255, 255, ${alpha * 1.4})`;
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.65, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.65, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function pickLocalized(
  lang: CardLanguage,
  en?: string,
  hi?: string
): { primary: string; secondary?: string } {
  const cleanEn = en?.trim() || '';
  const cleanHi = hi?.trim() || '';
  if (lang === 'hi') {
    return { primary: cleanHi || cleanEn };
  }
  if (lang === 'en') {
    return { primary: cleanEn || cleanHi };
  }
  // bilingual
  if (cleanHi && cleanEn && cleanHi !== cleanEn) {
    return { primary: cleanHi, secondary: cleanEn };
  }
  return { primary: cleanEn || cleanHi };
}

function drawFestivalCard(
  ctx: CanvasRenderingContext2D,
  options: RenderCardOptions
): void {
  const { data, lang, signature } = options;
  const cx = CARD_WIDTH / 2;

  // Rich warm maroon -> vermilion -> deep marigold gradient
  const bg = ctx.createLinearGradient(0, 0, CARD_WIDTH * 0.4, CARD_HEIGHT);
  bg.addColorStop(0, '#4A1416');
  bg.addColorStop(0.45, '#8F261E');
  bg.addColorStop(0.85, '#C84B31');
  bg.addColorStop(1, '#B35E18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle ambient glow from top center
  const topGlow = ctx.createRadialGradient(cx, 320, 40, cx, 320, 560);
  topGlow.addColorStop(0, 'rgba(245, 198, 102, 0.28)');
  topGlow.addColorStop(1, 'rgba(245, 198, 102, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Faint mandala behind the moon
  drawMandalaRings(ctx, cx, 315, 130, 'rgba(245, 210, 128, 0.16)', 20);

  // Ornamental outer & inner frame
  ctx.strokeStyle = 'rgba(245, 208, 122, 0.72)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 44, 44, CARD_WIDTH - 88, CARD_HEIGHT - 88, 28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 208, 122, 0.35)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 62, 62, CARD_WIDTH - 124, CARD_HEIGHT - 124, 20);
  ctx.stroke();

  // Ornamental arch top motif
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 208, 122, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, 360, 290, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.restore();

  // Corner diamonds
  const cornerPts = [
    [62, 62],
    [CARD_WIDTH - 62, 62],
    [62, CARD_HEIGHT - 62],
    [CARD_WIDTH - 62, CARD_HEIGHT - 62],
  ];
  cornerPts.forEach(([x, y]) => drawCornerOrnament(ctx, x, y, 10, '#F5D07A'));

  // Dynamic glowing moon
  const moon = getMoonPhase(data);
  drawMoon(
    ctx,
    cx,
    315,
    84,
    moon.illumination,
    moon.waxing,
    '#FFF3D1',
    'rgba(74, 20, 22, 0.72)',
    'rgba(255, 224, 140, 0.42)'
  );

  // Small top eyebrow label
  ctx.fillStyle = '#F7DC94';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 24px ${FONT_STACK}`;
  const eyebrow =
    lang === 'hi'
      ? 'शुभ अवसर'
      : lang === 'bilingual'
      ? 'शुभ अवसर • AUSPICIOUS DAY'
      : 'AUSPICIOUS DAY';
  ctx.fillText(eyebrow, cx, 130);

  // Main festival title
  const title = pickLocalized(lang, data.titleEn, data.titleHi);
  ctx.fillStyle = '#FFFDF5';
  ctx.font = `700 72px ${FONT_STACK}`;
  let cursorY = drawCenteredWrappedText(ctx, title.primary, cx, 535, 860, 84, 2);

  if (title.secondary) {
    ctx.fillStyle = '#F8DDA0';
    ctx.font = `600 44px ${FONT_STACK}`;
    cursorY = drawCenteredWrappedText(ctx, title.secondary, cx, cursorY + 8, 840, 54, 2);
  }

  // Ornamental divider with gold diamond
  const divY = Math.max(cursorY + 34, 675);
  ctx.strokeStyle = 'rgba(245, 208, 122, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 210, divY);
  ctx.lineTo(cx - 26, divY);
  ctx.moveTo(cx + 26, divY);
  ctx.lineTo(cx + 210, divY);
  ctx.stroke();
  drawCornerOrnament(ctx, cx, divY, 10, '#F5D07A');

  // Date & Tithi pill
  const dateObj = pickLocalized(lang, data.gregorianDateEn, data.gregorianDateHi);
  const tithiObj = pickLocalized(lang, data.tithiEn, data.tithiHi);
  const pillTextParts = [dateObj.primary];
  if (tithiObj.primary) pillTextParts.push(tithiObj.primary);
  const pillText = pillTextParts.join('  •  ');

  ctx.font = `600 28px ${FONT_STACK}`;
  const pillWidth = Math.min(860, Math.max(380, ctx.measureText(pillText).width + 76));
  const pillY = divY + 38;
  ctx.fillStyle = 'rgba(32, 10, 12, 0.34)';
  drawRoundedRect(ctx, cx - pillWidth / 2, pillY, pillWidth, 64, 32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 208, 122, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#FFECC0';
  ctx.fillText(pillText, cx, pillY + 33);

  // Greeting wish
  const defaultWishEn = 'May this sacred occasion bring peace, prosperity, and joy to your home.';
  const defaultWishHi = 'यह पावन अवसर आपके जीवन में सुख, शांति, समृद्धि और मंगल लेकर आए।';
  const wish = pickLocalized(
    lang,
    data.wishEn || defaultWishEn,
    data.wishHi || defaultWishHi
  );

  let wishY = pillY + 132;
  ctx.fillStyle = 'rgba(255, 249, 234, 0.94)';
  ctx.font = `500 32px ${FONT_STACK}`;
  wishY = drawCenteredWrappedText(ctx, wish.primary, cx, wishY, 820, 48, 3);
  if (wish.secondary) {
    ctx.fillStyle = 'rgba(255, 238, 198, 0.82)';
    ctx.font = `400 26px ${FONT_STACK}`;
    wishY = drawCenteredWrappedText(ctx, wish.secondary, cx, wishY + 10, 820, 38, 2);
  }

  // Symmetrical festival diya accents
  drawDiyaMotif(ctx, cx - 220, 1090, 0.85);
  drawDiyaMotif(ctx, cx, 1075, 1.08);
  drawDiyaMotif(ctx, cx + 220, 1090, 0.85);

  // Optional signature
  if (signature?.trim()) {
    const label = lang === 'hi' ? `सादर: ${signature.trim()}` : `From: ${signature.trim()}`;
    ctx.fillStyle = '#F7DC94';
    ctx.font = `600 30px ${FONT_STACK}`;
    ctx.fillText(label, cx, 1185);
  }

  // Subtle footer
  ctx.fillStyle = 'rgba(255, 240, 204, 0.62)';
  ctx.font = `500 22px ${FONT_STACK}`;
  ctx.fillText(FOOTER_TEXT, cx, 1265);
}

function drawInfoTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  accentColor: string,
  bgColor = '#FFFDF9'
): void {
  ctx.save();
  ctx.fillStyle = bgColor;
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = '#EAE0CF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Left accent bar
  ctx.fillStyle = accentColor;
  drawRoundedRect(ctx, x + 20, y + 26, 6, h - 52, 3);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentColor;
  ctx.font = `700 21px ${FONT_STACK}`;
  ctx.fillText(label.toUpperCase(), x + 44, y + 48);

  ctx.fillStyle = '#1F1B16';
  ctx.font = `600 30px ${FONT_STACK}`;
  const lines = wrapTextLines(ctx, value || '—', w - 64, 2);
  lines.forEach((line, idx) => {
    ctx.fillText(line, x + 44, y + 92 + idx * 36);
  });
  ctx.restore();
}

function drawPanchangCard(
  ctx: CanvasRenderingContext2D,
  options: RenderCardOptions
): void {
  const { data, lang, signature } = options;
  const cx = CARD_WIDTH / 2;

  // Warm parchment paper background
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  drawPaperGrain(ctx, 0.032);

  // Vermilion editorial header band
  const headerGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, 250);
  headerGrad.addColorStop(0, '#B83C26');
  headerGrad.addColorStop(1, '#D1592E');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, CARD_WIDTH, 250);

  // Subtle gold bottom trim on header
  ctx.fillStyle = '#D98A1A';
  ctx.fillRect(0, 246, CARD_WIDTH, 8);

  // Header eyebrow
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFE8B6';
  ctx.font = `700 24px ${FONT_STACK}`;
  const headerLabel =
    lang === 'hi'
      ? 'आज का पंचांग'
      : lang === 'bilingual'
      ? 'आज का पंचांग • AAJ KA PANCHANG'
      : 'AAJ KA PANCHANG';
  ctx.fillText(headerLabel, 72, 82);

  // Gregorian date headline
  const gDate = pickLocalized(lang, data.gregorianDateEn, data.gregorianDateHi);
  ctx.fillStyle = '#FFFDF9';
  ctx.font = `700 54px ${FONT_STACK}`;
  ctx.fillText(gDate.primary, 72, 148);

  // Weekday + Location
  const weekday = pickLocalized(lang, data.weekdayEn, data.weekdayHi);
  const subParts = [weekday.primary, data.locationName].filter(Boolean);
  ctx.fillStyle = 'rgba(255, 247, 230, 0.9)';
  ctx.font = `500 26px ${FONT_STACK}`;
  ctx.fillText(subParts.join('  •  '), 72, 206);

  // Moon emblem in header right
  const moon = getMoonPhase(data);
  drawMoon(
    ctx,
    CARD_WIDTH - 138,
    126,
    56,
    moon.illumination,
    moon.waxing,
    '#FFF6DE',
    'rgba(74, 24, 18, 0.65)',
    'rgba(255, 224, 140, 0.35)'
  );

  // Hindu month / Paksha / Samvat ribbon
  const monthObj = pickLocalized(lang, data.hinduMonthEn, data.hinduMonthHi);
  const pakshaObj = pickLocalized(lang, data.pakshaEn, data.pakshaHi);
  const ribbonText = [monthObj.primary, pakshaObj.primary, data.samvat]
    .filter(Boolean)
    .join('  •  ');

  ctx.textAlign = 'center';
  if (ribbonText) {
    ctx.fillStyle = '#F2E7D3';
    drawRoundedRect(ctx, 72, 294, CARD_WIDTH - 144, 68, 16);
    ctx.fill();
    ctx.strokeStyle = '#E0D0B6';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#5C4327';
    ctx.font = `600 26px ${FONT_STACK}`;
    ctx.fillText(ribbonText, cx, 329);
  }

  // Optional festival / title highlight
  let gridStartY = 404;
  if (data.titleEn || data.titleHi) {
    const t = pickLocalized(lang, data.titleEn, data.titleHi);
    ctx.fillStyle = '#C84B31';
    ctx.font = `700 38px ${FONT_STACK}`;
    ctx.fillText(t.primary, cx, gridStartY + 12);
    gridStartY += 68;
  }

  // 2×3 structured Panchang grid
  const colW = (CARD_WIDTH - 144 - 28) / 2;
  const tileH = 156;
  const gapX = 28;
  const gapY = 26;
  const x1 = 72;
  const x2 = 72 + colW + gapX;

  const tithi = pickLocalized(lang, data.tithiEn, data.tithiHi);
  const nakshatra = pickLocalized(lang, data.nakshatraEn, data.nakshatraHi);

  const lbl = (en: string, hi: string) => (lang === 'hi' ? hi : lang === 'bilingual' ? `${hi} · ${en}` : en);

  drawInfoTile(ctx, x1, gridStartY, colW, tileH, lbl('Sunrise', 'सूर्योदय'), data.sunrise || '—', '#D98A1A');
  drawInfoTile(ctx, x2, gridStartY, colW, tileH, lbl('Sunset', 'सूर्यास्त'), data.sunset || '—', '#C84B31');

  const r2 = gridStartY + tileH + gapY;
  drawInfoTile(ctx, x1, r2, colW, tileH, lbl('Tithi', 'तिथि'), tithi.primary || '—', '#7D4F20');
  drawInfoTile(ctx, x2, r2, colW, tileH, lbl('Nakshatra', 'नक्षत्र'), nakshatra.primary || '—', '#7D4F20');

  const r3 = r2 + tileH + gapY;
  drawInfoTile(
    ctx,
    x1,
    r3,
    colW,
    tileH,
    lbl('Abhijit Muhurat', 'अभिजित मुहूर्त'),
    data.abhijitMuhurat || '—',
    '#1E7E5A',
    '#F1F9F5'
  );
  drawInfoTile(
    ctx,
    x2,
    r3,
    colW,
    tileH,
    lbl('Rahu Kaal', 'राहु काल'),
    data.rahuKaal || '—',
    '#B83B3B',
    '#FCF3F2'
  );

  // Yoga / extra note strip
  if (data.yogaEn || data.yogaHi) {
    const yoga = pickLocalized(lang, data.yogaEn, data.yogaHi);
    const yStrip = r3 + tileH + 34;
    ctx.fillStyle = '#FFFDF9';
    drawRoundedRect(ctx, 72, yStrip, CARD_WIDTH - 144, 78, 16);
    ctx.fill();
    ctx.strokeStyle = '#EAE0CF';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#5B5146';
    ctx.font = `600 26px ${FONT_STACK}`;
    const yLabel = lbl('Yoga', 'योग');
    ctx.fillText(`${yLabel}:  ${yoga.primary}`, cx, yStrip + 40);
  }

  // Divider line before footer
  ctx.strokeStyle = '#E2D5BE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(140, 1140);
  ctx.lineTo(CARD_WIDTH - 140, 1140);
  ctx.stroke();

  if (signature?.trim()) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6E5130';
    ctx.font = `600 28px ${FONT_STACK}`;
    const label = lang === 'hi' ? `सादर: ${signature.trim()}` : `Shared by: ${signature.trim()}`;
    ctx.fillText(label, cx, 1192);
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8C7A63';
  ctx.font = `500 22px ${FONT_STACK}`;
  ctx.fillText(FOOTER_TEXT, cx, 1265);
}

function drawMinimalCard(
  ctx: CanvasRenderingContext2D,
  options: RenderCardOptions
): void {
  const { data, lang, signature } = options;
  const cx = CARD_WIDTH / 2;

  // Serene cream paper background
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  drawPaperGrain(ctx, 0.036);

  // Double antique gold hairline borders
  ctx.strokeStyle = '#C9A255';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 56, 56, CARD_WIDTH - 112, CARD_HEIGHT - 112, 8);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(201, 162, 85, 0.55)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 74, 74, CARD_WIDTH - 148, CARD_HEIGHT - 148, 4);
  ctx.stroke();

  // Corner diamonds
  const pts = [
    [74, 74],
    [CARD_WIDTH - 74, 74],
    [74, CARD_HEIGHT - 74],
    [CARD_WIDTH - 74, CARD_HEIGHT - 74],
  ];
  pts.forEach(([x, y]) => drawCornerOrnament(ctx, x, y, 9, '#C9A255'));

  // Minimal gold moon emblem
  const moon = getMoonPhase(data);
  drawMoon(
    ctx,
    cx,
    255,
    56,
    moon.illumination,
    moon.waxing,
    '#D9A73B',
    '#EDE3CF',
    'rgba(217, 167, 59, 0.22)'
  );

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Date eyebrow
  const dateObj = pickLocalized(lang, data.gregorianDateEn, data.gregorianDateHi);
  ctx.fillStyle = '#8A6F3A';
  ctx.font = `600 26px ${FONT_STACK}`;
  ctx.fillText(dateObj.primary.toUpperCase(), cx, 390);

  // Main headline
  const title = pickLocalized(lang, data.titleEn, data.titleHi);
  ctx.fillStyle = '#241E18';
  ctx.font = `700 66px ${FONT_STACK}`;
  let y = drawCenteredWrappedText(ctx, title.primary, cx, 505, 780, 78, 3);

  if (title.secondary) {
    ctx.fillStyle = '#6E5A3E';
    ctx.font = `500 38px ${FONT_STACK}`;
    y = drawCenteredWrappedText(ctx, title.secondary, cx, y + 14, 780, 50, 2);
  }

  // Thin gold rule
  const ruleY = Math.max(y + 42, 680);
  ctx.strokeStyle = '#C9A255';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 110, ruleY);
  ctx.lineTo(cx + 110, ruleY);
  ctx.stroke();

  // Tithi & Nakshatra quiet typography
  const tithi = pickLocalized(lang, data.tithiEn, data.tithiHi);
  const nakshatra = pickLocalized(lang, data.nakshatraEn, data.nakshatraHi);
  const meta = [tithi.primary, nakshatra.primary, data.locationName].filter(Boolean).join('  •  ');
  if (meta) {
    ctx.fillStyle = '#5F4E37';
    ctx.font = `500 28px ${FONT_STACK}`;
    ctx.fillText(meta, cx, ruleY + 62);
  }

  // Optional wish
  const wishText = data.wishEn || data.wishHi;
  if (wishText) {
    const wish = pickLocalized(lang, data.wishEn, data.wishHi);
    ctx.fillStyle = '#3F352A';
    ctx.font = `400 32px ${FONT_STACK}`;
    drawCenteredWrappedText(ctx, wish.primary, cx, ruleY + 150, 760, 48, 3);
  }

  // Optional signature
  if (signature?.trim()) {
    ctx.fillStyle = '#7A5F2C';
    ctx.font = `600 28px ${FONT_STACK}`;
    const label = lang === 'hi' ? `— ${signature.trim()}` : `From: ${signature.trim()}`;
    ctx.fillText(label, cx, 1140);
  }

  // Footer
  ctx.fillStyle = '#99876E';
  ctx.font = `500 22px ${FONT_STACK}`;
  ctx.fillText(FOOTER_TEXT, cx, 1230);
}

/**
 * Renders a 1080×1350 PNG greeting / Panchang card completely offline.
 */
export async function renderShareCard(options: RenderCardOptions): Promise<RenderedCardResult> {
  if (typeof document === 'undefined') {
    throw new Error('renderShareCard requires a browser Canvas environment.');
  }

  await waitForFonts();

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  if (options.style === 'festival') {
    drawFestivalCard(ctx, options);
  } else if (options.style === 'panchang') {
    drawPanchangCard(ctx, options);
  } else {
    drawMinimalCard(ctx, options);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Canvas failed to encode PNG blob.'));
    }, 'image/png');
  });

  return { blob, dataUrl, width: CARD_WIDTH, height: CARD_HEIGHT };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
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

/**
 * Shares a generated PNG card via the Web Share API when file sharing is supported,
 * otherwise falls back safely to a direct PNG download.
 */
export async function shareOrDownloadCard(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && navigator.share) {
    const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
    const file = new File([blob], safeName, { type: 'image/png' });
    const canShareFiles =
      typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;

    if (canShareFiles) {
      try {
        await navigator.share({ title, text, files: [file] });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Any other share failure falls back cleanly to download.
      }
    }
  }

  if (typeof document !== 'undefined') {
    triggerBlobDownload(blob, filename);
  }
  return 'downloaded';
}
