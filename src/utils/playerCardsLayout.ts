export type PlayerCardDensity = 'regular' | 'compact' | 'tight';

export interface PlayerCardsLayout {
  /** Number of player cards placed in the primary group (top row in portrait, or left sidebar). */
  topCount: number;
  /** Number of player cards placed in the bottom row below the board (portrait mode with 4+ players). */
  bottomCount: number;
  /** Number of columns used in left-sidebar mode (1 or 2). */
  sidebarColumns: 1 | 2;
  /** Card size density tier chosen so all cards always fit on screen without clipping or scrolling. */
  density: PlayerCardDensity;
  /** True when portrait mobile splits player cards above and below the board. */
  isSplitPortrait: boolean;
}

/**
 * Computes an adaptive, overflow-free player card layout across portrait mobile,
 * landscape mobile, and desktop viewports for 1–6 players:
 * - Portrait mobile:
 *   - 1–3 players: single centered row above the board
 *   - 4 players: 2 above + 2 below the board
 *   - 5 players: 3 above + 2 below the board
 *   - 6 players: 3 above + 3 below the board
 *   - Scales card density down automatically when vertical space is tight
 * - Desktop & landscape mobile (left sidebar):
 *   - Automatically compacts cards or switches to 2 columns so all players stay on screen
 */
export function computePlayerCardsLayout(
  playerCount: number,
  viewportWidth: number,
  viewportHeight: number,
  isSidebarLeft: boolean
): PlayerCardsLayout {
  const count = Math.max(1, Math.round(playerCount));
  const safeW = Math.max(280, Number.isFinite(viewportWidth) ? viewportWidth : 1280);
  const safeH = Math.max(280, Number.isFinite(viewportHeight) ? viewportHeight : 800);

  if (!isSidebarLeft) {
    // Portrait mobile: split cleanly into top + bottom rows when 4+ players
    const isSplitPortrait = count >= 4;
    const topCount = isSplitPortrait ? Math.ceil(count / 2) : count;
    const bottomCount = count - topCount;
    const rows = isSplitPortrait ? 2 : 1;

    // Preserve room for full-width square board first; pick density from remaining vertical space
    const verticalSlack = safeH - safeW - 14;
    const perRowBudget = verticalSlack / rows;

    let density: PlayerCardDensity = 'regular';
    if (perRowBudget < 98 || safeH < 560) {
      density = 'tight';
    } else if (perRowBudget < 126 || safeW < 340) {
      density = 'compact';
    }

    return {
      topCount,
      bottomCount,
      sidebarColumns: 1,
      density,
      isSplitPortrait,
    };
  }

  // Left sidebar (desktop or landscape mobile)
  const isShort = safeH < 520;
  const availH = safeH - (isShort ? 10 : 20);
  const gapPx = isShort ? 4 : 6;

  // Prefer 1 column whenever all cards comfortably fit on screen without scrolling
  if (!isShort && count * 122 + (count - 1) * gapPx <= availH) {
    return {
      topCount: count,
      bottomCount: 0,
      sidebarColumns: 1,
      density: 'regular',
      isSplitPortrait: false,
    };
  }

  if (count * 98 + (count - 1) * gapPx <= availH) {
    return {
      topCount: count,
      bottomCount: 0,
      sidebarColumns: 1,
      density: 'compact',
      isSplitPortrait: false,
    };
  }

  if (count <= 4 && count * 82 + (count - 1) * gapPx <= availH) {
    return {
      topCount: count,
      bottomCount: 0,
      sidebarColumns: 1,
      density: 'tight',
      isSplitPortrait: false,
    };
  }

  // Switch to 2 compact columns when many players would otherwise overflow vertically
  const rowsInTwoCols = Math.ceil(count / 2);
  const perRowH = (availH - (rowsInTwoCols - 1) * gapPx) / rowsInTwoCols;
  const density: PlayerCardDensity =
    !isShort && perRowH >= 122 ? 'regular' : perRowH >= 98 ? 'compact' : 'tight';

  return {
    topCount: count,
    bottomCount: 0,
    sidebarColumns: 2,
    density,
    isSplitPortrait: false,
  };
}

/**
 * Canonical width (px) of the left player-card sidebar on desktop and landscape mobile.
 */
export function computeLeftSidebarWidthPx(
  sidebarColumns: 1 | 2,
  isLandscapeCompact: boolean
): number {
  if (sidebarColumns === 2) {
    return isLandscapeCompact ? 144 : 196;
  }
  return isLandscapeCompact ? 76 : 106;
}

/**
 * Computes the exact square slot size (px) for the board when paired tightly
 * beside the left player-card sidebar inside a centered flex row.
 */
export function computeLeftSidebarBoardSlotPx(
  viewportWidth: number,
  viewportHeight: number,
  sidebarWidthPx: number,
  isLandscapeCompact: boolean
): number {
  const safeW = Math.max(320, Number.isFinite(viewportWidth) ? viewportWidth : 1280);
  const safeH = Math.max(280, Number.isFinite(viewportHeight) ? viewportHeight : 800);
  const padPx = isLandscapeCompact ? 8 : 20;
  const gapPx = isLandscapeCompact ? 6 : 12;
  const availH = Math.max(240, safeH - padPx);
  const availW = Math.max(240, safeW - padPx - sidebarWidthPx - gapPx);
  return Math.floor(Math.min(availH, availW));
}
