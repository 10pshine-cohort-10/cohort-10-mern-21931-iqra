/**
 * @template TUserId
 * @param {{ current: TUserId }} userIdRef
 * @param {TUserId} nextUserId
 * @param {() => void} resetModal
 * @returns {boolean} Whether the user ID changed.
 */
export function syncUserScope(userIdRef, nextUserId, resetModal) {
  if (userIdRef.current === nextUserId) return false;

  userIdRef.current = nextUserId;
  resetModal();
  return true;
}

/**
 * Runs modal completion callbacks only while the submitting account is current.
 * @template TUserId
 * @template TResult
 * @param {Object} options
 * @param {{ current: TUserId }} options.userIdRef
 * @param {TUserId} options.requestUserId
 * @param {() => Promise<TResult>} options.submit
 * @param {(result: TResult) => void} options.onSuccess
 * @param {(error: unknown) => void} options.onFailure
 * @param {() => void} options.onSettled
 * @returns {Promise<void>}
 */
export async function runUserScopedModalSubmission({
  userIdRef,
  requestUserId,
  submit,
  onSuccess,
  onFailure,
  onSettled,
}) {
  let result;
  let failure;
  let failed = false;

  try {
    result = await submit();
  } catch (error) {
    failed = true;
    failure = error;
  }

  if (userIdRef.current !== requestUserId) return;

  try {
    if (failed) {
      onFailure(failure);
    } else {
      onSuccess(result);
    }
  } finally {
    if (userIdRef.current === requestUserId) onSettled();
  }
}
