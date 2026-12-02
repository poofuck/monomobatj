export interface ChatPlayerRef {
  name: string;
  color: string;
}

export interface ChatTextSegment {
  text: string;
  color?: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Splits a chat/event text string into plain segments and player nickname segments
 * so nicknames can be rendered bold and colored with their exact player color.
 */
export function splitTextWithPlayerMentions(
  text: string,
  players: readonly ChatPlayerRef[]
): ChatTextSegment[] {
  if (!text) return [];

  const uniqueByName = new Map<string, string>();
  for (const player of players) {
    const trimmed = player.name.trim();
    if (!trimmed || uniqueByName.has(trimmed)) continue;
    uniqueByName.set(trimmed, player.color);
  }

  if (uniqueByName.size === 0) {
    return [{ text }];
  }

  // Match longer names first so "Игрок 2" takes precedence over "Игрок".
  const sortedNames = Array.from(uniqueByName.keys()).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])(${sortedNames.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}_])`,
    'gu'
  );

  const segments: ChatTextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const matchIndex = match.index ?? 0;
    const matchedName = match[0];

    if (matchIndex > lastIndex) {
      segments.push({ text: text.slice(lastIndex, matchIndex) });
    }

    segments.push({
      text: matchedName,
      color: uniqueByName.get(matchedName),
    });

    lastIndex = matchIndex + matchedName.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ text }];
}
