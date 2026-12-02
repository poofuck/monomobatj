export const PLAYER_NAME_STORAGE_KEY = 'monopoly_player_name_v1';
export const DEFAULT_PLAYER_NAME = 'Игрок';
export const MAX_PLAYER_NAME_LENGTH = 18;

export function sanitizePlayerName(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_PLAYER_NAME_LENGTH);
}

export function loadSavedPlayerName(
  storage?: Pick<Storage, 'getItem'> | null
): string {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
      ? window.localStorage
      : null;
  if (!target) return DEFAULT_PLAYER_NAME;
  try {
    const clean = sanitizePlayerName(target.getItem(PLAYER_NAME_STORAGE_KEY));
    return clean || DEFAULT_PLAYER_NAME;
  } catch {
    return DEFAULT_PLAYER_NAME;
  }
}

export function savePlayerName(
  raw: string,
  storage?: Pick<Storage, 'setItem'> | null
): string {
  const clean = sanitizePlayerName(raw);
  if (!clean) return '';
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
      ? window.localStorage
      : null;
  if (target) {
    try {
      target.setItem(PLAYER_NAME_STORAGE_KEY, clean);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return clean;
}
