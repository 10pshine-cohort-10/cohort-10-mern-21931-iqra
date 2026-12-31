import { serializeTipTapHtml } from './noteRichText.js';

/** @param {Map<string, { payloadKey: string, promise: Promise<unknown> }>} registry @param {string} key @param {string} payloadKey @param {(previousResult?: unknown) => Promise<unknown> | unknown} operation */
export function shareSavePromise(registry, key, payloadKey, operation) {
  const existing = registry.get(key);
  if (existing?.payloadKey === payloadKey) return existing.promise;

  let sharedPromise;
  const operationPromise = existing
    ? existing.promise.then((result) => operation(result))
    : Promise.resolve().then(() => operation());
  sharedPromise = operationPromise.finally(() => {
    if (registry.get(key)?.promise === sharedPromise) registry.delete(key);
  });
  registry.set(key, { payloadKey, promise: sharedPromise });
  return sharedPromise;
}

/** @param {Map<string, string>} logicalKeys @param {string | number} noteId */
export function getLogicalSaveKey(logicalKeys, noteId) {
  const id = String(noteId);
  return logicalKeys.get(id) || id;
}

/** @param {{ title: string, html: string } | undefined} draft @param {{ title: string, content: string }} payload */
export function draftMatchesPayload(draft, payload) {
  return Boolean(draft) &&
    draft.title.trim() === payload.title.trim() &&
    serializeTipTapHtml(draft.html) === payload.content;
}

/** @param {boolean} isMounted @param {number} expectedVersion @param {number} currentVersion */
export function isSaveSessionCurrent(isMounted, expectedVersion, currentVersion) {
  return isMounted && expectedVersion === currentVersion;
}

/** @param {boolean} isResolvingClose */
export function shouldIgnoreCloseEscape(isResolvingClose) {
  return isResolvingClose;
}

/** @param {Map<string, unknown>} current @param {string} draftId @returns {Map<string, unknown>} */
export function removeCreatedDraftMapping(current, draftId) {
  const next = new Map(current);
  next.delete(String(draftId));
  return next;
}
