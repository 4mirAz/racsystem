import type { MessageKeys, Messages, NestedKeyOf } from "next-intl";

// Mana-mana kunci penuh dalam messages/ms.json, contoh "booking.errors.titleRequired".
export type MessageKey = MessageKeys<Messages, NestedKeyOf<Messages>>;

// Bentuk pulangan standard untuk semua Server Action (ARCHITECTURE Section 7.4).
// errorKey ialah kunci terjemahan supaya ralat dipapar ikut bahasa pengguna.
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; errorKey: MessageKey; errorValues?: Record<string, string | number> };
