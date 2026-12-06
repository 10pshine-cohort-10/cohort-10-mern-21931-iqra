
const pool = require('../config/database');

/**
 * @typedef {Object} NoteRecord
 * @property {number | string | bigint} id
 * @property {number | string | bigint} user_id
 * @property {string} title
 * @property {string | null} content
 * @property {Date} created_at
 * @property {Date} updated_at
 *
 * @typedef {Object} CreateNoteInput
 * @property {number | string | bigint} userId
 * @property {string} title
 * @property {string | null} [content]
 *
 * @typedef {Object} UpdateNoteInput
 * @property {string} [title]
 * @property {string | null} [content]
 *
 * @typedef {Object} PaginationOptions
 * @property {number} [limit=20]
 * @property {number} [offset=0]
 *
 * @typedef {Object} PaginatedNotesResult
 * @property {NoteRecord[]} notes
 * @property {number} total
 *
 * @typedef {import('mysql2/promise').RowDataPacket & { total: number | string }} CountRow
 */

const NOTE_COLUMNS = 'id, user_id, title, content, created_at, updated_at';

/**
 * @param {CreateNoteInput} noteData
 * @returns {Promise<NoteRecord>}
 */
async function createNote({ userId, title, content = null }) {
  const sql = `
    INSERT INTO notes (user_id, title, content)
    VALUES (?, ?, ?)
  `;

  /** @type {[import('mysql2/promise').ResultSetHeader, unknown]} */
  const [result] = await pool.execute(sql, [
    userId,
    title,
    content,
  ]);

  const createdNote = await findNoteByIdAndUserId(result.insertId, userId);

  if (!createdNote) {
    throw new Error('Failed to retrieve newly created note');
  }

  return createdNote;
}

/**
 * @param {number | string | bigint} userId
 * @param {PaginationOptions} [pagination]
 * @returns {Promise<PaginatedNotesResult>}
 */
async function findNotesByUserId(userId, { limit = 20, offset = 0 } = {}) {
  if (userId === null || userId === undefined) {
    return { notes: [], total: 0 };
  }

  const listSql = `
    SELECT ${NOTE_COLUMNS}
    FROM notes
    WHERE user_id = ?
    ORDER BY updated_at DESC, id DESC
    LIMIT ? OFFSET ?
  `;

  const countSql = `
    SELECT COUNT(*) AS total
    FROM notes
    WHERE user_id = ?
  `;

  /** @type {[[import('mysql2/promise').RowDataPacket[], unknown], [CountRow[], unknown]]} */
  const [[rows], [countRows]] = await Promise.all([
    pool.execute(listSql, [userId, limit, offset]),
    pool.execute(countSql, [userId]),
  ]);

  return {
    notes: /** @type {NoteRecord[]} */ (rows),
    total: Number(countRows[0]?.total ?? 0),
  };
}

/**
 * @param {number | string | bigint} noteId
 * @param {number | string | bigint} userId
 * @returns {Promise<NoteRecord | null>}
 */
async function findNoteByIdAndUserId(noteId, userId) {
  if (
    noteId === null ||
    noteId === undefined ||
    userId === null ||
    userId === undefined
  ) {
    return null;
  }

  const sql = `
    SELECT ${NOTE_COLUMNS}
    FROM notes
    WHERE id = ? AND user_id = ?
    LIMIT 1
  `;

  /** @type {[import('mysql2/promise').RowDataPacket[], unknown]} */
  const [rows] = await pool.execute(sql, [noteId, userId]);

  if (rows.length === 0) {
    return null;
  }

  return /** @type {NoteRecord} */ (rows[0]);
}

/**
 * @param {number | string | bigint} noteId
 * @param {number | string | bigint} userId
 * @param {UpdateNoteInput} updates
 * @returns {Promise<NoteRecord | null>}
 */
async function updateNoteByIdAndUserId(noteId, userId, updates) {
  if (
    noteId === null ||
    noteId === undefined ||
    userId === null ||
    userId === undefined
  ) {
    return null;
  }

  const assignments = [];
  const values = [];

  if (updates.title !== undefined) {
    assignments.push('title = ?');
    values.push(updates.title);
  }

  if (updates.content !== undefined) {
    assignments.push('content = ?');
    values.push(updates.content);
  }

  if (assignments.length === 0) {
    return findNoteByIdAndUserId(noteId, userId);
  }

  const sql = `
    UPDATE notes
    SET ${assignments.join(', ')}
    WHERE id = ? AND user_id = ?
  `;

  await /** @type {Promise<[import('mysql2/promise').ResultSetHeader, unknown]>} */ (
    pool.execute(sql, [...values, noteId, userId])
  );

  return findNoteByIdAndUserId(noteId, userId);
}

/**
 * @param {number | string | bigint} noteId
 * @param {number | string | bigint} userId
 * @returns {Promise<boolean>}
 */
async function deleteNoteByIdAndUserId(noteId, userId) {
  if (
    noteId === null ||
    noteId === undefined ||
    userId === null ||
    userId === undefined
  ) {
    return false;
  }

  const sql = `
    DELETE FROM notes
    WHERE id = ? AND user_id = ?
  `;

  /** @type {[import('mysql2/promise').ResultSetHeader, unknown]} */
  const [result] = await pool.execute(sql, [noteId, userId]);

  return result.affectedRows > 0;
}

module.exports = {
  createNote,
  findNotesByUserId,
  findNoteByIdAndUserId,
  updateNoteByIdAndUserId,
  deleteNoteByIdAndUserId,
};
