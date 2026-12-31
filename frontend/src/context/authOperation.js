export function createAuthOperationTracker() {
  let currentOperation = 0;

  return {
    begin() {
      currentOperation += 1;
      return currentOperation;
    },
    isCurrent(operation) {
      return operation === currentOperation;
    },
  };
}

export function createSerialOperationQueue() {
  let pending = Promise.resolve();

  return function run(operation) {
    const result = pending.then(operation);
    pending = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  };
}

export async function runLogoutOperation(logoutRequest, isCurrent, clearSession) {
  const result = await logoutRequest();
  if (isCurrent()) clearSession();
  return result;
}

export function clearSessionOnUnauthenticatedError(error, clearSession) {
  if (error?.response?.status === 401) clearSession();
}

export function shouldShowSessionCheckError(error, hasAuthenticatedUser) {
  return error?.response?.status !== 401 && !hasAuthenticatedUser;
}
