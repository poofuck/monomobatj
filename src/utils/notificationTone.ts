import { CardEffect, DiceBetResult, MoneyDelta, RentEventNotice } from '../shared/types';

export type NotificationTone = 'gain' | 'loss' | 'action' | 'other';

export interface NotificationVisualStyle {
  tone: NotificationTone;
  borderClass: string;
  iconBgClass: string;
  iconTextClass: string;
  amountClass: string;
  signedAmount: number | null;
}

const TONE_CLASSES: Record<
  NotificationTone,
  Omit<NotificationVisualStyle, 'tone' | 'signedAmount'>
> = {
  gain: {
    borderClass: 'border-[#3D9473]/70',
    iconBgClass: 'bg-[#3D9473]/20',
    iconTextClass: 'text-[#6EE7B7]',
    amountClass: 'text-[#6EE7B7]',
  },
  loss: {
    borderClass: 'border-[#C95B5B]/75',
    iconBgClass: 'bg-[#C95B5B]/20',
    iconTextClass: 'text-[#FCA5A5]',
    amountClass: 'text-[#FCA5A5]',
  },
  action: {
    borderClass: 'border-slate-600/80',
    iconBgClass: 'bg-white/10',
    iconTextClass: 'text-slate-200',
    amountClass: 'text-slate-100',
  },
  other: {
    borderClass: 'border-white/12',
    iconBgClass: 'bg-white/[0.06]',
    iconTextClass: 'text-slate-400',
    amountClass: 'text-slate-300',
  },
};

/**
 * Resolves the semantic border tone for a Chance / Chest card banner from the
 * viewing player's perspective:
 *  - 'loss'   (red border): viewer loses money or is sent to jail
 *  - 'gain'   (green border): viewer gains money or gets a jail-free card
 *  - 'action' (dark neutral border): viewer's own movement/neutral card
 *  - 'other'  (grey border): opponent's card that doesn't affect viewer's balance
 */
export function resolveCardNotificationStyle(
  card: CardEffect & { drawnByPlayerId: string; drawnAt: number },
  viewerPlayerId: string,
  recentDeltas: MoneyDelta[]
): NotificationVisualStyle {
  const isMyCard = card.drawnByPlayerId === viewerPlayerId;

  // Check actual money deltas caused by this card for the viewing player
  const relatedDeltas = recentDeltas.filter(
    (d) => d.timestamp >= card.drawnAt - 120 && d.timestamp <= card.drawnAt + 2500
  );
  const myNetDelta = relatedDeltas
    .filter((d) => d.playerId === viewerPlayerId)
    .reduce((sum, d) => sum + d.amount, 0);

  if (myNetDelta < 0) {
    return { tone: 'loss', ...TONE_CLASSES.loss, signedAmount: myNetDelta };
  }
  if (myNetDelta > 0) {
    return { tone: 'gain', ...TONE_CLASSES.gain, signedAmount: myNetDelta };
  }

  if (isMyCard) {
    if (card.type === 'jail') {
      return { tone: 'loss', ...TONE_CLASSES.loss, signedAmount: null };
    }
    if (card.type === 'jail_free') {
      return { tone: 'gain', ...TONE_CLASSES.gain, signedAmount: null };
    }
    if (card.type === 'money' && typeof card.amount === 'number' && card.amount !== 0) {
      return card.amount > 0
        ? { tone: 'gain', ...TONE_CLASSES.gain, signedAmount: card.amount }
        : { tone: 'loss', ...TONE_CLASSES.loss, signedAmount: card.amount };
    }
    if (card.type === 'pay_all') {
      return { tone: 'loss', ...TONE_CLASSES.loss, signedAmount: null };
    }
    if (card.type === 'collect_all') {
      return { tone: 'gain', ...TONE_CLASSES.gain, signedAmount: null };
    }
    return { tone: 'action', ...TONE_CLASSES.action, signedAmount: null };
  }

  // Opponent's event that didn't impact the viewer's wallet
  return { tone: 'other', ...TONE_CLASSES.other, signedAmount: null };
}

/**
 * Resolves the semantic border tone for a Rent receipt banner from the
 * viewing player's perspective:
 *  - 'loss'  (red border): viewer paid rent
 *  - 'gain'  (green border): viewer collected rent
 *  - 'other' (grey border): rent between two opponents
 */
export function resolveRentNotificationStyle(
  rent: RentEventNotice,
  viewerPlayerId: string
): NotificationVisualStyle {
  if (rent.payerId === viewerPlayerId) {
    return { tone: 'loss', ...TONE_CLASSES.loss, signedAmount: -rent.amount };
  }
  if (rent.ownerId === viewerPlayerId) {
    return { tone: 'gain', ...TONE_CLASSES.gain, signedAmount: rent.amount };
  }
  return { tone: 'other', ...TONE_CLASSES.other, signedAmount: -rent.amount };
}

/**
 * Resolves the semantic border tone for a Dice Bet (1–6) result banner:
 *  - 'gain'  (green border): viewer won the bet
 *  - 'loss'  (red border): viewer missed and lost $100
 *  - 'other' (grey border): opponent played
 */
export function resolveDiceBetNotificationStyle(
  result: DiceBetResult,
  viewerPlayerId: string
): NotificationVisualStyle {
  if (result.playerId === viewerPlayerId) {
    return result.won
      ? { tone: 'gain', ...TONE_CLASSES.gain, signedAmount: result.delta }
      : { tone: 'loss', ...TONE_CLASSES.loss, signedAmount: result.delta };
  }
  return { tone: 'other', ...TONE_CLASSES.other, signedAmount: result.delta };
}
