import { TokenShape } from '../shared/types';
import { getDarkerTokenBorderColor } from '../utils/playerToken';

interface TokenIconProps {
  name?: string;
  color: string;
  size?: number;
  shape?: TokenShape;
  className?: string;
}

export function TokenIcon({
  color,
  size = 20,
  className = '',
}: TokenIconProps) {
  const borderColor = getDarkerTokenBorderColor(color, 0.38);
  const borderWidth = size >= 26 ? 3 : size >= 20 ? 2.5 : 2;

  return (
    <span
      aria-hidden="true"
      data-testid="player-token-circle"
      data-token-border={borderColor}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full box-border ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        border: `${borderWidth}px solid ${borderColor}`,
        boxShadow: 'inset 0 1px 1.5px rgba(255, 255, 255, 0.25)',
      }}
    />
  );
}
