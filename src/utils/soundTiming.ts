import { LastMove, MoneyDelta, RoomState } from '../shared/types';

export type SoundStage = 'action' | 'payout' | 'register' | 'outcome' | 'notification';

export type SoundCueName =
  | 'dice_roll'
  | 'pawn_step'
  | 'card_flip'
  | 'paper_slide'
  | 'money_pay'
  | 'money_receive'
  | 'cash_register'
  | 'build_branch'
  | 'build_holding'
  | 'sell_branch'
  | 'auction_gavel'
  | 'auction_bid'
  | 'auction_pass'
  | 'jail_lock'
  | 'jail_release'
  | 'trade_propose'
  | 'trade_decline'
  | 'bankruptcy'
  | 'victory'
  | 'turn_start'
  | 'chat_public'
  | 'chat_private'
  | 'error';

export interface SoundCueItem {
  cue: SoundCueName;
  stage: SoundStage;
  volume?: number;
  /** Optional explicit minimum spacing (ms) before the next cue */
  gapAfterMs?: number;
}

export interface TimedSoundCue extends SoundCueItem {
  delayMs: number;
}

/**
 * Fallback minimum duration + clean breathing room (ms) after each atomic cue
 * so consecutive events strictly follow one another without overlapping.
 */
export const CUE_SPACING_MS: Record<SoundCueName, number> = {
  dice_roll: 560,
  pawn_step: 95,
  card_flip: 390,
  paper_slide: 380,
  money_pay: 460,
  money_receive: 430,
  cash_register: 360,
  build_branch: 270,
  build_holding: 310,
  sell_branch: 270,
  auction_gavel: 350,
  auction_bid: 270,
  auction_pass: 240,
  jail_lock: 370,
  jail_release: 330,
  trade_propose: 380,
  trade_decline: 250,
  bankruptcy: 540,
  victory: 660,
  turn_start: 620,
  chat_public: 230,
  chat_private: 250,
  error: 230,
};

/** Breathing pause (ms) appended after actual decoded sample duration per stage */
export const STAGE_BREATH_MS: Record<SoundStage, number> = {
  action: 65,
  payout: 55,
  register: 115,
  outcome: 120,
  notification: 85,
};

export interface MoveAnimationTiming {
  diceSettleMs: number;
  steps: number;
  stepMs: number;
  hasViaLeg: boolean;
  leg1Steps: number;
  leg1StepMs: number;
  leg1EndMs: number;
  cardPauseMs: number;
  leg2Steps: number;
  leg2StepMs: number;
  leg2Backward: boolean;
  leg2IsTeleport: boolean;
  landingMs: number;
  totalVisualMs: number;
}

export function computeMoveAnimationTiming(
  move: LastMove | null | undefined,
  isJailTeleport = false
): MoveAnimationTiming {
  if (!move) {
    return {
      diceSettleMs: 0,
      steps: 0,
      stepMs: 0,
      hasViaLeg: false,
      leg1Steps: 0,
      leg1StepMs: 0,
      leg1EndMs: 0,
      cardPauseMs: 0,
      leg2Steps: 0,
      leg2StepMs: 0,
      leg2Backward: false,
      leg2IsTeleport: false,
      landingMs: 0,
      totalVisualMs: 0,
    };
  }

  // Two-leg move: roll -> hop to Chance/Chest/Go-to-Jail -> readable pause -> secondary jump/hops
  if (typeof move.viaTileIndex === 'number') {
    const diceSettleMs = 540;
    const leg1Raw = (move.viaTileIndex - move.from + 40) % 40;
    const leg1Steps = leg1Raw > 0 ? leg1Raw : Math.max(1, move.dice[0] + move.dice[1]);
    const leg1StepMs = leg1Steps > 12 ? Math.max(32, Math.floor(960 / leg1Steps)) : 112;
    const leg1EndMs = diceSettleMs + leg1Steps * leg1StepMs;
    const cardPauseMs = move.cardPauseMs ?? 1400;

    if (move.isTeleport) {
      const landingMs = leg1EndMs + cardPauseMs + 220;
      return {
        diceSettleMs,
        steps: leg1Steps,
        stepMs: leg1StepMs,
        hasViaLeg: true,
        leg1Steps,
        leg1StepMs,
        leg1EndMs,
        cardPauseMs,
        leg2Steps: 0,
        leg2StepMs: 0,
        leg2Backward: false,
        leg2IsTeleport: true,
        landingMs,
        totalVisualMs: landingMs + 220,
      };
    }

    const leg2Backward = Boolean(move.leg2Backward);
    const leg2Raw = leg2Backward
      ? (move.viaTileIndex - move.to + 40) % 40
      : (move.to - move.viaTileIndex + 40) % 40;
    const leg2Steps = leg2Raw;
    const leg2StepMs = leg2Steps > 12 ? Math.max(36, Math.floor(980 / leg2Steps)) : 112;
    const landingMs = leg1EndMs + cardPauseMs + leg2Steps * leg2StepMs;
    return {
      diceSettleMs,
      steps: leg1Steps + leg2Steps,
      stepMs: leg1StepMs,
      hasViaLeg: true,
      leg1Steps,
      leg1StepMs,
      leg1EndMs,
      cardPauseMs,
      leg2Steps,
      leg2StepMs,
      leg2Backward,
      leg2IsTeleport: false,
      landingMs,
      totalVisualMs: landingMs + 220,
    };
  }

  if (move.isTeleport) {
    if (isJailTeleport) {
      return {
        diceSettleMs: 0,
        steps: 0,
        stepMs: 0,
        hasViaLeg: false,
        leg1Steps: 0,
        leg1StepMs: 0,
        leg1EndMs: 140,
        cardPauseMs: 0,
        leg2Steps: 0,
        leg2StepMs: 0,
        leg2Backward: false,
        leg2IsTeleport: true,
        landingMs: 140,
        totalVisualMs: 320,
      };
    }
    return {
      diceSettleMs: 540,
      steps: 0,
      stepMs: 0,
      hasViaLeg: false,
      leg1Steps: 0,
      leg1StepMs: 0,
      leg1EndMs: 540,
      cardPauseMs: 0,
      leg2Steps: 0,
      leg2StepMs: 0,
      leg2Backward: false,
      leg2IsTeleport: true,
      landingMs: 540,
      totalVisualMs: 720,
    };
  }

  const diceSettleMs = 540;
  const rawSteps = (move.to - move.from + 40) % 40;
  const steps = rawSteps > 0 ? rawSteps : Math.max(1, move.dice[0] + move.dice[1]);
  const stepMs = steps > 12 ? Math.max(32, Math.floor(960 / steps)) : 112;
  const landingMs = diceSettleMs + steps * stepMs;
  return {
    diceSettleMs,
    steps,
    stepMs,
    hasViaLeg: false,
    leg1Steps: steps,
    leg1StepMs: stepMs,
    leg1EndMs: landingMs,
    cardPauseMs: 0,
    leg2Steps: 0,
    leg2StepMs: 0,
    leg2Backward: false,
    leg2IsTeleport: false,
    landingMs,
    totalVisualMs: landingMs + 220,
  };
}

/**
 * Turns a list of ordered game cues into strictly non-overlapping timestamps
 * starting at `startDelayMs`. Optionally accepts actual decoded sample durations
 * (in ms) so each step starts cleanly right after the previous sample finishes.
 */
export function buildOrderedSoundTimeline(
  startDelayMs: number,
  cues: SoundCueItem[],
  resolveCueDurationMs?: (cue: SoundCueName) => number | null
): TimedSoundCue[] {
  const result: TimedSoundCue[] = [];
  let cursor = Math.max(0, Math.round(startDelayMs));
  for (const item of cues) {
    result.push({ ...item, delayMs: cursor });
    let stepSpan: number;
    if (typeof item.gapAfterMs === 'number') {
      stepSpan = item.gapAfterMs;
    } else {
      const measuredMs = resolveCueDurationMs?.(item.cue);
      if (measuredMs && measuredMs > 40) {
        stepSpan = Math.round(measuredMs + STAGE_BREATH_MS[item.stage]);
      } else {
        stepSpan = CUE_SPACING_MS[item.cue] ?? 360;
      }
    }
    cursor += Math.max(140, Math.round(stepSpan));
  }
  return result;
}

export interface TransitionSoundPlan {
  cues: SoundCueItem[];
  consumedCardAt: number | null;
}

/**
 * Pure deterministic event sequencer for every RoomState transition.
 *
 * Enforces strict chronological stages so sounds NEVER collide or invert:
 *   1. action       (card flip / gavel / build / contract slide)
 *   2. payout       (banknote rustle: money_pay or money_receive)
 *   3. register     (mechanical cash register click: cash_register)
 *   4. outcome      (jail lock / jail release / bankruptcy / victory)
 *   5. notification (turn_start — ALWAYS strictly last)
 */
export function planTransitionSoundEvents(
  prev: RoomState,
  next: RoomState,
  myPlayerId: string,
  freshDeltas: MoneyDelta[],
  lastCardAt: number | null
): TransitionSoundPlan {
  const cues: SoundCueItem[] = [];
  let consumedCardAt = lastCardAt;

  // Helper: pick whether the current viewer experienced an outgoing or incoming flow
  const resolveCashFlowForDeltaList = (
    deltas: MoneyDelta[]
  ): { cue: 'money_pay' | 'money_receive'; volume: number } | null => {
    if (deltas.length === 0) return null;
    const myDelta = deltas.find((d) => d.playerId === myPlayerId);
    if (myDelta) {
      return {
        cue: myDelta.amount < 0 ? 'money_pay' : 'money_receive',
        volume: 1,
      };
    }
    // Observer hears outgoing payout first when both sides exist (payer -> register)
    const payDelta = deltas.find((d) => d.amount < 0);
    if (payDelta) {
      return { cue: 'money_pay', volume: 0.72 };
    }
    return { cue: 'money_receive', volume: 0.72 };
  };

  // 1. Victory — immediate clean climax (after any final payment if present)
  if (next.status === 'finished' && prev.status !== 'finished') {
    cues.push({ cue: 'victory', stage: 'outcome', volume: 1 });
    return { cues, consumedCardAt };
  }

  // 2. Bankruptcy
  const newlyBankrupt = next.players.some((np) => {
    const pp = prev.players.find((p) => p.id === np.id);
    return pp && !pp.bankrupt && np.bankrupt;
  });
  if (newlyBankrupt) {
    cues.push({ cue: 'bankruptcy', stage: 'outcome', volume: 1 });
    return { cues, consumedCardAt };
  }

  // Track whether an explicit structured economy action already handled the financial deltas
  let handledSpecificEconomy = false;

  // 2b. Corner Dice Bet (1–6) resolution: dice roll -> banknote payout/receive -> register click
  if (
    next.lastDiceBetResult &&
    next.lastDiceBetResult.id !== prev.lastDiceBetResult?.id
  ) {
    const isMe = next.lastDiceBetResult.playerId === myPlayerId;
    cues.push({ cue: 'dice_roll', stage: 'action', volume: isMe ? 1 : 0.85, gapAfterMs: 560 });
    cues.push({
      cue: next.lastDiceBetResult.won ? 'money_receive' : 'money_pay',
      stage: 'payout',
      volume: isMe ? 1 : 0.78,
    });
    cues.push({
      cue: 'cash_register',
      stage: 'register',
      volume: isMe ? 1 : 0.8,
    });
    handledSpecificEconomy = true;
  }

  // 3. Auction lifecycle
  const wasAuction = prev.turnPhase === 'awaiting_auction' && prev.auction !== null;
  const isAuction = next.turnPhase === 'awaiting_auction' && next.auction !== null;

  if (!wasAuction && isAuction) {
    cues.push({ cue: 'auction_gavel', stage: 'action', volume: 1 });
    handledSpecificEconomy = true;
  } else if (wasAuction && isAuction && prev.auction && next.auction) {
    if (next.auction.highestBid > prev.auction.highestBid) {
      cues.push({ cue: 'auction_bid', stage: 'action', volume: 1 });
      handledSpecificEconomy = true;
    } else if (next.auction.activeBidderIds.length < prev.auction.activeBidderIds.length) {
      cues.push({ cue: 'auction_pass', stage: 'action', volume: 1 });
      handledSpecificEconomy = true;
    }
  } else if (wasAuction && !isAuction && prev.auction) {
    const wonProp = next.properties[prev.auction.tileIndex];
    if (wonProp?.ownerId) {
      // Gavel -> banknote payout -> cash register click
      const isWinnerMe = wonProp.ownerId === myPlayerId;
      cues.push({ cue: 'auction_gavel', stage: 'action', volume: 0.95 });
      cues.push({ cue: 'money_pay', stage: 'payout', volume: isWinnerMe ? 1 : 0.78 });
      cues.push({ cue: 'cash_register', stage: 'register', volume: isWinnerMe ? 1 : 0.8 });
    } else {
      cues.push({ cue: 'auction_pass', stage: 'action', volume: 0.9 });
    }
    handledSpecificEconomy = true;
  }

  // 4. Trade lifecycle
  const prevTradeMap = new Map(prev.trades.map((t) => [t.id, t]));
  let tradeCompleted = false;
  if (!handledSpecificEconomy) {
    for (const t of next.trades) {
      const old = prevTradeMap.get(t.id);
      if (!old && t.status === 'pending') {
        cues.push({ cue: 'trade_propose', stage: 'action', volume: 1 });
        handledSpecificEconomy = true;
        break;
      }
      if (old && old.status === 'pending' && t.status === 'accepted') {
        // Deed slide -> banknote transfer (if cash involved) -> register click
        cues.push({ cue: 'paper_slide', stage: 'action', volume: 0.9 });
        const hasCash = t.offerCash > 0 || t.requestCash > 0;
        if (hasCash) {
          const flow = resolveCashFlowForDeltaList(freshDeltas);
          cues.push({
            cue: flow?.cue ?? 'money_pay',
            stage: 'payout',
            volume: flow?.volume ?? 0.9,
          });
        }
        cues.push({ cue: 'cash_register', stage: 'register', volume: 0.95 });
        tradeCompleted = true;
        handledSpecificEconomy = true;
        break;
      }
      if (old && old.status === 'pending' && t.status === 'declined') {
        cues.push({ cue: 'trade_decline', stage: 'action', volume: 1 });
        handledSpecificEconomy = true;
        break;
      }
    }
  }

  // 5. Direct property actions: buy / build / sell / mortgage / unmortgage
  if (!handledSpecificEconomy && !tradeCompleted) {
    for (const [idxStr, nextProp] of Object.entries(next.properties)) {
      const prevProp = prev.properties[Number(idxStr)];
      if (!prevProp) continue;

      if (!prevProp.ownerId && nextProp.ownerId) {
        // Buying property: banknote payout -> cash register click
        const isMe = nextProp.ownerId === myPlayerId;
        cues.push({ cue: 'money_pay', stage: 'payout', volume: isMe ? 1 : 0.78 });
        cues.push({ cue: 'cash_register', stage: 'register', volume: isMe ? 1 : 0.8 });
        handledSpecificEconomy = true;
        break;
      }

      if (prevProp.ownerId === nextProp.ownerId && nextProp.houses > prevProp.houses) {
        // Building branch/holding: build tap -> banknote payout -> cash register click
        const isMe = nextProp.ownerId === myPlayerId;
        cues.push({
          cue: nextProp.houses === 5 ? 'build_holding' : 'build_branch',
          stage: 'action',
          volume: isMe ? 1 : 0.8,
        });
        cues.push({ cue: 'money_pay', stage: 'payout', volume: isMe ? 0.95 : 0.72 });
        cues.push({ cue: 'cash_register', stage: 'register', volume: isMe ? 0.95 : 0.75 });
        handledSpecificEconomy = true;
        break;
      }

      if (prevProp.ownerId === nextProp.ownerId && nextProp.houses < prevProp.houses) {
        // Selling branch: demolish tap -> banknote receive -> cash register click
        const isMe = nextProp.ownerId === myPlayerId;
        cues.push({ cue: 'sell_branch', stage: 'action', volume: isMe ? 0.9 : 0.75 });
        cues.push({ cue: 'money_receive', stage: 'payout', volume: isMe ? 1 : 0.78 });
        cues.push({ cue: 'cash_register', stage: 'register', volume: isMe ? 0.95 : 0.75 });
        handledSpecificEconomy = true;
        break;
      }

      if (!prevProp.mortgaged && nextProp.mortgaged) {
        // Mortgage: paper deed -> banknote receive -> cash register click
        const isMe = nextProp.ownerId === myPlayerId;
        cues.push({ cue: 'paper_slide', stage: 'action', volume: isMe ? 0.9 : 0.75 });
        cues.push({ cue: 'money_receive', stage: 'payout', volume: isMe ? 1 : 0.78 });
        cues.push({ cue: 'cash_register', stage: 'register', volume: isMe ? 0.95 : 0.75 });
        handledSpecificEconomy = true;
        break;
      }

      if (prevProp.mortgaged && !nextProp.mortgaged) {
        // Unmortgage: banknote payout -> cash register click
        const isMe = nextProp.ownerId === myPlayerId;
        cues.push({ cue: 'money_pay', stage: 'payout', volume: isMe ? 1 : 0.78 });
        cues.push({ cue: 'cash_register', stage: 'register', volume: isMe ? 1 : 0.8 });
        handledSpecificEconomy = true;
        break;
      }
    }
  }

  // 6. Jail release without rolling (bail payment or jail-free card)
  const releasedPlayer = next.players.find((np) => {
    const pp = prev.players.find((p) => p.id === np.id);
    return pp && pp.inJail && !np.inJail;
  });
  const movedThisUpdate = Boolean(next.lastMove && next.lastMove.id !== prev.lastMove?.id);

  if (releasedPlayer && !movedThisUpdate) {
    const paidBail = freshDeltas.some(
      (d) => d.playerId === releasedPlayer.id && d.amount < 0
    );
    const isMe = releasedPlayer.id === myPlayerId;
    if (paidBail) {
      cues.push({ cue: 'money_pay', stage: 'payout', volume: isMe ? 1 : 0.78 });
      cues.push({ cue: 'cash_register', stage: 'register', volume: isMe ? 0.95 : 0.75 });
    } else {
      cues.push({ cue: 'card_flip', stage: 'action', volume: isMe ? 0.95 : 0.78 });
    }
    cues.push({ cue: 'jail_release', stage: 'outcome', volume: isMe ? 1 : 0.8 });
    handledSpecificEconomy = true;
  }

  // 7. Movement-driven events (Start bonus, Chance/Chest card, Rent/Tax/Card cash transfers)
  if (!handledSpecificEconomy) {
    const startDeltas = freshDeltas.filter(
      (d) =>
        d.reason.includes('Точная остановка на «Старте»') ||
        d.reason.includes('Прохождение «Старта»')
    );
    const nonStartDeltas = freshDeltas.filter(
      (d) =>
        !d.reason.includes('Точная остановка на «Старте»') &&
        !d.reason.includes('Прохождение «Старта»')
    );

    const cardDrawn = Boolean(
      next.activeCard && next.activeCard.drawnAt !== consumedCardAt
    );
    if (cardDrawn && next.activeCard) {
      consumedCardAt = next.activeCard.drawnAt;
    }

    // 7a. If Start passed/landed first
    if (startDeltas.length > 0) {
      const startFlow = resolveCashFlowForDeltaList(startDeltas);
      cues.push({
        cue: 'money_receive',
        stage: 'payout',
        volume: startFlow?.volume ?? 0.9,
      });
      // Only fire an intermediate register click if there isn't a second cash transfer immediately after
      if (nonStartDeltas.length === 0) {
        cues.push({
          cue: 'cash_register',
          stage: 'register',
          volume: startFlow?.volume ?? 0.9,
        });
      }
    }

    // 7b. Chance / Chest card drawn (leave a clear readable beat before financial settlement)
    if (cardDrawn) {
      cues.push({
        cue: 'card_flip',
        stage: 'action',
        volume: 1,
        gapAfterMs: nonStartDeltas.length > 0 ? 750 : undefined,
      });
    }

    // 7c. Rent / Tax / Card cash payout -> Cash register click
    if (nonStartDeltas.length > 0) {
      const cashFlow = resolveCashFlowForDeltaList(nonStartDeltas);
      if (cashFlow) {
        cues.push({
          cue: cashFlow.cue,
          stage: 'payout',
          volume: cashFlow.volume,
        });
        cues.push({
          cue: 'cash_register',
          stage: 'register',
          volume: Math.min(1, cashFlow.volume + 0.04),
        });
      }
    }
  } else if (next.activeCard && next.activeCard.drawnAt !== consumedCardAt) {
    // Keep card watermark in sync even if handled earlier
    consumedCardAt = next.activeCard.drawnAt;
  }

  // 8. Outcome: sent to jail (plays after card flip / payment if triggered by Chance/doubles)
  const newlyJailed = next.players.some((np) => {
    const pp = prev.players.find((p) => p.id === np.id);
    return pp && !pp.inJail && np.inJail;
  });
  if (newlyJailed) {
    cues.push({ cue: 'jail_lock', stage: 'outcome', volume: 1 });
  }

  // 9. Notification: turn control passed to you (ALWAYS strictly last!)
  if (
    next.status === 'playing' &&
    prev.status === 'playing' &&
    next.currentTurnIndex !== prev.currentTurnIndex &&
    next.players[next.currentTurnIndex]?.id === myPlayerId
  ) {
    cues.push({ cue: 'turn_start', stage: 'notification', volume: 1 });
  }

  return { cues, consumedCardAt };
}

/**
 * Computes a natural bot pacing delay so bots NEVER cut off dice rolls,
 * pawn hopping animations, or post-landing payout -> register -> notification chains.
 */
export function computeBotActionDelayMs(
  room: RoomState,
  moveJustBroadcast: boolean
): number {
  const baseDelay =
    room.turnPhase === 'awaiting_roll'
      ? 1250
      : room.turnPhase === 'awaiting_decision'
      ? 1350
      : room.turnPhase === 'awaiting_dice_bet'
      ? 1350
      : room.turnPhase === 'awaiting_auction'
      ? 1100
      : 1050;

  if (!moveJustBroadcast || !room.lastMove) {
    return baseDelay;
  }

  const mover = room.players.find((p) => p.id === room.lastMove?.playerId);
  const isJailTeleport = Boolean(room.lastMove.isTeleport && mover?.inJail);
  const timing = computeMoveAnimationTiming(room.lastMove, isJailTeleport);

  let postLandingBuffer = 860;
  if (room.activeCard) postLandingBuffer += 1550;
  if (room.lastRentEvent && room.lastRentEvent.timestamp >= room.lastMove.timestamp - 50) {
    postLandingBuffer += 560;
  }
  if (room.lastMove.passedGo) {
    postLandingBuffer += 460;
  }

  return Math.max(baseDelay, timing.landingMs + postLandingBuffer);
}
