export function syncUserScope(userIdRef, nextUserId, resetModal) {
  if (userIdRef.current === nextUserId) return false;

  userIdRef.current = nextUserId;
  resetModal();
  return true;
}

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
