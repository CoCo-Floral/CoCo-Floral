// ================== Листівка до букета ==================
// Сайт надсилає "Card-text" лише тоді, коли покупець увімкнув «Додати листівку».
// Текст зберігаємо в order_data.card_text — схема таблиці не змінюється.

export const CARD_MAX = 300;

export function resolveCardText(data = {}) {
  const raw = data["Card-text"] ?? data.CardText ?? data.card_text;
  if (raw == null) return null;
  const text = String(raw)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, CARD_MAX);
  return text || null;
}
