import { KeyboardEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, Menu, Send, X } from 'lucide-react';
import { RoomState } from '../shared/types';
import { useDragScroll } from '../hooks/useDragScroll';
import { splitTextWithPlayerMentions } from '../utils/chatFormatting';

interface CenterHubProps {
  room: RoomState;
  playerId: string;
  recipientId: string | null;
  onSelectRecipient: (recipientId: string | null) => void;
  actionSlot: ReactNode;
  actionContext?: ReactNode;
  contextualBanner?: ReactNode;
  overlay?: ReactNode;
  compactMobile?: boolean;
  onSendChat: (text: string, recipientId?: string | null) => void;
  onOpenPause?: () => void;
}

export function CenterHub({
  room,
  playerId,
  recipientId,
  onSelectRecipient,
  actionSlot,
  actionContext,
  contextualBanner,
  overlay,
  compactMobile = false,
  onSendChat,
  onOpenPause,
}: CenterHubProps) {
  const [draft, setDraft] = useState('');
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const pickerDrag = useDragScroll<HTMLDivElement>({ preventMouseDefault: true });

  const otherPlayers = room.players.filter((p) => p.id !== playerId);
  const activeRecipient = recipientId
    ? otherPlayers.find((p) => p.id === recipientId) ?? null
    : null;
  const playerById = useMemo(
    () => new Map(room.players.map((p) => [p.id, p])),
    [room.players]
  );
  const chatPlayers = useMemo(
    () => room.players.map((p) => ({ name: p.name, color: p.color })),
    [room.players]
  );

  // Reset recipient if they left
  useEffect(() => {
    if (recipientId && !activeRecipient) {
      onSelectRecipient(null);
    }
  }, [recipientId, activeRecipient, onSelectRecipient]);

  const visibleMessages = room.chat;
  const lastMessageId =
    visibleMessages.length > 0 ? visibleMessages[visibleMessages.length - 1].id : null;
  const hasTopRegion = Boolean(actionSlot || actionContext || contextualBanner);

  useLayoutEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const scrollToBottom = () => {
      el.scrollTop = el.scrollHeight;
    };
    scrollToBottom();
    const rafId = requestAnimationFrame(scrollToBottom);
    const timerId = window.setTimeout(scrollToBottom, 60);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [lastMessageId, visibleMessages.length]);

  const submitMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendChat(trimmed, activeRecipient?.id ?? null);
    setDraft('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsPickerOpen(false);
      inputRef.current?.blur();
    }
  };

  const handlePickRecipient = (id: string | null) => {
    onSelectRecipient(id);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <section
      aria-label="Чат комнаты"
      className="relative flex h-full w-full flex-col bg-transparent overflow-hidden select-text"
    >
      {/* Floating Top Notification + Action Overlay — NEVER pushes or shifts the chat below */}
      {hasTopRegion && (
        <div
          data-testid="top-action-bar"
          className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col max-h-[calc(100%-46px)] overflow-y-auto minimal-scroll ${
            compactMobile ? 'gap-1 px-1.5 pt-1.5 pb-1 sm:px-2.5' : 'gap-1.5 px-2.5 pt-2.5 pb-1.5'
          }`}
        >
          {contextualBanner}
          {actionContext}
          {actionSlot && (
            <div
              data-testid="action-dock-zone"
              className={`pointer-events-auto flex w-full items-center ${compactMobile ? 'gap-1.5' : 'gap-2'}`}
            >
              {actionSlot}
            </div>
          )}
        </div>
      )}

      {/* Permanent Full-Height Chat Stream + Bottom Composer + Falling 3D Dice Overlay */}
      <div className="relative flex flex-1 flex-col min-h-0 h-full w-full">
        <div
          data-testid="chat-compact-container"
          className="relative flex flex-col min-h-0 h-full w-full"
        >
          <div
            ref={chatScrollRef}
            data-testid="chat-messages"
            className={`flex-1 overflow-y-auto minimal-scroll ${
              compactMobile ? 'px-1.5 pb-0.5 sm:px-2.5' : 'px-2.5 pb-1'
            }`}
          >
            <div
              className={`min-h-full flex flex-col justify-end ${
                compactMobile ? 'pt-14 space-y-1.5' : 'pt-20 space-y-2'
              }`}
            >
            {visibleMessages.length === 0 ? (
              <p
                className={`text-center text-slate-500 ${
                  compactMobile ? 'text-xs py-6' : 'text-sm py-10'
                }`}
              >
                Сообщений пока нет
              </p>
            ) : (
              visibleMessages.map((msg) => {
                if (msg.kind === 'event') {
                  const segments = splitTextWithPlayerMentions(msg.text, chatPlayers);
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.14 }}
                      className={`${
                        compactMobile
                          ? 'text-[12px] sm:text-[13px] leading-snug'
                          : 'text-[14px] leading-relaxed'
                      } font-normal text-slate-300/85 break-words`}
                    >
                      <span>
                        {segments.map((seg, idx) =>
                          seg.color ? (
                            <strong
                              key={idx}
                              className="font-bold"
                              style={{ color: seg.color }}
                            >
                              {seg.text}
                            </strong>
                          ) : (
                            <span key={idx}>{seg.text}</span>
                          )
                        )}
                      </span>
                    </motion.div>
                  );
                }

                const isMine = msg.senderId === playerId;
                const isPrivate = Boolean(msg.recipientId);
                const senderColor =
                  msg.senderColor ??
                  (msg.senderId ? playerById.get(msg.senderId)?.color : undefined) ??
                  '#E2E8F0';
                const recipientColor =
                  (msg.recipientId ? playerById.get(msg.recipientId)?.color : undefined) ??
                  '#A5B4FC';

                return (
                  <motion.div
                    key={msg.id}
                    data-testid="chat-player-message"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14 }}
                    className={`${
                      compactMobile
                        ? 'text-[12.5px] sm:text-[13.5px] leading-snug'
                        : 'text-[14.5px] leading-relaxed'
                    } text-slate-100 break-words`}
                  >
                    {isPrivate ? (
                      <button
                        type="button"
                        onClick={() => {
                          const target = isMine ? msg.recipientId : msg.senderId;
                          if (target) handlePickRecipient(target);
                        }}
                        className="inline font-bold cursor-pointer hover:underline"
                      >
                        <Lock className="inline w-3 h-3 text-indigo-400 mr-1 align-[-1px]" />
                        <span style={{ color: senderColor }}>{msg.senderName}</span>
                        <span className="text-indigo-300/80 font-semibold mx-1">→</span>
                        <span style={{ color: recipientColor }}>
                          {msg.recipientName ?? 'Игроку'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isMine || !msg.senderId}
                        onClick={() => {
                          if (!isMine && msg.senderId) handlePickRecipient(msg.senderId);
                        }}
                        className={`inline font-bold ${
                          !isMine && msg.senderId ? 'cursor-pointer hover:underline' : 'cursor-default'
                        }`}
                        style={{ color: senderColor }}
                      >
                        {msg.senderName}
                      </button>
                    )}

                    <span className="text-slate-500 font-semibold mr-1">:</span>
                    <span className="font-semibold text-slate-100">{msg.text}</span>
                  </motion.div>
                );
              })
            )}
            </div>
          </div>

          {/* Full-Width Bottom Chat Composer */}
          <div
            ref={composerRef}
            onBlur={(e) => {
              if (!composerRef.current?.contains(e.relatedTarget as Node | null)) {
                setIsPickerOpen(false);
              }
            }}
            className={`relative flex items-center shrink-0 transition-colors ${
              compactMobile ? 'px-1.5 py-1.5 gap-1.5 sm:px-2.5 sm:py-2 sm:gap-2' : 'px-2.5 py-2 gap-2'
            } ${activeRecipient ? 'bg-indigo-950/35 rounded-xl' : 'bg-transparent'}`}
          >
            {/* Floating Recipient Picker (Draggable Horizontal Strip) */}
            <AnimatePresence>
              {isPickerOpen && draft.length === 0 && otherPlayers.length > 0 && (
                <motion.div
                  ref={pickerDrag.ref}
                  data-testid="dm-recipient-picker"
                  {...pickerDrag.dragHandlers}
                  initial={{ opacity: 0, y: 6, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.985 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  role="group"
                  aria-label="Кому написать в чате"
                  className={`absolute bottom-full mb-1.5 z-30 flex items-center gap-1.5 rounded-2xl bg-[#212733]/95 backdrop-blur-md border border-white/10 px-2 py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)] overflow-x-auto no-scrollbar lg:minimal-scroll touch-pan-x select-none ${
                    pickerDrag.isDragging ? 'cursor-grabbing' : 'cursor-grab'
                  } left-1.5 right-1.5 sm:left-2.5 sm:right-2.5`}
                >
                  <button
                    type="button"
                    aria-pressed={activeRecipient === null}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handlePickRecipient(null)}
                    className={`py-1 px-2 text-[11px] sm:text-[11.5px] font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      activeRecipient === null
                        ? 'bg-slate-100 text-slate-950'
                        : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
                    }`}
                  >
                    Общий
                  </button>

                  {otherPlayers.map((p) => {
                    const selected = activeRecipient?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={selected}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handlePickRecipient(p.id)}
                        title={`Написать лично: ${p.name}`}
                        className={`inline-flex items-center gap-1.5 py-1 px-2 text-[11px] sm:text-[11.5px] font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          selected
                            ? 'bg-[#3D4682] text-white'
                            : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="max-w-[84px] sm:max-w-[96px] truncate">{p.name}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>

            <div
              data-testid="chat-composer-zone"
              className={`flex flex-1 items-center min-w-0 ${
                compactMobile ? 'gap-1 sm:gap-1.5' : 'gap-2'
              }`}
            >
              {activeRecipient && (
                <button
                  type="button"
                  data-testid="active-dm-chip"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handlePickRecipient(null)}
                  title="Вернуться в общий чат"
                  className={`inline-flex items-center rounded-xl bg-[#363D6E] text-white h-8 font-semibold hover:bg-[#2C325B] transition-colors cursor-pointer shrink-0 ${
                    compactMobile ? 'gap-1 px-2 text-[10.5px]' : 'gap-1.5 px-2.5 text-[11px]'
                  }`}
                >
                  <span
                    className={
                      compactMobile ? 'max-w-[52px] sm:max-w-[74px] truncate' : 'max-w-[84px] truncate'
                    }
                  >
                    {activeRecipient.name}
                  </span>
                  <X className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-200 shrink-0" />
                </button>
              )}

              <label htmlFor="chat-input" className="sr-only">
                {activeRecipient
                  ? `Личное сообщение для ${activeRecipient.name}`
                  : 'Сообщение в общий чат'}
              </label>
              <textarea
                ref={inputRef}
                id="chat-input"
                rows={1}
                value={draft}
                onChange={(e) => {
                  const next = e.target.value.replace(/[\r\n]+/g, ' ');
                  setDraft(next);
                  if (next.length > 0) {
                    setIsPickerOpen(false);
                  }
                }}
                onFocus={() => {
                  if (draft.length === 0) setIsPickerOpen(true);
                }}
                onClick={() => {
                  if (draft.length === 0) setIsPickerOpen(true);
                }}
                onKeyDown={handleKeyDown}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-autocomplete="none"
                data-form-type="other"
                data-lpignore="true"
                data-1p-ignore="true"
                placeholder={
                  activeRecipient
                    ? compactMobile
                      ? `${activeRecipient.name}...`
                      : `Лично: ${activeRecipient.name}...`
                    : compactMobile
                    ? 'Сообщение...'
                    : 'Сообщение в чат...'
                }
                maxLength={240}
                className={`flex-1 h-8 resize-none overflow-hidden whitespace-nowrap rounded-xl bg-[#212733] text-slate-100 placeholder:text-slate-500 border border-white/10 focus:border-white/25 focus:outline-none transition-colors min-w-0 ${
                  compactMobile
                    ? 'px-2.5 py-[6px] text-[12px] leading-[18px]'
                    : 'px-3 py-[6px] text-[13px] leading-[18px]'
                }`}
              />
              {draft.trim().length > 0 && (
                <button
                  type="button"
                  data-testid="chat-send-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={submitMessage}
                  aria-label="Отправить сообщение"
                  className={`inline-flex h-8 shrink-0 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    compactMobile ? 'w-8' : 'w-9'
                  } ${
                    activeRecipient
                      ? 'bg-[#4F5AA6] text-white hover:bg-[#414B8F]'
                      : 'bg-slate-100 text-slate-950 hover:bg-white'
                  }`}
                >
                  <Send className={compactMobile ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5'} />
                </button>
              )}
              {onOpenPause && (
                <button
                  type="button"
                  data-testid="open-pause-menu"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onOpenPause}
                  title="Меню и пауза (Esc)"
                  aria-label="Меню и пауза"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#212733] border border-white/10 text-slate-400 hover:border-white/25 hover:text-white transition-colors cursor-pointer"
                >
                  <Menu className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Falling 3D Dice Overlay over the chat */}
        {overlay}
      </div>
    </section>
  );
}
