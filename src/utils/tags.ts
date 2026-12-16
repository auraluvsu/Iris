const MAX_TAG_LENGTH = 24;

/** Lowercases, trims, drops a leading "#", and collapses inner whitespace. Returns '' if nothing is left. */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .slice(0, MAX_TAG_LENGTH)
    .trim();
}

/** Returns `tags` plus the normalized `raw` tag, without duplicates. */
export function addTag(tags: string[], raw: string): string[] {
  const tag = normalizeTag(raw);
  if (!tag || tags.includes(tag)) return tags;
  return [...tags, tag];
}

/** Sorted unique tags across all cards. */
export function collectTags(cards: { tags?: string[] }[]): string[] {
  const set = new Set<string>();
  for (const c of cards) for (const t of c.tags ?? []) set.add(t);
  return [...set].sort();
}

/** Stable color for a tag name, so the same tag always looks the same. */
export function tagColor(tag: string): string {
  let h = 0;
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) >>> 0;
  return `hsl(${h % 360}, 55%, 62%)`;
}
