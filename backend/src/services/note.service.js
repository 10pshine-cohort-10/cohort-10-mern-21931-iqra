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

const ALLOWED_FONT_FAMILY_REGEX =
  /^(?:'?(?:Arial|Arial Black|Arial Narrow|Aptos|Calibri|Candara|Corbel|Impact|Segoe UI|Tahoma|Trebuchet MS|Verdana)'?,\s*sans-serif|'?Inter(?: Variable)?'?,\s*(?:system-ui,\s*)?sans-serif|'?(?:Cambria|Constantia|Georgia|Times New Roman|Lora|Cormorant Garamond|Playfair Display|EB Garamond|Crimson Pro|Alegreya)'?,\s*(?:Georgia,\s*)?serif|'?(?:Comic Sans MS|Segoe Script|Dancing Script|Patrick Hand)'?,\s*cursive|'?Caveat'?,\s*'?Segoe Script'?,\s*cursive|'?(?:Consolas|Lucida Console|Courier New)'?,\s*monospace|'?Courier Prime'?,\s*'?Courier New'?,\s*monospace)$/i;

const ALLOWED_TEXT_COLOR_REGEX =
  /^(?:#(?:3a2a27|3b2a27|624d47|6d5953|c0507a|d9776a|b88424|d6a22f|5e8750|6f9a58|4f9a9a|6d5bb5|8a8a8a)|rgb\(\s*(?:58,\s*42,\s*39|59,\s*42,\s*39|98,\s*77,\s*71|109,\s*89,\s*83|192,\s*80,\s*122|217,\s*119,\s*106|184,\s*132,\s*36|214,\s*162,\s*47|94,\s*135,\s*80|111,\s*154,\s*88|79,\s*154,\s*154|109,\s*91,\s*181|138,\s*138,\s*138)\s*\))$/i;

const ALLOWED_HIGHLIGHT_COLOR_REGEX =
  /^(?:#(?:fde3a7|fbc4cf|fde1d2|cfe8b8|c4e4ea|dccdf3)|rgb\(\s*(?:253,\s*227,\s*167|251,\s*196,\s*207|253,\s*225,\s*210|207,\s*232,\s*184|196,\s*228,\s*234|220,\s*205,\s*243)\s*\))$/i;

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
    p: ['style'],
    h1: ['style'],
    h2: ['style'],
    h3: ['style'],
  },
  allowedStyles: {
    span: {
      'font-family': [ALLOWED_FONT_FAMILY_REGEX],
      // 13px and 32px remain allowed for older saved notes from the prior editor.
      'font-size': [/^(8|9|10|11|12|13|14|16|18|20|22|24|26|28|32|36|48|72)px$/],
      color: [ALLOWED_TEXT_COLOR_REGEX],
      'background-color': [ALLOWED_HIGHLIGHT_COLOR_REGEX],
    },
    p: {
      'text-align': [/^(left|center|right)$/i],
    },
    h1: {
      'text-align': [/^(left|center|right)$/i],
    },
    h2: {
      'text-align': [/^(left|center|right)$/i],
    },
    h3: {
      'text-align': [/^(left|center|right)$/i],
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
