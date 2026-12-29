import { isValueSupportedByQuote } from '../engine/proofLock';
import type { BriefItem, ItemStatus } from '../types/brief';

/** A manual edit keeps the client's quote only if the quote still supports the new value. */
export function applyOverride(item: BriefItem, status: ItemStatus, value: string): BriefItem {
  const keep =
    status !== 'missing' &&
    item.quote !== null &&
    (value.trim() === item.value.trim() || isValueSupportedByQuote(value, item.quote));
  return {
    ...item,
    status,
    value,
    userEdited: true,
    ...(keep
      ? {}
      : {
          quote: null,
          start: null,
          end: null,
          reason: 'Your edit. Not taken from the client message.',
        }),
  };
}

/** True when an item's quote span matches the original client text verbatim. */
export function hasVerifiedQuote(item: BriefItem, originalText: string): boolean {
  return (
    item.quote !== null &&
    item.start !== null &&
    item.end !== null &&
    Number.isInteger(item.start) &&
    Number.isInteger(item.end) &&
    item.start >= 0 &&
    item.end > item.start &&
    item.end <= originalText.length &&
    originalText.slice(item.start, item.end) === item.quote
  );
}

/** True when a user-edited item has no verbatim client quote backing it. */
export function isUnquotedManualEdit(item: BriefItem, originalText: string): boolean {
  return Boolean(item.userEdited) && !hasVerifiedQuote(item, originalText);
}
