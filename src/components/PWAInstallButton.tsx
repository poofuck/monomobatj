import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstalled, canPrompt, showIOSGuide, promptInstall } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (isInstalled || (!canPrompt && !showIOSGuide)) {
    return null;
  }

  return (
    <div className="w-full space-y-2">
      <button
        type="button"
        data-testid="pwa-install-button"
        onClick={() => {
          if (canPrompt) {
            void promptInstall();
          } else {
            setIosGuideOpen((prev) => !prev);
          }
        }}
        className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] font-semibold text-slate-300 hover:bg-white/[0.09] hover:text-white transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'py-2 px-3 text-xs' : 'min-h-[40px] py-2 px-4 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Установить приложение</span>
      </button>

      {showIOSGuide && iosGuideOpen && (
        <div
          role="note"
          className="relative rounded-xl border border-white/10 bg-[#161B24] px-3 py-2.5 pr-7 text-[11.5px] leading-relaxed text-slate-300"
        >
          <button
            type="button"
            onClick={() => setIosGuideOpen(false)}
            aria-label="Скрыть подсказку"
            className="absolute right-2 top-2 p-0.5 text-slate-500 hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          Нажмите{' '}
          <span className="inline-flex items-center gap-0.5 font-semibold text-slate-100">
            <Share className="w-3 h-3 inline" /> Поделиться
          </span>{' '}
          в Safari, затем выберите <strong className="text-slate-100">«На экран Домой»</strong>.
        </div>
      )}
    </div>
  );
}
