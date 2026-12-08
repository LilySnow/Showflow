// Which modules exist, and safe ways to call them: a module that throws must
// never take the screen down with it.
import type { PlaylistItem } from '../../shared/types';
import type { ContentType, ItemContent, ItemDraft, ModuleContext } from './module';
import { MODULES } from '../modules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyType = ContentType<any>;

const byId = new Map<string, AnyType>();
for (const m of MODULES as AnyType[]) {
  if (byId.has(m.id)) console.error(`Two modules use the id "${m.id}"; only the first is used.`);
  else byId.set(m.id, m);
}

export const contentTypes = (): AnyType[] => [...byId.values()];
export const getType = (id: string): AnyType | undefined => byId.get(id);

export type ContentResult =
  | { ok: true; content: ItemContent }
  | { ok: false; missing: true }
  | { ok: false; missing: false; error: string };

/** An item's content, with any failure turned into a result instead of an exception. */
export function itemContent(item: ItemDraft, ctx: ModuleContext): ContentResult {
  const type = getType(item.type);
  if (!type) return { ok: false, missing: false, error: `No module for "${item.type}" items in this version of Showflow.` };
  try {
    const content = type.content(item, ctx);
    return content ? { ok: true, content } : { ok: false, missing: true };
  } catch (e) {
    console.error(`[${type.id}] content() failed`, e);
    return { ok: false, missing: false, error: `The ${type.label.toLowerCase()} module had a problem: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export function itemTitle(item: ItemDraft, ctx: ModuleContext): string {
  const type = getType(item.type);
  if (!type) return `Unknown item (${item.type})`;
  try {
    return type.title(item, ctx);
  } catch {
    return `${type.label} (problem)`;
  }
}

export function itemIcon(item: ItemDraft): string {
  return getType(item.type)?.icon ?? '?';
}

/** Two items show the same thing (ignoring their playlist ids). */
export function sameItem(a: ItemDraft | null | undefined, b: ItemDraft | null | undefined): boolean {
  if (!a || !b || a.type !== b.type) return false;
  const strip = ({ id: _id, ...rest }: ItemDraft) => rest;
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

export const withoutId = <T extends PlaylistItem>(item: ItemDraft<T>): ItemDraft<T> => {
  const { id: _id, ...rest } = item;
  return rest as ItemDraft<T>;
};
