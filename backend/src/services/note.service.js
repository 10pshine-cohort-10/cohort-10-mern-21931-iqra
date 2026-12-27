const sanitizeHtml = require('sanitize-html');
const noteModel = require('../models/note.model');
const {
  validateNoteId,
  validateCreateNoteInput,
  validateUpdateNoteInput,
  validatePaginationQuery,
} = require('../validators/note.validator');
const AppError = require('../utils/appError');

/**
 * @typedef {Object} PublicNote
 * @property {number | string | bigint} id
 * @property {string} title
 * @property {string | null} content
 * @property {Date} createdAt
 * @property {Date} updatedAt
 */

/**
 * @typedef {Object} PaginationMetadata
 * @property {number} total
 * @property {number} limit
 * @property {number} offset
 */

/**
 * @typedef {Object} PaginatedNotesResponse
 * @property {PublicNote[]} notes
 * @property {PaginationMetadata} pagination
 */

const SANITIZE_HTML_OPTIONS = {
  allowedTags: [
    'p',
    'br',
    'h1',
    'h2',
    'h3',
    'b',
    'strong',
    'i',
    'em',
    'u',
    's',
    'del',
    'ol',
    'ul',
    'li',
    'a',
    'blockquote',
    'pre',
    'code',
    'hr',
    'sub',
    'sup',
    'span',
  ],
  allowedAttributes: {
    a: ['href'],
    span: ['style'],
  },
  allowedStyles: {
    span: {
      'font-family': [
        /^(Arial, sans-serif|Arial Black, sans-serif|Arial Narrow, sans-serif|Aptos, sans-serif|Calibri, sans-serif|Cambria, serif|Candara, sans-serif|Comic Sans MS, cursive|Consolas, monospace|Constantia, serif|Corbel, sans-serif|Courier New, monospace|Georgia, serif|Impact, sans-serif|Lucida Console, monospace|Segoe UI, sans-serif|Segoe Script, cursive|Tahoma, sans-serif|Times New Roman, serif|Trebuchet MS, sans-serif|Verdana, sans-serif)$/i,
      ],
      // 13px and 32px remain allowed for older saved notes from the prior editor.
      'font-size': [/^(8|9|10|11|12|13|14|16|18|20|22|24|26|28|32|36|48|72)px$/],
    },
  },
  allowedSchemes: ['http', 'https'],
  allowedSchemesByTag: {
    a: ['http', 'https'],
  },
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
};

/**
 * Sanitizes rich-text HTML content against XSS while preserving null and empty strings.
 * @param {string | null} content
 * @returns {string | null}
 */
function sanitizeNoteContent(content) {
  if (content === null || content === '') {
    return content;
  }

  return sanitizeHtml(content, SANITIZE_HTML_OPTIONS);
}

/**
 * Maps a persisted note row to a public response object without exposing user_id.
 * @param {import('../models/note.model').NoteRecord} note
 * @returns {PublicNote}
 */
function toPublicNote(note) {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    createdAt: note.created_at,
    updatedAt: note.updated_at,
  };
}

/**
 * Creates a new note owned by the authenticated user.
 * @param {number | string | bigint} userId
 * @param {unknown} input
 * @returns {Promise<PublicNote>}
 */
async function createNote(userId, input) {
  const { title, content } = validateCreateNoteInput(input);
  const sanitizedContent = sanitizeNoteContent(content);

  const createdNote = await noteModel.createNote({
    userId,
    title,
    content: sanitizedContent,
  });

  return toPublicNote(createdNote);
}

/**
 * Retrieves a paginated list of notes owned by the authenticated user.
 * @param {number | string | bigint} userId
 * @param {unknown} query
 * @returns {Promise<PaginatedNotesResponse>}
 */
async function getNotes(userId, query) {
  const { limit, offset } = validatePaginationQuery(query);
  const { notes, total } = await noteModel.findNotesByUserId(userId, {
    limit,
    offset,
  });

  return {
    notes: notes.map(toPublicNote),
    pagination: {
      total,
      limit,
      offset,
    },
  };
}

/**
 * Retrieves a single note owned by the authenticated user.
 * @param {number | string | bigint} userId
 * @param {unknown} rawNoteId
 * @returns {Promise<PublicNote>}
 */
async function getNoteById(userId, rawNoteId) {
  const noteId = validateNoteId(rawNoteId);
  const note = await noteModel.findNoteByIdAndUserId(noteId, userId);

  if (!note) {
    throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
  }

  return toPublicNote(note);
}

/**
 * Partially updates a note owned by the authenticated user.
 * @param {number | string | bigint} userId
 * @param {unknown} rawNoteId
 * @param {unknown} input
 * @returns {Promise<PublicNote>}
 */
async function updateNote(userId, rawNoteId, input) {
  const noteId = validateNoteId(rawNoteId);
  const validatedUpdates = validateUpdateNoteInput(input);

  /** @type {import('../models/note.model').UpdateNoteInput} */
  const updates = {};

  if (validatedUpdates.title !== undefined) {
    updates.title = validatedUpdates.title;
  }

  if (validatedUpdates.content !== undefined) {
    updates.content = sanitizeNoteContent(validatedUpdates.content);
  }

  const updatedNote = await noteModel.updateNoteByIdAndUserId(
    noteId,
    userId,
    updates
  );

  if (!updatedNote) {
    throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
  }

  return toPublicNote(updatedNote);
}

/**
 * Deletes a note owned by the authenticated user.
 * @param {number | string | bigint} userId
 * @param {unknown} rawNoteId
 * @returns {Promise<{ deleted: boolean }>}
 */
async function deleteNote(userId, rawNoteId) {
  const noteId = validateNoteId(rawNoteId);
  const deleted = await noteModel.deleteNoteByIdAndUserId(noteId, userId);

  if (!deleted) {
    throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
  }

  return { deleted: true };
}

module.exports = {
  createNote,
  getNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
