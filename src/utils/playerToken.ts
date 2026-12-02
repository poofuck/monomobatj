/**
 * Extracts the first 2 lowercase letters/digits from a player's nickname
 * for compact monogram board tokens (e.g. "Игрок" -> "иг", "Арман" -> "ар").
 */
export function getPlayerTokenLetters(name?: string | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return 'иг';

  const chars = Array.from(trimmed);
  const alnum = chars.filter((ch) => /[\p{L}\p{N}]/u.test(ch));
  const source = alnum.length > 0 ? alnum : chars.filter((ch) => !/\s/.test(ch));
  const picked = source.slice(0, 2).join('');

  return (picked || 'иг').toLocaleLowerCase('ru-RU');
}

/**
 * Produces a darker shade of a hex color for player token borders
 * so every pawn has a distinct border tinted in its own color instead of white.
 */
export function getDarkerTokenBorderColor(color: string, darkenRatio = 0.36): string {
  const trimmed = color.trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
  if (!match) {
    return '#1E293B';
  }

  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }

  const clamped = Math.min(0.85, Math.max(0.05, darkenRatio));
  const scale = 1 - clamped;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(0, 2), 16) * scale)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(2, 4), 16) * scale)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(4, 6), 16) * scale)));

  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

