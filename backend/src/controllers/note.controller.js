const noteService = require('../services/note.service');

/**
 * Creates a new note for the authenticated user (POST /api/notes).
 * @param {import('../middleware/auth.middleware').AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function createNote(req, res, next) {
  try {
    const note = await noteService.createNote(req.user.id, req.body);

    if (req.log && typeof req.log.info === 'function') {
      req.log.info(
        { userId: req.user.id, noteId: note.id },
        'Note created'
      );
    }

    res.status(201).json({
      status: 'success',
      message: 'Note created successfully',
      note,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lists paginated notes belonging to the authenticated user (GET /api/notes).
 * @param {import('../middleware/auth.middleware').AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function getNotes(req, res, next) {
  try {
    const { notes, pagination } = await noteService.getNotes(
      req.user.id,
      req.query
    );

    res.status(200).json({
      status: 'success',
      notes,
      pagination,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Retrieves a single note owned by the authenticated user (GET /api/notes/:id).
 * @param {import('../middleware/auth.middleware').AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function getNoteById(req, res, next) {
  try {
    const note = await noteService.getNoteById(req.user.id, req.params.id);

    res.status(200).json({
      status: 'success',
      note,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Partially updates a note owned by the authenticated user (PATCH /api/notes/:id).
 * @param {import('../middleware/auth.middleware').AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function updateNote(req, res, next) {
  try {
    const note = await noteService.updateNote(
      req.user.id,
      req.params.id,
      req.body
    );

    if (req.log && typeof req.log.info === 'function') {
      req.log.info(
        { userId: req.user.id, noteId: note.id },
        'Note updated'
      );
    }

    res.status(200).json({
      status: 'success',
      message: 'Note updated successfully',
      note,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Deletes a note owned by the authenticated user (DELETE /api/notes/:id).
 * @param {import('../middleware/auth.middleware').AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function deleteNote(req, res, next) {
  try {
    await noteService.deleteNote(req.user.id, req.params.id);

    if (req.log && typeof req.log.info === 'function') {
      req.log.info(
        { userId: req.user.id, noteId: req.params.id },
        'Note deleted'
      );
    }

    res.status(200).json({
      status: 'success',
      message: 'Note deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createNote,
  getNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
