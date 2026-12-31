const AppError = require('../utils/appError');

/**
 * Rejects a write made with a cookie for a different account than the draft owner.
 * The JWT remains authoritative; this header only guards against account changes
 * between a draft being opened and a delayed write being sent.
 * @param {import('express').Request & { user?: { id: string | number } }} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function verifyExpectedOwner(req, res, next) {
  const expectedOwnerId = req.get('x-expected-user-id');
  if (expectedOwnerId === undefined) return next();

  if (String(req.user?.id) !== expectedOwnerId) {
    return next(
      new AppError(
        'The authenticated account changed before this note could be saved.',
        409,
        'ACCOUNT_SESSION_CHANGED'
      )
    );
  }

  return next();
}

module.exports = { verifyExpectedOwner };
