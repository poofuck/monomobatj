import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bot, Check, Copy, Link2, LogOut, Play, Send, Trash2 } from 'lucide-react';
import {
  DEFAULT_ROOM_SETTINGS,
  MAX_PLAYERS,
  STARTING_BALANCE_OPTIONS,
  TURN_TIMER_OPTIONS,
} from '../shared/boardData';
import { RoomSettings, RoomState } from '../shared/types';
import { splitTextWithPlayerMentions } from '../utils/chatFormatting';
import { getDiceSkinSpec } from '../utils/diceSkin';
import { buildInviteLink } from '../utils/inviteLink';
import { AnimatedCardsBackdrop } from './AnimatedCardsBackdrop';
import { DiceSkinPreview } from './Dice3D';
import { TokenIcon } from './TokenIcon';

interface LobbyScreenProps {
  room: RoomState;
  playerId: string;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string) => void;
}

export function LobbyScreen({
  room,
  playerId,
  onAddBot,
  onRemoveBot,
  onUpdateSettings,
  onStartGame,
  onLeaveRoom,
  onSendChat,
}: LobbyScreenProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [draft, setDraft] = useState('');
  const [mobileTab, setMobileTab] = useState<'players' | 'chat'>('players');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const settings = room.settings ?? DEFAULT_ROOM_SETTINGS;
  const isHost = room.hostId === playerId;
  const canStart = isHost && room.players.length >= 2;
  const playerById = useMemo(
    () => new Map(room.players.map((p) => [p.id, p])),
    [room.players]
  );
  const chatPlayers = useMemo(
    () => room.players.map((p) => ({ name: p.name, color: p.color })),
    [room.players]
  );

  const lastMessageId = room.chat[room.chat.length - 1]?.id ?? null;

  useLayoutEffect(() => {
    const scrollToBottom = () => {
      const el = chatScrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    };
    scrollToBottom();
    const raf = requestAnimationFrame(scrollToBottom);
    return () => cancelAnimationFrame(raf);
  }, [lastMessageId, room.chat.length, mobileTab]);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleCopyInviteLink = () => {
    const url = buildInviteLink(window.location.origin, room.code);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <main className="relative flex h-[100dvh] lg:h-screen w-screen items-center justify-center bg-[#181C24] text-slate-100 p-2.5 sm:p-5 lg:p-8 pb-[max(10px,env(safe-area-inset-bottom))] lg:pb-8 overflow-hidden">
      {/* Shared Ambient SSS Corporate Cards Background */}
      <AnimatedCardsBackdrop />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col lg:grid h-[min(600px,100%)] lg:h-full lg:max-h-[720px] w-full max-w-[1020px] lg:grid-cols-[1.25fr_0.95fr] overflow-hidden rounded-[20px] lg:rounded-[24px] bg-[#212733] border border-white/12 shadow-[0_24px_64px_rgba(0,0,0,0.55),0_4px_16px_rgba(0,0,0,0.35)]"
      >
        {/* Mobile Top Bar: Header + Players/Chat Switcher */}
        <div className="lg:hidden shrink-0 border-b border-white/[0.08] bg-[#212733] px-3.5 pt-3 pb-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-lg font-extrabold tracking-tight text-slate-100">
              Лобби
            </h1>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label={`Скопировать код комнаты ${room.code}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#161B24] border border-white/10 px-2.5 py-1.5 hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
              >
                <span className="text-[11px] font-semibold text-slate-400">Код</span>
                <span className="text-xs font-mono-num font-bold tracking-[0.16em] text-slate-100">
                  {room.code}
                </span>
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-[#6EE7B7]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>
              <button
                type="button"
                data-testid="copy-invite-link-mobile"
                onClick={handleCopyInviteLink}
                aria-label="Скопировать ссылку-приглашение"
                title="Скопировать ссылку-приглашение"
                className="inline-flex items-center gap-1 rounded-xl bg-[#161B24] border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-[#6EE7B7]" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>{copiedLink ? 'Готово' : 'Ссылка'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#161B24] border border-white/[0.08] p-1">
            <button
              type="button"
              data-testid="lobby-mobile-tab-players"
              onClick={() => setMobileTab('players')}
              className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                mobileTab === 'players'
                  ? 'bg-slate-100 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Игроки ({room.players.length}/{MAX_PLAYERS})
            </button>
            <button
              type="button"
              data-testid="lobby-mobile-tab-chat"
              onClick={() => setMobileTab('chat')}
              className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                mobileTab === 'chat'
                  ? 'bg-slate-100 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Чат{room.chat.length > 0 ? ` (${room.chat.length})` : ''}
            </button>
          </div>
        </div>

        {/* Left: Room Code, Players, Start */}
        <section
          className={`${
            mobileTab === 'players' ? 'flex' : 'hidden lg:flex'
          } flex-1 flex-col justify-between p-3.5 sm:p-6 lg:p-8 lg:border-r border-white/[0.08] min-h-0`}
        >
          <div className="space-y-3 lg:space-y-6 overflow-y-auto minimal-scroll pr-0.5">
            {/* Desktop Header with Room Code & Invite Link */}
            <div className="hidden lg:flex items-center justify-between gap-3">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-100">
                Лобби
              </h1>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="copy-room-code"
                  onClick={handleCopyCode}
                  aria-label={`Скопировать код комнаты ${room.code}`}
                  title="Скопировать код комнаты"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#161B24] border border-white/10 px-3 py-2 hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
                >
                  <span className="text-[11px] font-semibold text-slate-400">Код</span>
                  <span className="text-sm font-mono-num font-bold tracking-[0.18em] text-slate-100">
                    {room.code}
                  </span>
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-[#6EE7B7]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
                <button
                  type="button"
                  data-testid="copy-invite-link"
                  onClick={handleCopyInviteLink}
                  aria-label="Скопировать ссылку-приглашение"
                  title="Скопировать ссылку-приглашение"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#161B24] border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-[#6EE7B7]" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{copiedLink ? 'Скопировано' : 'Ссылка'}</span>
                </button>
              </div>
            </div>

            {/* Players List */}
            <div>
              {(isHost && room.players.length < MAX_PLAYERS) ? (
                <div className="flex items-center justify-end lg:justify-between mb-2">
                  <span className="hidden lg:inline text-xs font-semibold text-slate-400">
                    Игроки ({room.players.length}/{MAX_PLAYERS})
                  </span>
                  <button
                    type="button"
                    onClick={onAddBot}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Добавить бота</span>
                  </button>
                </div>
              ) : (
                <div className="hidden lg:flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-400">
                    Игроки ({room.players.length}/{MAX_PLAYERS})
                  </span>
                </div>
              )}

              <div className="space-y-2">
                {room.players.map((p) => {
                  const skinSpec = getDiceSkinSpec(p.diceSkin);
                  return (
                    <div
                      key={p.id}
                      data-testid="lobby-player-row"
                      data-player-color={p.color}
                      data-player-dice-skin={skinSpec.id}
                      className="flex items-center justify-between rounded-2xl border border-white/[0.09] px-3.5 py-2.5 bg-[#1A202B]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <TokenIcon name={p.name} color={p.color} size={26} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-100 truncate">{p.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {p.id === room.hostId ? 'Хост' : p.isBot ? 'Бот' : 'Игрок'}
                            {p.id === playerId ? ' · Вы' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div
                          title={`Кубики: ${skinSpec.label}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400"
                        >
                          <DiceSkinPreview skin={skinSpec.id} value={5} size={20} />
                        </div>

                        {isHost && p.isBot && (
                          <button
                            type="button"
                            onClick={() => onRemoveBot(p.id)}
                            aria-label={`Удалить бота ${p.name}`}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-[#FCA5A5] hover:bg-[#C95B5B]/15 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Room Match Settings */}
            <div
              data-testid="lobby-settings-panel"
              className="rounded-2xl border border-white/[0.08] bg-[#161B24] p-3 sm:p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400">
                  Настройки партии
                </span>
                {!isHost && (
                  <span className="text-[10.5px] text-slate-500">Меняет хост</span>
                )}
              </div>

              {/* Starting Balance */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300 shrink-0">Капитал</span>
                <div className="inline-flex items-center gap-1 rounded-xl bg-[#202632] p-0.5 border border-white/[0.06]">
                  {STARTING_BALANCE_OPTIONS.map((amount) => {
                    const active = settings.startingBalance === amount;
                    return (
                      <button
                        key={amount}
                        type="button"
                        data-testid={`setting-balance-${amount}`}
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ startingBalance: amount })}
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono-num font-bold transition-colors ${
                          active
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        ${amount / 1000}K
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Turn Timer */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300 shrink-0">Таймер хода</span>
                <div className="inline-flex items-center gap-1 rounded-xl bg-[#202632] p-0.5 border border-white/[0.06]">
                  {TURN_TIMER_OPTIONS.map((sec) => {
                    const active = settings.turnTimerSec === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        data-testid={`setting-timer-${sec}`}
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ turnTimerSec: sec })}
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono-num font-bold transition-colors ${
                          active
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {sec === 0 ? 'Выкл' : `${sec}с`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Late-Game Crisis Tax */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300 shrink-0">
                  Кризисный налог
                </span>
                <div className="inline-flex items-center gap-1 rounded-xl bg-[#202632] p-0.5 border border-white/[0.06]">
                  {[
                    { value: true, label: 'Вкл' },
                    { value: false, label: 'Выкл' },
                  ].map((opt) => {
                    const active = settings.lateGameEconomy === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        data-testid={`setting-lategame-${opt.value ? 'on' : 'off'}`}
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ lateGameEconomy: opt.value })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          active
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center gap-3 pt-5 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl border border-white/10 bg-white/[0.05] text-xs font-semibold text-slate-200 hover:bg-white/[0.1] hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Выйти</span>
            </button>

            {isHost ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={onStartGame}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-slate-100 text-slate-950 text-sm font-bold hover:bg-white disabled:opacity-40 transition-colors cursor-pointer shadow-[0_8px_20px_rgba(0,0,0,0.3)]"
              >
                <Play className="w-4 h-4" />
                <span>
                  {room.players.length < 2 ? 'От 2 игроков' : 'Начать партию'}
                </span>
              </button>
            ) : (
              <div className="flex-1 text-center text-xs font-medium text-slate-400">
                Ожидание хоста...
              </div>
            )}
          </div>
        </section>

        {/* Right: Live Pre-Game Chat (Matches In-Game Borderless Chat Style) */}
        <section
          className={`${
            mobileTab === 'chat' ? 'flex' : 'hidden lg:flex'
          } flex-1 flex-col bg-[#161B24] min-h-0`}
        >
          <div className="hidden lg:block px-5 py-3.5 border-b border-white/[0.08]">
            <h2 className="text-sm font-bold text-slate-100">Чат</h2>
          </div>

          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto minimal-scroll px-4 lg:px-5 py-3.5 lg:py-4 space-y-2"
          >
            {room.chat.map((msg) => {
              if (msg.kind === 'event') {
                const segments = splitTextWithPlayerMentions(msg.text, chatPlayers);
                return (
                  <div
                    key={msg.id}
                    className="text-[13.5px] leading-relaxed font-normal text-slate-400 break-words"
                  >
                    {segments.map((seg, idx) =>
                      seg.color ? (
                        <strong key={idx} className="font-bold" style={{ color: seg.color }}>
                          {seg.text}
                        </strong>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      )
                    )}
                  </div>
                );
              }

              const senderColor =
                msg.senderColor ??
                (msg.senderId ? playerById.get(msg.senderId)?.color : undefined) ??
                '#E2E8F0';

              return (
                <div
                  key={msg.id}
                  data-testid="lobby-chat-player-message"
                  className="text-[14px] leading-relaxed text-slate-100 break-words"
                >
                  <strong className="font-bold" style={{ color: senderColor }}>
                    {msg.senderName}
                  </strong>
                  <span className="text-slate-500 font-semibold mr-1">:</span>
                  <span className="font-semibold text-slate-100">{msg.text}</span>
                </div>
              );
            })}
          </div>

          <div className="p-3 lg:p-4 border-t border-white/[0.08] bg-[#161B24] flex items-center gap-2">
            <label htmlFor="lobby-chat-input" className="sr-only">
              Сообщение в чат лобби
            </label>
            <textarea
              id="lobby-chat-input"
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/[\r\n]+/g, ' '))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  const trimmed = draft.trim();
                  if (!trimmed) return;
                  onSendChat(trimmed);
                  setDraft('');
                }
              }}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-autocomplete="none"
              data-form-type="other"
              data-lpignore="true"
              data-1p-ignore="true"
              placeholder="Сообщение..."
              maxLength={240}
              className="flex-1 h-9 lg:h-8 resize-none overflow-hidden whitespace-nowrap rounded-xl bg-[#202632] px-3 py-2 lg:py-[6px] text-sm lg:text-[13px] leading-[18px] text-slate-100 placeholder:text-slate-500 border border-white/[0.09] focus:border-white/25 focus:outline-none transition-colors"
            />
            {draft.trim().length > 0 && (
              <button
                type="button"
                data-testid="lobby-chat-send-btn"
                onClick={() => {
                  const trimmed = draft.trim();
                  if (!trimmed) return;
                  onSendChat(trimmed);
                  setDraft('');
                }}
                aria-label="Отправить сообщение"
                className="inline-flex h-9 w-9 lg:h-8 lg:w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-950 hover:bg-white cursor-pointer shrink-0 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>
      </motion.div>
    </main>
  );
}
