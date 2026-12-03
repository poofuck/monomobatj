import { FormEvent, useRef, useState } from 'react';
import { ArrowRight, Play, Users } from 'lucide-react';
import { DeckId } from '../shared/types';
import { loadSavedPlayerName, savePlayerName } from '../utils/playerNameStorage';
import { parseInviteRoomCode, stripInviteRoomParam } from '../utils/inviteLink';
import { AnimatedCardsBackdrop } from './AnimatedCardsBackdrop';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  connected: boolean;
  error: string | null;
  onCreateRoom: (playerName: string, deckId: DeckId, quickSolo?: boolean) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
}

function sanitizeRoomCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
}

function readInitialInviteCode(): string {
  if (typeof window === 'undefined') return '';
  return parseInviteRoomCode(window.location.search) ?? '';
}

function clearInviteParamFromUrl(): void {
  if (typeof window === 'undefined') return;
  const cleaned = stripInviteRoomParam(
    window.location.pathname,
    window.location.search,
    window.location.hash
  );
  if (cleaned !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(null, '', cleaned);
  }
}

export function TitleScreen({
  connected,
  error,
  onCreateRoom,
  onJoinRoom,
}: TitleScreenProps) {
  const [initialInviteCode] = useState<string>(() => readInitialInviteCode());
  const [mode, setMode] = useState<'create' | 'join'>(() => (initialInviteCode ? 'join' : 'create'));
  const [playerName, setPlayerName] = useState<string>(() => loadSavedPlayerName());
  const [roomCode, setRoomCode] = useState<string>(() => initialInviteCode);
  const [validationError, setValidationError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const handleNameChange = (value: string) => {
    setPlayerName(value);
    if (value.trim()) {
      savePlayerName(value);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = playerName.trim();
    if (!trimmedName) {
      setValidationError('Введите имя.');
      return;
    }
    const savedName = savePlayerName(trimmedName) || trimmedName;
    if (mode === 'join') {
      const cleanCode = sanitizeRoomCode(roomCode);
      if (cleanCode.length < 4) {
        setValidationError('Введите 4-значный код комнаты.');
        return;
      }
      setValidationError(null);
      clearInviteParamFromUrl();
      onJoinRoom(cleanCode, savedName);
    } else {
      setValidationError(null);
      clearInviteParamFromUrl();
      onCreateRoom(savedName, 'default', false);
    }
  };

  const handleQuickSolo = () => {
    const trimmedName = playerName.trim() || loadSavedPlayerName();
    const savedName = savePlayerName(trimmedName) || trimmedName;
    setValidationError(null);
    clearInviteParamFromUrl();
    onCreateRoom(savedName, 'default', true);
  };

  const activeError = validationError || error;
  const isJoin = mode === 'join';

  return (
    <main className="relative flex min-h-[100dvh] w-screen items-center justify-center overflow-x-hidden overflow-y-auto bg-[#181C24] px-4 py-6 sm:p-8 text-slate-100">
      {/* Full-Viewport Ambient SSS Corporate Cards Background */}
      <AnimatedCardsBackdrop />

      {/* Centered Lobby Creation & Join Card */}
      <section
        aria-label="Создание и вход в лобби"
        className="relative z-10 w-full max-w-[440px] rounded-[24px] sm:rounded-[26px] border border-white/12 bg-[#212733] px-5 py-6 sm:px-9 sm:py-9 [@media(max-height:460px)]:py-4 [@media(max-height:460px)]:space-y-3.5 shadow-[0_24px_64px_rgba(0,0,0,0.55),0_4px_16px_rgba(0,0,0,0.35)] space-y-5 sm:space-y-6"
      >
        <div className="flex flex-col items-center text-center">
          <svg
            width="230"
            height="44"
            viewBox="0 0 230 44"
            fill="none"
            role="img"
            aria-label="Монополия"
            className="max-w-full h-auto"
          >
            <rect x="0" y="1" width="42" height="42" rx="12" fill="#F1F5F9" />
            <path
              d="M11 30V14L21 24L31 14V30"
              stroke="#181C24"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="33" y="29" width="4" height="4" rx="2" fill="#4DA8BC" />
            <text
              x="56"
              y="30"
              fill="#F8FAFC"
              fontFamily="Manrope, sans-serif"
              fontWeight="800"
              fontSize="24"
              letterSpacing="-0.03em"
            >
              МОНОПОЛИЯ
            </text>
          </svg>
        </div>

        {/* Interactive Form Zone */}
        <form onSubmit={handleSubmit} className="space-y-4 [@media(max-height:460px)]:space-y-2.5">
          {/* GPU-Composited Mode Switcher (Zero Layout Thrash) */}
          <div className="relative grid grid-cols-2 p-1 rounded-2xl bg-[#161B24] border border-white/[0.08]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-xl bg-slate-100 shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
              style={{
                transform: isJoin ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
              }}
            />
            {(['create', 'join'] as const).map((tab) => {
              const active = mode === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setValidationError(null);
                  }}
                  className={`relative z-10 min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                    active ? 'text-slate-950' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab === 'create' ? 'Создать комнату' : 'Войти по коду'}
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="player-name-input"
              className="block text-xs font-semibold text-slate-400 mb-1.5"
            >
              Имя
            </label>
            <input
              ref={nameInputRef}
              id="player-name-input"
              type="text"
              value={playerName}
              onChange={(e) => handleNameChange(e.target.value)}
              maxLength={18}
              placeholder="Имя игрока"
              className="w-full min-h-[44px] rounded-xl bg-[#161B24] px-3.5 py-2.5 text-[16px] sm:text-sm font-medium text-slate-100 placeholder:text-slate-500 border border-white/10 focus:border-white/30 focus:bg-[#121721] focus:outline-none transition-colors duration-150"
            />
          </div>

          {/* Native CSS Grid-Row Reveal for Room Code (No JS Height Loop) */}
          <div
            aria-hidden={!isJoin}
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isJoin
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none !mt-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="pt-0.5">
                <label
                  htmlFor="room-code-input"
                  className="block text-xs font-semibold text-slate-400 mb-1.5"
                >
                  Код комнаты
                </label>
                <input
                  id="room-code-input"
                  type="text"
                  tabIndex={isJoin ? 0 : -1}
                  value={roomCode}
                  onChange={(e) => setRoomCode(sanitizeRoomCode(e.target.value))}
                  placeholder="ABCD"
                  className="w-full min-h-[44px] rounded-xl bg-[#161B24] px-3.5 py-2.5 text-base font-mono-num font-bold tracking-[0.22em] text-slate-100 placeholder:text-slate-500 uppercase border border-white/10 focus:border-white/30 focus:bg-[#121721] focus:outline-none transition-colors duration-150"
                />
              </div>
            </div>
          </div>

          {activeError && (
            <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
              {activeError}
            </p>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="submit"
              disabled={!connected}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-slate-100 text-slate-950 text-sm font-bold hover:bg-white active:scale-[0.99] disabled:opacity-45 transition-[background-color,transform] duration-150 cursor-pointer whitespace-nowrap shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
            >
              {isJoin ? (
                <>
                  <span>Войти в лобби</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              ) : (
                <>
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Создать комнату</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-start="true"
              disabled={!connected}
              onClick={handleQuickSolo}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl border border-white/10 bg-white/[0.05] text-slate-200 text-xs sm:text-[13px] font-semibold hover:bg-white/[0.1] hover:border-white/20 hover:text-white active:scale-[0.99] disabled:opacity-45 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>Играть с ботом</span>
            </button>

            <PWAInstallButton />
          </div>
        </form>
      </section>
    </main>
  );
}
