import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, Trophy } from 'lucide-react';
import {
  DICE_BET_REWARDS,
  DICE_BET_STAKE,
  GO_EXACT_BONUS,
  GO_SALARY,
  LATE_GAME_TAX_BASE,
  LATE_GAME_TAX_INCREMENT,
  formatMoney,
} from '../shared/boardData';
import { GameSnapshot } from '../shared/types';
import { PWAInstallButton } from './PWAInstallButton';
import { TokenIcon } from './TokenIcon';

interface PauseModalProps {
  open: boolean;
  isHost: boolean;
  pausedByName?: string | null;
  onResume: () => void;
  onRestart: () => void;
  onLeave: () => void;
}

export function PauseModal({
  open,
  isHost,
  pausedByName,
  onResume,
  onRestart,
  onLeave,
}: PauseModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onResume}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-3 sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Пауза и правила игры"
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[292px] sm:max-w-[356px] max-h-[84dvh] overflow-y-auto minimal-scroll rounded-[16px] sm:rounded-[20px] bg-[#212733] border border-white/12 p-3.5 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.55)] space-y-3 sm:space-y-4"
          >
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-100">
                Пауза
              </h2>
              <p
                data-testid="pause-status-text"
                className="mt-0.5 text-[11.5px] sm:text-xs font-medium text-amber-200/90"
              >
                {pausedByName
                  ? `${pausedByName} поставил игру на паузу · таймеры остановлены для всех`
                  : 'Таймеры и ходы остановлены для всех игроков'}
              </p>
              <p className="hidden sm:block mt-1 text-[11px] text-slate-400">
                Пробел — ход · M — звук · Esc — пауза
              </p>
            </div>

            <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] text-[11.5px] sm:text-xs">
              {[
                {
                  term: 'Старт и ход',
                  desc: `Круг +${formatMoney(GO_SALARY)}, на старте +${formatMoney(GO_EXACT_BONUS)}. Дубль — ещё ход, 3 дубля — тюрьма.`,
                },
                {
                  term: 'Поздняя игра',
                  desc: `С 50 мин Старт $0. С 90 мин налог от ${formatMoney(LATE_GAME_TAX_BASE)}/ход (+${formatMoney(LATE_GAME_TAX_INCREMENT)} каждые 10 мин).`,
                },
                {
                  term: 'Филиалы',
                  desc: 'Собранная отрасль открывает постройку. До 1 филиала в отрасли за ход.',
                },
                {
                  term: 'Джекпот',
                  desc: `1–3 числа на кубике: +${formatMoney(DICE_BET_REWARDS[1])} / +${formatMoney(DICE_BET_REWARDS[2])} / +${formatMoney(DICE_BET_REWARDS[3])}, промах −${formatMoney(DICE_BET_STAKE)}.`,
                },
              ].map((row) => (
                <div key={row.term} className="grid grid-cols-[84px_1fr] sm:grid-cols-[96px_1fr] gap-2.5 sm:gap-3 py-2">
                  <span className="font-bold text-slate-200 leading-snug">{row.term}</span>
                  <span className="text-slate-400 leading-snug">{row.desc}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-950 text-sm font-bold hover:bg-white transition-colors cursor-pointer"
              >
                Продолжить
              </button>

              {isHost && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Начать заново</span>
                </button>
              )}

              <PWAInstallButton compact />

              <button
                type="button"
                onClick={onLeave}
                className="w-full py-1.5 px-4 rounded-xl text-xs font-medium text-slate-400 hover:text-[#FCA5A5] transition-colors cursor-pointer"
              >
                Выйти в главное меню
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface VictoryModalProps {
  snapshot: GameSnapshot | null;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeave: () => void;
}

export function VictoryModal({
  snapshot,
  isHost,
  onPlayAgain,
  onLeave,
}: VictoryModalProps) {
  return (
    <AnimatePresence>
      {snapshot && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-3 sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Итоги партии"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[308px] sm:max-w-[388px] max-h-[84dvh] overflow-y-auto minimal-scroll rounded-[16px] sm:rounded-[20px] bg-[#212733] border border-white/12 p-3.5 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.55)] space-y-3.5 sm:space-y-4"
          >
            {/* TIER 1: Winner Hero */}
            <div className="text-center">
              <div
                className="mx-auto mb-2.5 sm:mb-3 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl text-white"
                style={{ backgroundColor: snapshot.winnerColor }}
              >
                <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                Победил {snapshot.winnerName}
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-mono-num">
                Раундов: {snapshot.rounds} · {Math.floor(snapshot.durationSec / 60)}м{' '}
                {snapshot.durationSec % 60}с
              </p>
            </div>

            {/* TIER 2: Tabular Standings */}
            <div className="rounded-xl border border-white/[0.08] overflow-hidden">
              <div className="grid grid-cols-[18px_minmax(64px,1fr)_34px_28px_52px_62px] sm:grid-cols-[22px_1fr_44px_38px_64px_76px] gap-1 bg-white/[0.04] px-2.5 sm:px-3.5 py-1.5 text-[10px] font-semibold text-slate-400 border-b border-white/[0.08]">
                <span>#</span>
                <span>Игрок</span>
                <span className="text-right">Круги</span>
                <span className="text-right">Акт.</span>
                <span className="text-right">Аренда</span>
                <span className="text-right">Капитал</span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {snapshot.standings.map((row, idx) => (
                  <div
                    key={row.id}
                    className={`grid grid-cols-[18px_minmax(64px,1fr)_34px_28px_52px_62px] sm:grid-cols-[22px_1fr_44px_38px_64px_76px] gap-1 items-center px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-[10.5px] sm:text-xs ${
                      row.bankrupt ? 'opacity-45' : ''
                    }`}
                  >
                    <span className="font-mono-num text-slate-500 font-semibold">{idx + 1}</span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <TokenIcon name={row.name} color={row.color} size={16} />
                      <span
                        className={`truncate ${
                          idx === 0 ? 'font-extrabold text-white' : 'font-semibold text-slate-200'
                        }`}
                      >
                        {row.name}
                      </span>
                    </div>
                    <span className="text-right font-mono-num font-semibold text-slate-200">
                      {row.lapsPassed ?? 0}
                    </span>
                    <span className="text-right font-mono-num text-slate-400">
                      {row.propertiesCount}
                    </span>
                    <span className="text-right font-mono-num text-[#6EE7B7] font-medium">
                      +{formatMoney(row.rentCollected ?? 0)}
                    </span>
                    <span
                      className={`text-right font-mono-num ${
                        row.bankrupt
                          ? 'text-slate-500 font-medium'
                          : idx === 0
                          ? 'font-extrabold text-[#6EE7B7]'
                          : 'font-bold text-slate-100'
                      }`}
                    >
                      {row.bankrupt ? 'Банкрот' : formatMoney(row.netWorth)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Clear Primary + Secondary CTA */}
            <div className="flex items-center gap-2.5">
              {isHost && (
                <button
                  type="button"
                  data-start="true"
                  onClick={onPlayAgain}
                  className="flex-1 py-2.5 px-5 rounded-xl bg-slate-100 text-slate-950 text-sm font-bold hover:bg-white transition-colors cursor-pointer"
                >
                  Сыграть снова
                </button>
              )}
              <button
                type="button"
                onClick={onLeave}
                className={`${
                  isHost ? 'px-5' : 'flex-1 px-5'
                } py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer`}
              >
                В меню
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
