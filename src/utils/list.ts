/** Returns a copy of `list` with `item` inserted at `index` (clamped to the list bounds). */
export function insertAt<T>(list: T[], item: T, index: number): T[] {
  const i = Math.min(Math.max(index, 0), list.length);
  return [...list.slice(0, i), item, ...list.slice(i)];
}
