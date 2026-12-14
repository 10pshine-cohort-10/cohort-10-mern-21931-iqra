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
