export interface BackdropCardLike {
  brandId: string;
  group?: string;
}

function deterministicHash(a: number, b: number): number {
  let x = ((a + 1) * 0x9e3779b1) ^ ((b + 1) * 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return (x ^ (x >>> 15)) >>> 0;
}

/**
 * Distributes cards across marquee columns to minimize repetition:
 * - No duplicates inside any column's base track.
 * - Maximizes disjoint window width W = floor(cards.length / cardsPerColumn):
 *   any W consecutive columns share ZERO cards (e.g. for 21 SSS cards and 7 per column,
 *   every 3 consecutive columns contain all 21 unique brands with 0 overlap).
 * - Balances sector/group colors across columns and avoids back-to-back same-group cards.
 * - Re-shuffles repeated columns (>= W apart) so order and row positions never mirror.
 */
export function buildBackdropColumns<T extends BackdropCardLike>(
  cards: readonly T[],
  columnCount: number,
  cardsPerColumn: number
): T[][] {
  if (columnCount <= 0) return [];
  if (cards.length === 0 || cardsPerColumn <= 0) {
    return Array.from({ length: columnCount }, () => []);
  }

  const perCol = Math.min(cardsPerColumn, cards.length);
  const disjointWindow = Math.max(1, Math.floor(cards.length / perCol));
  const excludeLookback = Math.min(disjointWindow - 1, columnCount - 1);

  const usageCount = new Map<string, number>();
  for (const card of cards) {
    usageCount.set(card.brandId, 0);
  }

  const result: T[][] = [];
  const usedPairs = new Set<string>();

  for (let colIdx = 0; colIdx < columnCount; colIdx++) {
    const excludedIds = new Set<string>();
    for (let back = 1; back <= excludeLookback && colIdx - back >= 0; back++) {
      for (const c of result[colIdx - back]) {
        excludedIds.add(c.brandId);
      }
    }

    const eligible = cards.filter((c) => !excludedIds.has(c.brandId));
    const fallback = cards.filter((c) => excludedIds.has(c.brandId));
    const colsLeftInPass = Math.max(1, disjointWindow - (colIdx % disjointWindow));

    // Greedily pick `perCol` cards balancing lowest global usage and even group distribution across the disjoint pass
    const selected: T[] = [];
    const colGroupCount = new Map<string, number>();
    const pickFrom = (pool: T[]) => {
      const remaining = [...pool];
      const initialPoolGroupCount = new Map<string, number>();
      for (const item of remaining) {
        const g = item.group ?? '';
        initialPoolGroupCount.set(g, (initialPoolGroupCount.get(g) ?? 0) + 1);
      }

      while (selected.length < perCol && remaining.length > 0) {
        let bestIdx = 0;
        let bestScore = Infinity;

        for (let i = 0; i < remaining.length; i++) {
          const cand = remaining[i];
          const used = usageCount.get(cand.brandId) ?? 0;
          const g = cand.group ?? '';
          const gInCol = colGroupCount.get(g) ?? 0;
          const gInitial = initialPoolGroupCount.get(g) ?? 1;
          const minQuota = Math.floor(gInitial / colsLeftInPass);
          const maxQuota = Math.ceil(gInitial / colsLeftInPass);
          const tie = (deterministicHash(colIdx * 41 + selected.length * 13, cards.indexOf(cand)) % 1000) / 10000;

          // Strongly satisfy minQuota so large groups split evenly (e.g. 7 indigo -> 2, 2, 3),
          // and penalize exceeding maxQuota
          let groupScore = gInCol * 25;
          if (gInCol < minQuota) {
            groupScore -= 60;
          } else if (gInCol >= maxQuota) {
            groupScore += 80;
          }

          const score = used * 1000 + groupScore + tie;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }

        const [chosen] = remaining.splice(bestIdx, 1);
        selected.push(chosen);
        const g = chosen.group ?? '';
        colGroupCount.set(g, (colGroupCount.get(g) ?? 0) + 1);
      }
    };

    pickFrom(eligible);
    if (selected.length < perCol) {
      pickFrom(fallback);
    }

    // Order selected cards using max-remaining-group interleaving to avoid consecutive same-group stripes
    const remaining = [...selected];
    const ordered: T[] = [];
    const mirrorCol = colIdx >= disjointWindow ? result[colIdx - disjointWindow] : [];

    for (let slot = 0; slot < perCol; slot++) {
      const prevCard = ordered[slot - 1];
      const firstCard = ordered[0];
      const isLast = slot === perCol - 1;
      const sameRowInMirror = mirrorCol[slot]?.brandId;

      const remGroupCount = new Map<string, number>();
      for (const item of remaining) {
        const g = item.group ?? '';
        remGroupCount.set(g, (remGroupCount.get(g) ?? 0) + 1);
      }

      let bestIdx = 0;
      let bestScore = Infinity;

      for (let i = 0; i < remaining.length; i++) {
        const candidate = remaining[i];
        let penalty = 0;

        if (prevCard && candidate.group && candidate.group === prevCard.group) {
          penalty += 200;
        }
        if (isLast && firstCard && candidate.group && candidate.group === firstCard.group) {
          penalty += 150;
        } else if (!isLast && slot > 0 && firstCard && candidate.group === firstCard.group) {
          // Place remaining copies of firstCard's group before the final slot to prevent wrap-around collision
          penalty -= 12;
        }
        if (sameRowInMirror && candidate.brandId === sameRowInMirror) {
          penalty += 15;
        }
        if (prevCard && usedPairs.has(`${prevCard.brandId}->${candidate.brandId}`)) {
          penalty += 10;
        }
        // Prefer placing cards from groups with more remaining items so they never bunch at the end
        const gRem = remGroupCount.get(candidate.group ?? '') ?? 1;
        penalty -= gRem * 22;

        const tieBreaker =
          (deterministicHash(colIdx * 19 + slot * 7, cards.indexOf(candidate)) % 1000) / 10000;
        const score = penalty + tieBreaker;

        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }

      const [chosen] = remaining.splice(bestIdx, 1);
      if (prevCard) {
        usedPairs.add(`${prevCard.brandId}->${chosen.brandId}`);
      }
      ordered.push(chosen);
      usageCount.set(chosen.brandId, (usageCount.get(chosen.brandId) ?? 0) + 1);
    }

    if (ordered.length > 1) {
      usedPairs.add(`${ordered[ordered.length - 1].brandId}->${ordered[0].brandId}`);
    }

    result.push(ordered);
  }

  return result;
}
