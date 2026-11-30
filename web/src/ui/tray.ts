import type { Lens } from "../api/catalog";

// The lens tray after adding a lens: it goes first, and an older entry with the same id is replaced
// (trying the same local pack again must show the new version, not the old one).
export function upsertTray(prev: Lens[], lens: Lens): Lens[] {
  return [lens, ...prev.filter((l) => l.id !== lens.id)];
}
