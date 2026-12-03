const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;

/**
 * Extracts and sanitizes a room invite code from a URL search string (e.g. "?room=ABCD").
 */
export function parseInviteRoomCode(search: string): string | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = params.get('room');
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return ROOM_CODE_RE.test(cleaned) ? cleaned : null;
}

/**
 * Builds a shareable invite link pointing directly to a room code.
 */
export function buildInviteLink(origin: string, roomCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return `${cleanOrigin}/?room=${encodeURIComponent(cleanCode)}`;
}

/**
 * Returns a pathname + search string with the `?room=` query parameter removed.
 */
export function stripInviteRoomParam(pathname: string, search: string, hash = ''): string {
  if (!search) return `${pathname}${hash}`;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  if (!params.has('room')) return `${pathname}${search}${hash}`;
  params.delete('room');
  const nextSearch = params.toString();
  return `${pathname}${nextSearch ? `?${nextSearch}` : ''}${hash}`;
}
