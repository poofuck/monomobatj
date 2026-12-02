import { BOARD_CORNER_FR } from '../shared/boardData';

export const BOARD_BASE_SIZE = 960;
export const BOARD_BASE_GAP = 2;
export const BOARD_BASE_BAR_PX = 35;

export interface BoardScaleMetrics {
  /** Rendered square board size in CSS pixels. */
  boardSizePx: number;
  /** Uniform scale factor from BOARD_BASE_SIZE to boardSizePx. */
  scale: number;
  /** Crisp integer grid gap in CSS pixels. */
  gridGapPx: number;
  /** Width of a standard top/bottom tile (or height of a left/right tile) in px. */
  unitTrackPx: number;
  /** Outer size of each corner tile (and long dimension of side tiles) in px. */
  cornerTrackPx: number;
  /** Crisp integer thickness of the outer colored price bar in px. */
  tileBarPx: number;
  /** Exact physical inset (in px) from outer board edge to the inner 9x9 center court. */
  centerInsetPx: number;
  /** Physical width/height of the inner 9x9 center court in px. */
  centerCourtSizePx: number;
  /** Native-DPI font size for standard prices (<= 6 chars) in px. */
  priceFontPx: number;
  /** Native-DPI font size for longer prices (>= 7 chars, e.g. −$2 000) in px. */
  longPriceFontPx: number;
  /** Native-DPI width/height of the centered rectangular brand stack inside side tiles. */
  brandBoxWidthPx: number;
  brandBoxHeightPx: number;
  /** Native-DPI brand logo icon size in px. */
  brandLogoPx: number;
  /** Native-DPI brand shortName font size in px. */
  brandNameFontPx: number;
  /** Gap between logo and brand name in px. */
  brandGapPx: number;
  /** Native-DPI icon and label sizes for Chance / Chest / Tax tiles. */
  nonCorpIconPx: number;
  nonCorpFontPx: number;
  /** Native-DPI icon and text sizes for the 4 corner tiles. */
  cornerIconPx: number;
  cornerTitleFontPx: number;
  cornerSubFontPx: number;
  /** Native-DPI branch / holding indicator sizes. */
  housePx: number;
  holdingLongPx: number;
  holdingShortPx: number;
  /** Native-DPI player token wrapper and icon sizes. */
  tokenBoxPx: number;
  tokenActivePx: number;
  tokenIdlePx: number;
  /** Subtle corner radius for tiles in px. */
  tileRadiusPx: number;
  /** Whether center court UI should use compact sizing (e.g. phones in portrait or landscape). */
  isCompactCenter: boolean;
}

/**
 * Computes exact native-DPI proportional board metrics so the 40-tile board renders
 * with identical geometry, proportions, logos, and razor-sharp prices across desktop,
 * portrait mobile, and landscape mobile viewports without CSS `transform: scale(...)` blur.
 */
export function computeBoardScaleMetrics(
  availableWidth: number,
  availableHeight: number
): BoardScaleMetrics {
  const safeW = Math.max(240, Number.isFinite(availableWidth) ? availableWidth : BOARD_BASE_SIZE);
  const safeH = Math.max(240, Number.isFinite(availableHeight) ? availableHeight : BOARD_BASE_SIZE);
  const boardSizePx = Math.floor(Math.min(safeW, safeH));
  const scale = boardSizePx / BOARD_BASE_SIZE;

  const gridGapPx = boardSizePx >= 640 ? BOARD_BASE_GAP : 1;
  const totalTracks = 9 + BOARD_CORNER_FR * 2;
  const usablePx = boardSizePx - gridGapPx * 10;
  const unitTrackPx = usablePx / totalTracks;
  const cornerTrackPx = unitTrackPx * BOARD_CORNER_FR;
  const tileBarPx = Math.max(13, Math.round(BOARD_BASE_BAR_PX * scale));

  const centerInsetPx = Math.ceil(cornerTrackPx + gridGapPx);
  const centerCourtSizePx = Math.max(120, boardSizePx - centerInsetPx * 2);

  const whiteBodyLong = Math.max(24, cornerTrackPx - tileBarPx);
  const whiteBodyShort = Math.max(18, unitTrackPx);

  const priceFontPx = Math.max(7.4, Number((19 * scale).toFixed(2)));
  const longPriceFontPx = Math.max(6.6, Number((16.5 * scale).toFixed(2)));

  const brandBoxWidthPx = Math.max(22, Math.floor(whiteBodyLong - Math.max(2, Math.round(4 * scale))));
  const brandBoxHeightPx = Math.max(18, Math.floor(whiteBodyShort - Math.max(1, Math.round(2 * scale))));
  const brandLogoPx = Math.max(13, Math.round(38 * scale));
  const brandNameFontPx = Math.max(6.1, Number((14.5 * scale).toFixed(2)));
  const brandGapPx = Math.max(1, Math.round(4 * scale));

  const nonCorpIconPx = Math.max(12, Math.round(32 * scale));
  const nonCorpFontPx = Math.max(6.1, Number((13.5 * scale).toFixed(2)));

  const cornerIconPx = Math.max(16, Math.round(42 * scale));
  const cornerTitleFontPx = Math.max(7, Number((15.5 * scale).toFixed(2)));
  const cornerSubFontPx = Math.max(5.8, Number((11.5 * scale).toFixed(2)));

  const housePx = Math.max(6, Math.round(14 * scale));
  const holdingLongPx = Math.max(12, Math.round(30 * scale));
  const holdingShortPx = Math.max(6, Math.round(15 * scale));

  const tokenBoxPx = Math.max(16, Math.round(38 * scale));
  const tokenActivePx = Math.max(15, Math.round(34 * scale));
  const tokenIdlePx = Math.max(13, Math.round(30 * scale));
  const tileRadiusPx = Math.max(2, Math.round(3 * scale));

  return {
    boardSizePx,
    scale,
    gridGapPx,
    unitTrackPx,
    cornerTrackPx,
    tileBarPx,
    centerInsetPx,
    centerCourtSizePx,
    priceFontPx,
    longPriceFontPx,
    brandBoxWidthPx,
    brandBoxHeightPx,
    brandLogoPx,
    brandNameFontPx,
    brandGapPx,
    nonCorpIconPx,
    nonCorpFontPx,
    cornerIconPx,
    cornerTitleFontPx,
    cornerSubFontPx,
    housePx,
    holdingLongPx,
    holdingShortPx,
    tokenBoxPx,
    tokenActivePx,
    tokenIdlePx,
    tileRadiusPx,
    isCompactCenter: boardSizePx < 560,
  };
}
