import {
  CUE_SPACING_MS,
  STAGE_BREATH_MS,
  SoundCueItem,
  SoundCueName,
  SoundStage,
  buildOrderedSoundTimeline,
} from './soundTiming';

export type SampleKey =
  | 'dice-roll-1'
  | 'dice-roll-2'
  | 'pawn-step'
  | 'cash-register'
  | 'money-receive'
  | 'money-pay'
  | 'paper-slide'
  | 'card-flip'
  | 'auction-gavel'
  | 'auction-bid'
  | 'auction-pass'
  | 'build-branch'
  | 'jail-lock'
  | 'jail-release'
  | 'turn-start'
  | 'chat-ping'
  | 'victory'
  | 'bankruptcy'
  | 'error';

export const SOUND_SAMPLE_URLS: Record<SampleKey, string> = {
  'dice-roll-1': '/sounds/dice-roll-1.mp3',
  'dice-roll-2': '/sounds/dice-roll-2.mp3',
  'pawn-step': '/sounds/pawn-step.mp3',
  'cash-register': '/sounds/cash-register.mp3',
  'money-receive': '/sounds/money-receive.mp3',
  'money-pay': '/sounds/money-pay.mp3',
  'paper-slide': '/sounds/paper-slide.mp3',
  'card-flip': '/sounds/card-flip.mp3',
  'auction-gavel': '/sounds/auction-gavel.mp3',
  'auction-bid': '/sounds/auction-bid.mp3',
  'auction-pass': '/sounds/auction-pass.mp3',
  'build-branch': '/sounds/build-branch.mp3',
  'jail-lock': '/sounds/jail-lock.mp3',
  'jail-release': '/sounds/jail-release.mp3',
  'turn-start': '/sounds/turn-start.mp3',
  'chat-ping': '/sounds/chat-ping.mp3',
  victory: '/sounds/victory.mp3',
  bankruptcy: '/sounds/bankruptcy.mp3',
  error: '/sounds/error.mp3',
};

interface AtomicCuePlaybackSpec {
  sample: SampleKey;
  gain: number;
  rate: number;
}

const ATOMIC_CUE_SPECS: Record<Exclude<SoundCueName, 'dice_roll'>, AtomicCuePlaybackSpec> = {
  pawn_step: { sample: 'pawn-step', gain: 0.25, rate: 1.0 },
  card_flip: { sample: 'card-flip', gain: 0.72, rate: 1.0 },
  paper_slide: { sample: 'paper-slide', gain: 0.68, rate: 1.0 },
  // Studio recordings of crisp paper banknote rustling & mechanical cash register click
  money_pay: { sample: 'money-pay', gain: 0.86, rate: 1.0 },
  money_receive: { sample: 'money-receive', gain: 0.88, rate: 1.0 },
  cash_register: { sample: 'cash-register', gain: 0.82, rate: 1.0 },
  build_branch: { sample: 'build-branch', gain: 0.74, rate: 1.0 },
  build_holding: { sample: 'build-branch', gain: 0.82, rate: 0.88 },
  sell_branch: { sample: 'build-branch', gain: 0.58, rate: 0.82 },
  auction_gavel: { sample: 'auction-gavel', gain: 0.76, rate: 0.98 },
  auction_bid: { sample: 'auction-bid', gain: 0.74, rate: 1.0 },
  auction_pass: { sample: 'auction-pass', gain: 0.58, rate: 0.96 },
  jail_lock: { sample: 'jail-lock', gain: 0.78, rate: 0.96 },
  jail_release: { sample: 'jail-release', gain: 0.74, rate: 1.02 },
  trade_propose: { sample: 'paper-slide', gain: 0.72, rate: 1.02 },
  trade_decline: { sample: 'auction-pass', gain: 0.6, rate: 0.88 },
  bankruptcy: { sample: 'bankruptcy', gain: 0.76, rate: 0.88 },
  victory: { sample: 'victory', gain: 0.8, rate: 1.0 },
  turn_start: { sample: 'turn-start', gain: 0.7, rate: 1.0 },
  chat_public: { sample: 'chat-ping', gain: 0.44, rate: 1.0 },
  chat_private: { sample: 'chat-ping', gain: 0.52, rate: 1.15 },
  error: { sample: 'error', gain: 0.58, rate: 0.92 },
};

export type SoundMode = 'all' | 'turn_only' | 'muted';

const SOUND_MODE_STORAGE_KEY = 'monopoly_sound_mode';

export function shouldPlaySoundCue(mode: SoundMode, cue: SoundCueName): boolean {
  if (mode === 'muted') return false;
  if (mode === 'turn_only') return cue === 'turn_start';
  return true;
}

export function nextSoundMode(mode: SoundMode): SoundMode {
  if (mode === 'all') return 'turn_only';
  if (mode === 'turn_only') return 'muted';
  return 'all';
}

function readStoredSoundMode(): SoundMode {
  if (typeof window === 'undefined') return 'all';
  try {
    const raw = window.localStorage.getItem(SOUND_MODE_STORAGE_KEY);
    if (raw === 'all' || raw === 'turn_only' || raw === 'muted') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'all';
}

class TabletopSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<SampleKey, AudioBuffer>();
  private loading = new Map<SampleKey, Promise<AudioBuffer | null>>();
  private preloadStarted = false;
  private mode: SoundMode = readStoredSoundMode();

  // Ordered event queue tracking (in performance.now() ms)
  private queueTailMs = 0;
  private pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  private diceVariant = 0;
  private lastStepAtMs = 0;
  private lastChatAtMs = 0;
  private lastErrorAtMs = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockAndPreload = () => {
        this.ensureContext();
        this.preloadAll();
      };
      window.addEventListener('pointerdown', unlockAndPreload, { once: true, passive: true });
      window.addEventListener('keydown', unlockAndPreload, { once: true, passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.mode === 'muted' || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.preloadStarted) {
      this.preloadAll();
    }
    return this.ctx;
  }

  public preloadAll(): void {
    if (this.preloadStarted || typeof window === 'undefined') return;
    this.preloadStarted = true;
    const keys = Object.keys(SOUND_SAMPLE_URLS) as SampleKey[];
    for (const key of keys) {
      void this.loadSample(key);
    }
  }

  private async loadSample(key: SampleKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;

    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const ctx = this.ctx;
    if (!ctx) return null;

    const promise = (async () => {
      try {
        const res = await fetch(SOUND_SAMPLE_URLS[key]);
        if (!res.ok) return null;
        const arrayBuffer = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        this.buffers.set(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(key);
      }
    })();

    this.loading.set(key, promise);
    return promise;
  }

  /** Returns decoded duration (ms) adjusted for playbackRate when available */
  private getCueDurationMs(cue: SoundCueName): number | null {
    if (cue === 'dice_roll') {
      const buf = this.buffers.get('dice-roll-1') ?? this.buffers.get('dice-roll-2');
      return buf ? buf.duration * 1000 : null;
    }
    const spec = ATOMIC_CUE_SPECS[cue];
    const buf = this.buffers.get(spec.sample);
    if (!buf) return null;
    return (buf.duration / spec.rate) * 1000;
  }

  /** Plays a decoded sample buffer with optional gain and playbackRate */
  private playSample(
    key: SampleKey,
    options: { gain?: number; rate?: number } = {}
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const { gain = 0.72, rate = 1.0 } = options;

    const startBuffer = (buf: AudioBuffer) => {
      if (this.mode === 'muted' || !this.ctx || !this.masterGain) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.5, Math.min(2.0, rate));

      const gainNode = this.ctx.createGain();
      gainNode.gain.value = Math.max(0.01, Math.min(1.25, gain));

      src.connect(gainNode);
      gainNode.connect(this.masterGain);
      src.start(this.ctx.currentTime);
    };

    const cached = this.buffers.get(key);
    if (cached) {
      startBuffer(cached);
      return;
    }

    void this.loadSample(key).then((buf) => {
      if (buf) {
        startBuffer(buf);
      }
    });
  }

  /** Cancels any queued future game cues (e.g., when a brand new roll begins or room resets) */
  public clearQueue(): void {
    for (const timer of this.pendingTimers) {
      clearTimeout(timer);
    }
    this.pendingTimers.clear();
    this.queueTailMs = 0;
  }

  public getMode(): SoundMode {
    return this.mode;
  }

  public setMode(mode: SoundMode): void {
    this.mode = mode;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SOUND_MODE_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write errors
      }
    }
    if (mode === 'muted') {
      this.clearQueue();
    } else {
      this.ensureContext();
    }
  }

  public cycleMode(): SoundMode {
    const next = nextSoundMode(this.mode);
    this.setMode(next);
    return next;
  }

  public isMuted(): boolean {
    return this.mode === 'muted';
  }

  public setMuted(muted: boolean): void {
    this.setMode(muted ? 'muted' : 'all');
  }

  /**
   * Plays a single atomic cue through the ordered event queue so consecutive
   * actions always have clear breathing room and never pile up into noise.
   */
  public enqueue(
    cue: SoundCueName,
    stage: SoundStage = 'action',
    volume = 1,
    gapAfterMs?: number
  ): void {
    if (!shouldPlaySoundCue(this.mode, cue)) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const startAt = Math.max(now, this.queueTailMs);
    const delayMs = Math.max(0, Math.round(startAt - now));
    const measuredMs = this.getCueDurationMs(cue);
    const spacing =
      gapAfterMs ??
      (measuredMs ? Math.round(measuredMs + STAGE_BREATH_MS[stage]) : CUE_SPACING_MS[cue] ?? 360);
    this.queueTailMs = startAt + Math.max(140, spacing);

    if (delayMs <= 4) {
      this.playCueImmediate(cue, volume);
      return;
    }

    const timer = setTimeout(() => {
      this.pendingTimers.delete(timer);
      this.playCueImmediate(cue, volume);
    }, delayMs);
    this.pendingTimers.add(timer);
  }

  /**
   * Enqueues a notification (chat ping or error) strictly AFTER any currently
   * running payout/register transaction finishes, capped at 1100ms wait so
   * notifications stay responsive while never stepping on transaction audio.
   */
  public enqueueNotification(cue: 'chat_public' | 'chat_private' | 'error'): void {
    if (!shouldPlaySoundCue(this.mode, cue)) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cappedStart = Math.min(Math.max(now, this.queueTailMs), now + 1100);
    const delayMs = Math.max(0, Math.round(cappedStart - now));
    const measuredMs = this.getCueDurationMs(cue);
    const spacing = measuredMs
      ? Math.round(measuredMs + STAGE_BREATH_MS.notification)
      : CUE_SPACING_MS[cue];
    this.queueTailMs = Math.max(this.queueTailMs, cappedStart + spacing);

    if (delayMs <= 4) {
      this.playCueImmediate(cue, 1);
      return;
    }

    const timer = setTimeout(() => {
      this.pendingTimers.delete(timer);
      this.playCueImmediate(cue, 1);
    }, delayMs);
    this.pendingTimers.add(timer);
  }

  /**
   * Schedules an ordered list of atomic cues starting at `startDelayMs` (e.g. right
   * after a pawn finishes hopping), strictly preserving stage sequence and
   * guaranteeing zero overlap with earlier cues and with each other.
   */
  public scheduleSequence(startDelayMs: number, cues: SoundCueItem[]): void {
    if (this.mode === 'muted' || cues.length === 0) return;
    const allowedCues = cues.filter((item) => shouldPlaySoundCue(this.mode, item.cue));
    if (allowedCues.length === 0) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const earliestStart = Math.max(now + Math.max(0, startDelayMs), this.queueTailMs);
    const baseDelay = Math.max(0, Math.round(earliestStart - now));
    const timeline = buildOrderedSoundTimeline(baseDelay, allowedCues, (cue) =>
      this.getCueDurationMs(cue)
    );

    for (const step of timeline) {
      const timer = setTimeout(() => {
        this.pendingTimers.delete(timer);
        this.playCueImmediate(step.cue, step.volume ?? 1);
      }, step.delayMs);
      this.pendingTimers.add(timer);
    }

    const last = timeline[timeline.length - 1];
    if (last) {
      const measuredMs = this.getCueDurationMs(last.cue);
      const lastGap =
        last.gapAfterMs ??
        (measuredMs
          ? Math.round(measuredMs + STAGE_BREATH_MS[last.stage])
          : CUE_SPACING_MS[last.cue] ?? 360);
      this.queueTailMs = Math.max(this.queueTailMs, now + last.delayMs + lastGap);
    }
  }

  /** Executes a single atomic cue cleanly using preloaded studio samples */
  public playCueImmediate(cue: SoundCueName, volume = 1): void {
    if (!shouldPlaySoundCue(this.mode, cue)) return;
    const v = Math.max(0.2, Math.min(1.2, volume));

    if (cue === 'dice_roll') {
      this.diceVariant = (this.diceVariant + 1) % 2;
      const key: SampleKey = this.diceVariant === 0 ? 'dice-roll-1' : 'dice-roll-2';
      const rate = 0.97 + this.diceVariant * 0.05;
      this.playSample(key, { gain: 0.78 * v, rate });
      return;
    }

    const spec = ATOMIC_CUE_SPECS[cue];
    this.playSample(spec.sample, {
      gain: spec.gain * v,
      rate: spec.rate,
    });
  }

  /** Immediate dice throw — clears stale pending cues so the new turn starts cleanly */
  public playDiceRoll(): void {
    this.clearQueue();
    if (!shouldPlaySoundCue(this.mode, 'dice_roll')) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.queueTailMs = now + CUE_SPACING_MS.dice_roll;
    this.playCueImmediate('dice_roll', 1);
  }

  /** Quiet throttled step tap on its own movement channel (untouched rhythm) */
  public playStepHop(stepIndex: number): void {
    if (!shouldPlaySoundCue(this.mode, 'pawn_step')) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastStepAtMs < 82) return;
    this.lastStepAtMs = now;
    const rate = 0.95 + (stepIndex % 6) * 0.025;
    this.playSample('pawn-step', { gain: 0.24, rate });
  }

  /** Queued notification ping — waits cleanly behind any active payout/register sequence */
  public playChatPing(isPrivate = false): void {
    const cue = isPrivate ? 'chat_private' : 'chat_public';
    if (!shouldPlaySoundCue(this.mode, cue)) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastChatAtMs < 240) return;
    this.lastChatAtMs = now;
    this.enqueueNotification(cue);
  }

  public playError(): void {
    if (!shouldPlaySoundCue(this.mode, 'error')) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastErrorAtMs < 220) return;
    this.lastErrorAtMs = now;
    this.enqueueNotification('error');
  }

  // Convenience queued wrappers (strictly sequential)
  public playMoneyPay(volume = 1): void {
    this.scheduleSequence(0, [
      { cue: 'money_pay', stage: 'payout', volume },
      { cue: 'cash_register', stage: 'register', volume },
    ]);
  }

  public playMoneyReceive(volume = 1): void {
    this.scheduleSequence(0, [
      { cue: 'money_receive', stage: 'payout', volume },
      { cue: 'cash_register', stage: 'register', volume },
    ]);
  }

  public playTurnStart(): void {
    this.enqueue('turn_start', 'notification', 1);
  }
}

export const soundFx = new TabletopSoundEngine();
