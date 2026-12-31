const { expect } = require('chai');
const request = require('supertest');

const app = require('../app');
const pool = require('../config/database');
const userModel = require('../models/user.model');
const noteModel = require('../models/note.model');
const { AUTH_COOKIE_NAME, signAuthToken } = require('../utils/jwt');

describe('Notes CRUD API', function () {
  const testRunId = Date.now();
  const emailPrefix = `note-test-${testRunId}-`;
  /** @type {string | undefined} */
  let originalJwtSecret;
  let userCounter = 0;

  /**
   * Database row shape returned when inspecting stored note records directly.
   * @typedef {Object} NoteDbRow
   * @property {number | string | bigint} id
   * @property {number | string | bigint} user_id
   * @property {string} title
   * @property {string | null} content
   * @property {Date} created_at
   * @property {Date} updated_at
   */

  /**
   * Serialized public note shape returned by the Notes HTTP API.
   * @typedef {Object} NoteApiResponse
   * @property {number | string} id
   * @property {string} title
   * @property {string | null} content
   * @property {string} createdAt
   * @property {string} updatedAt
   */

  /**
   * Creates an isolated test user in MySQL and returns its ID and auth cookie header.
   * Minting the JWT cookie directly avoids exhausting auth rate limits across test suites.
   * @param {string} [label]
   * @returns {Promise<{ userId: number | string | bigint, email: string, cookie: string }>}
   */
  async function createAuthenticatedUser(label = 'user') {
    userCounter += 1;
    const email = `${emailPrefix}${label}-${userCounter}@example.com`;
    const user = await userModel.createUser({
      fullName: `Note Test ${label}`,
      email,
      passwordHash: null,
      googleId: null,
    });

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
    });

    return {
      userId: user.id,
      email: user.email,
      cookie: `${AUTH_COOKIE_NAME}=${token}`,
    };
  }

  before(function () {
    originalJwtSecret = process.env.JWT_SECRET;
    if (!process.env.JWT_SECRET) {
      process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
    }
  });

  afterEach(async function () {
    await pool.execute('DELETE FROM users WHERE email LIKE ?', [
      `${emailPrefix}%`,
    ]);
  });

  after(function () {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  describe('Authentication Enforcement', function () {
    it('rejects unauthenticated requests on all five notes endpoints', async function () {
      const requests = [
        request(app).post('/api/notes').send({ title: 'Unauth Note' }),
        request(app).get('/api/notes'),
        request(app).get('/api/notes/1'),
        request(app).patch('/api/notes/1').send({ title: 'Updated' }),
        request(app).delete('/api/notes/1'),
      ];

      const responses = await Promise.all(requests);
      for (const res of responses) {
        expect(res.status).to.equal(401);
        expect(res.body.status).to.equal('error');
        expect(res.body.code).to.equal('UNAUTHORIZED');
      }
    });

    it('rejects requests with an invalid JWT cookie', async function () {
      const res = await request(app)
        .get('/api/notes')
        .set('Cookie', `${AUTH_COOKIE_NAME}=invalid.jwt.token`);

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.code).to.equal('INVALID_TOKEN');
    });
  });

  describe('POST /api/notes', function () {
    it('rejects a draft owner that does not match the authenticated cookie account', async function () {
      try {
      const draftOwner = await createAuthenticatedUser('draft-owner');
      const activeSessionOwner = await createAuthenticatedUser('active-session');

      const res = await request(app)
        .post('/api/notes')
        .set('Cookie', activeSessionOwner.cookie)
        .set('X-Expected-User-Id', String(draftOwner.userId))
        .send({ title: 'Private draft', content: 'Do not cross accounts' });

      expect(res.status).to.equal(409);
      expect(res.body.code).to.equal('ACCOUNT_SESSION_CHANGED');
      const [rows] = await pool.execute(
        'SELECT id FROM notes WHERE user_id = ? AND title = ?',
        [activeSessionOwner.userId, 'Private draft']
      );
      expect(rows).to.have.length(0);
      } catch (error) {
        throw error;
      }
    });

    it('creates a note, sanitizes content, trims title, and excludes user_id', async function () {
      const owner = await createAuthenticatedUser('create');

      const res = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({
          title: '  Project Kickoff  ',
          content:
            '<p>Agenda <strong>items</strong></p><script>alert(1)</script>',
        });

      expect(res.status).to.equal(201);
      expect(res.body.status).to.equal('success');
      /** @type {NoteApiResponse} */
      const createdNote = res.body.note;
      expect(createdNote).to.be.an('object');
      expect(createdNote.id).to.not.be.undefined;
      expect(createdNote.title).to.equal('Project Kickoff');
      expect(createdNote.content).to.equal(
        '<p>Agenda <strong>items</strong></p>'
      );
      expect(createdNote).to.have.property('createdAt');
      expect(createdNote).to.have.property('updatedAt');
      expect(createdNote).to.not.have.property('user_id');
      expect(createdNote).to.not.have.property('userId');

      /** @type {[NoteDbRow[], unknown]} */
      const [rows] = await pool.execute(
        'SELECT id, user_id, title, content, created_at, updated_at FROM notes WHERE id = ?',
        [createdNote.id]
      );
      expect(rows).to.have.lengthOf(1);
      expect(String(rows[0].user_id)).to.equal(String(owner.userId));
      expect(rows[0].content).to.equal('<p>Agenda <strong>items</strong></p>');
    });

    it('preserves checked and unchecked checklist markers through API sanitization', async function () {
      const owner = await createAuthenticatedUser('checklist-markers');
      const expectedContent =
        `<ul><li>${'\u2610'} Unchecked <strong>task</strong></li><li>${'\u2611'} Checked task</li></ul>`;

      const res = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({
          title: 'Checklist states',
          content:
            `<ul><li>${'\u2610'} Unchecked <strong>task</strong></li><li>${'\u2611'} Checked task</li></ul>`,
        });

      expect(res.status).to.equal(201);
      expect(res.body.note.content).to.equal(expectedContent);
      expect(res.body.note.content).to.include(`${'\u2610'} Unchecked`);
      expect(res.body.note.content).to.include(`${'\u2611'} Checked`);
      expect(res.body.note.content).to.include('<strong>task</strong>');
      expect(res.body.note.content).to.not.equal(
        `<ul><li>${'\u2610'} Unchecked <strong>task</strong></li><li>${'\u2610'} Checked task</li></ul>`
      );

      const [rows] = await pool.execute(
        'SELECT content FROM notes WHERE id = ?',
        [res.body.note.id]
      );
      expect(rows).to.have.lengthOf(1);
      expect(rows[0].content).to.equal(expectedContent);
    });

    it('preserves only allowlisted rich-text font styles', async function () {
      const owner = await createAuthenticatedUser('font-style');
      const fontFamilies = [
        'Arial, sans-serif', 'Arial Black, sans-serif', 'Arial Narrow, sans-serif',
        'Aptos, sans-serif', 'Calibri, sans-serif', 'Cambria, serif',
        'Candara, sans-serif', 'Comic Sans MS, cursive', 'Consolas, monospace',
        'Constantia, serif', 'Corbel, sans-serif', 'Courier New, monospace',
        'Georgia, serif', 'Impact, sans-serif', 'Lucida Console, monospace',
        'Segoe UI, sans-serif', 'Segoe Script, cursive', 'Tahoma, sans-serif',
        'Times New Roman, serif', 'Trebuchet MS, sans-serif', 'Verdana, sans-serif',
      ];
      const fontSizes = [
        '8px', '9px', '10px', '11px', '12px', '14px', '16px', '18px',
        '20px', '22px', '24px', '26px', '28px', '36px', '48px', '72px',
        '13px', '32px',
      ];
      const safeFontMarkup = fontFamilies
        .map((family, index) => `<span style="font-family: ${family}">Family${index}</span>`)
        .join('');
      const safeSizeMarkup = fontSizes
        .map((size, index) => `<span style="font-size: ${size}">Size${index}</span>`)
        .join('');

      const res = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({
          title: 'Font Style Note',
          content:
            `<p>${safeFontMarkup}${safeSizeMarkup}<span style="font-family: Arial, serif; font-size: 15px">Unsupported exact values</span><span style="font-family: system-ui, sans-serif; font-size: 100px; background: url(javascript:alert(1))">Unsafe style</span></p>`,
        });

      expect(res.status).to.equal(201);
      const content = res.body.note.content;
      for (const family of fontFamilies) {
        expect(content).to.include(`font-family:${family}`);
      }
      for (const size of fontSizes) {
        expect(content).to.include(`font-size:${size}`);
      }
      expect(content).to.include('Family20');
      expect(content).to.include('Size17');
      expect(content).to.include('Unsafe style');
      expect(content).to.include('Unsupported exact values');
      expect(content).to.not.include('system-ui');
      expect(content).to.not.include('font-size:15px');
      expect(content).to.not.include('font-size:100px');
      expect(content).to.not.include('background');
    });

    it('preserves null and empty string content', async function () {
      const owner = await createAuthenticatedUser('null-empty');

      const nullRes = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({ title: 'No Content Note' });

      expect(nullRes.status).to.equal(201);
      /** @type {NoteApiResponse} */
      const nullNote = nullRes.body.note;
      expect(nullNote.content).to.equal(null);

      const emptyRes = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({ title: 'Empty Content Note', content: '' });

      expect(emptyRes.status).to.equal(201);
      /** @type {NoteApiResponse} */
      const emptyNote = emptyRes.body.note;
      expect(emptyNote.content).to.equal('');
    });

    it('rejects invalid titles, invalid content types, and unexpected fields like userId', async function () {
      const owner = await createAuthenticatedUser('create-invalid');
      const otherUser = await createAuthenticatedUser('other-target');

      const invalidPayloads = [
        {},
        { title: '' },
        { title: '   ' },
        { title: 123 },
        { title: 'a'.repeat(201) },
        { title: 'Line\nBreak' },
        { title: 'Valid Title', content: 42 },
        { title: 'Valid Title', content: { html: '<p>x</p>' } },
        { title: 'Valid Title', content: 'ok', userId: otherUser.userId },
        { title: 'Valid Title', content: 'ok', user_id: otherUser.userId },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post('/api/notes')
          .set('Cookie', owner.cookie)
          .send(payload);

        expect(res.status).to.equal(400);
        expect(res.body.status).to.equal('error');
        expect(res.body.code).to.equal('VALIDATION_ERROR');
      }
    });
  });

  describe('GET /api/notes and GET /api/notes/:id', function () {
    it('lists only the authenticated user notes with pagination metadata and ordering', async function () {
      const userA = await createAuthenticatedUser('list-a');
      const userB = await createAuthenticatedUser('list-b');

      const note1 = await noteModel.createNote({
        userId: userA.userId,
        title: 'Note One',
        content: '<p>One</p>',
      });
      const note2 = await noteModel.createNote({
        userId: userA.userId,
        title: 'Note Two',
        content: '<p>Two</p>',
      });
      const note3 = await noteModel.createNote({
        userId: userA.userId,
        title: 'Note Three',
        content: '<p>Three</p>',
      });
      await noteModel.createNote({
        userId: userB.userId,
        title: 'User B Private Note',
        content: '<p>Secret</p>',
      });

      const page1 = await request(app)
        .get('/api/notes?limit=2&offset=0')
        .set('Cookie', userA.cookie);

      expect(page1.status).to.equal(200);
      expect(page1.body.status).to.equal('success');
      expect(page1.body.pagination).to.deep.equal({
        total: 3,
        limit: 2,
        offset: 0,
      });
      expect(page1.body.notes).to.have.lengthOf(2);
      /** @type {NoteApiResponse[]} */
      const page1Notes = page1.body.notes;
      expect(
        page1Notes.map((/** @type {NoteApiResponse} */ n) => String(n.id))
      ).to.deep.equal([
        String(note3.id),
        String(note2.id),
      ]);

      const page2 = await request(app)
        .get('/api/notes?limit=2&offset=2')
        .set('Cookie', userA.cookie);

      expect(page2.status).to.equal(200);
      expect(page2.body.pagination).to.deep.equal({
        total: 3,
        limit: 2,
        offset: 2,
      });
      /** @type {NoteApiResponse[]} */
      const page2Notes = page2.body.notes;
      expect(page2Notes).to.have.lengthOf(1);
      expect(String(page2Notes[0].id)).to.equal(String(note1.id));

      const defaultPage = await request(app)
        .get('/api/notes')
        .set('Cookie', userA.cookie);

      expect(defaultPage.status).to.equal(200);
      expect(defaultPage.body.pagination).to.deep.equal({
        total: 3,
        limit: 20,
        offset: 0,
      });
      /** @type {NoteApiResponse[]} */
      const defaultNotes = defaultPage.body.notes;
      expect(defaultNotes).to.have.lengthOf(3);
      for (const note of defaultNotes) {
        expect(note).to.not.have.property('user_id');
        expect(note.title).to.not.equal('User B Private Note');
      }
    });

    it('rejects invalid pagination parameters and limits above 100', async function () {
      const owner = await createAuthenticatedUser('page-invalid');

      const badQueries = [
        'limit=0',
        'limit=-1',
        'limit=101',
        'limit=abc',
        'limit=1.5',
        'offset=-1',
        'offset=xyz',
        'offset=2.5',
      ];

      for (const query of badQueries) {
        const res = await request(app)
          .get(`/api/notes?${query}`)
          .set('Cookie', owner.cookie);

        expect(res.status).to.equal(400);
        expect(res.body.status).to.equal('error');
        expect(res.body.code).to.equal('VALIDATION_ERROR');
      }
    });

    it('retrieves an owned single note and returns 404 for nonexistent notes', async function () {
      const owner = await createAuthenticatedUser('get-one');
      const created = await noteModel.createNote({
        userId: owner.userId,
        title: 'Single Note',
        content: '<p>Body</p>',
      });

      const foundRes = await request(app)
        .get(`/api/notes/${created.id}`)
        .set('Cookie', owner.cookie);

      expect(foundRes.status).to.equal(200);
      expect(foundRes.body.status).to.equal('success');
      /** @type {NoteApiResponse} */
      const foundNote = foundRes.body.note;
      expect(String(foundNote.id)).to.equal(String(created.id));
      expect(foundNote.title).to.equal('Single Note');
      expect(foundNote).to.not.have.property('user_id');

      const missingRes = await request(app)
        .get('/api/notes/999999999')
        .set('Cookie', owner.cookie);

      expect(missingRes.status).to.equal(404);
      expect(missingRes.body.status).to.equal('error');
      expect(missingRes.body.code).to.equal('NOTE_NOT_FOUND');
    });

    it('validates BIGINT UNSIGNED note IDs and rejects invalid IDs', async function () {
      const owner = await createAuthenticatedUser('bigint-id');

      const validBigintRes = await request(app)
        .get('/api/notes/18446744073709551615')
        .set('Cookie', owner.cookie);
      expect(validBigintRes.status).to.equal(404);
      expect(validBigintRes.body.code).to.equal('NOTE_NOT_FOUND');

      const aboveMaxSafeIntRes = await request(app)
        .get('/api/notes/9007199254740993')
        .set('Cookie', owner.cookie);
      expect(aboveMaxSafeIntRes.status).to.equal(404);
      expect(aboveMaxSafeIntRes.body.code).to.equal('NOTE_NOT_FOUND');

      const invalidIds = [
        '0',
        '-5',
        '1abc',
        'abc',
        '18446744073709551616',
      ];
      for (const badId of invalidIds) {
        const res = await request(app)
          .get(`/api/notes/${badId}`)
          .set('Cookie', owner.cookie);

        expect(res.status).to.equal(400);
        expect(res.body.code).to.equal('VALIDATION_ERROR');
      }
    });
  });

  describe('PATCH /api/notes/:id', function () {
    it('updates only supplied fields and preserves omitted fields', async function () {
      const owner = await createAuthenticatedUser('patch-partial');
      const created = await noteModel.createNote({
        userId: owner.userId,
        title: 'Original Title',
        content: '<p>Original Content</p>',
      });

      const titleOnlyRes = await request(app)
        .patch(`/api/notes/${created.id}`)
        .set('Cookie', owner.cookie)
        .send({ title: 'Updated Title' });

      expect(titleOnlyRes.status).to.equal(200);
      /** @type {NoteApiResponse} */
      const titleUpdatedNote = titleOnlyRes.body.note;
      expect(titleUpdatedNote.title).to.equal('Updated Title');
      expect(titleUpdatedNote.content).to.equal('<p>Original Content</p>');

      const contentOnlyRes = await request(app)
        .patch(`/api/notes/${created.id}`)
        .set('Cookie', owner.cookie)
        .send({
          content: '<p>Updated</p><img src=x onerror="alert(1)">',
        });

      expect(contentOnlyRes.status).to.equal(200);
      /** @type {NoteApiResponse} */
      const contentUpdatedNote = contentOnlyRes.body.note;
      expect(contentUpdatedNote.title).to.equal('Updated Title');
      expect(contentUpdatedNote.content).to.equal('<p>Updated</p>');
    });

    it('succeeds when updating a note with identical existing values (does not return 404)', async function () {
      const owner = await createAuthenticatedUser('patch-same');
      const created = await noteModel.createNote({
        userId: owner.userId,
        title: 'Same Title',
        content: '<p>Same Content</p>',
      });

      const res = await request(app)
        .patch(`/api/notes/${created.id}`)
        .set('Cookie', owner.cookie)
        .send({
          title: 'Same Title',
          content: '<p>Same Content</p>',
        });

      expect(res.status).to.equal(200);
      expect(res.body.status).to.equal('success');
      /** @type {NoteApiResponse} */
      const unchangedNote = res.body.note;
      expect(unchangedNote.title).to.equal('Same Title');
      expect(unchangedNote.content).to.equal('<p>Same Content</p>');
    });

    it('rejects empty bodies, invalid values, and unexpected fields on PATCH', async function () {
      const owner = await createAuthenticatedUser('patch-invalid');
      const created = await noteModel.createNote({
        userId: owner.userId,
        title: 'Valid Title',
        content: '<p>Body</p>',
      });

      const badUpdates = [
        {},
        { title: '' },
        { title: '   ' },
        { title: null },
        { title: 'a'.repeat(201) },
        { content: 123 },
        { title: 'New', userId: owner.userId },
      ];

      for (const payload of badUpdates) {
        const res = await request(app)
          .patch(`/api/notes/${created.id}`)
          .set('Cookie', owner.cookie)
          .send(payload);

        expect(res.status).to.equal(400);
        expect(res.body.code).to.equal('VALIDATION_ERROR');
      }
    });

    it('returns 404 when updating a nonexistent note', async function () {
      const owner = await createAuthenticatedUser('patch-missing');

      const res = await request(app)
        .patch('/api/notes/999999999')
        .set('Cookie', owner.cookie)
        .send({ title: 'No Such Note' });

      expect(res.status).to.equal(404);
      expect(res.body.code).to.equal('NOTE_NOT_FOUND');
    });
  });

  describe('DELETE /api/notes/:id', function () {
    it('deletes an owned note and returns 404 on subsequent retrieval or repeat delete', async function () {
      const owner = await createAuthenticatedUser('delete');
      const created = await noteModel.createNote({
        userId: owner.userId,
        title: 'Note To Delete',
        content: '<p>Bye</p>',
      });

      const deleteRes = await request(app)
        .delete(`/api/notes/${created.id}`)
        .set('Cookie', owner.cookie);

      expect(deleteRes.status).to.equal(200);
      expect(deleteRes.body.status).to.equal('success');

      const getAfterDelete = await request(app)
        .get(`/api/notes/${created.id}`)
        .set('Cookie', owner.cookie);
      expect(getAfterDelete.status).to.equal(404);
      expect(getAfterDelete.body.code).to.equal('NOTE_NOT_FOUND');

      const repeatDelete = await request(app)
        .delete(`/api/notes/${created.id}`)
        .set('Cookie', owner.cookie);
      expect(repeatDelete.status).to.equal(404);
      expect(repeatDelete.body.code).to.equal('NOTE_NOT_FOUND');
    });
  });

  describe('Ownership Isolation & Authorization', function () {
    it('prevents user A from reading, updating, or deleting user B notes', async function () {
      const userA = await createAuthenticatedUser('owner-a');
      const userB = await createAuthenticatedUser('owner-b');

      const userBNote = await noteModel.createNote({
        userId: userB.userId,
        title: 'User B Note',
        content: '<p>Private to B</p>',
      });

      const readRes = await request(app)
        .get(`/api/notes/${userBNote.id}`)
        .set('Cookie', userA.cookie);
      expect(readRes.status).to.equal(404);
      expect(readRes.body.code).to.equal('NOTE_NOT_FOUND');

      const updateRes = await request(app)
        .patch(`/api/notes/${userBNote.id}`)
        .set('Cookie', userA.cookie)
        .send({ title: 'Hijacked' });
      expect(updateRes.status).to.equal(404);
      expect(updateRes.body.code).to.equal('NOTE_NOT_FOUND');

      const deleteRes = await request(app)
        .delete(`/api/notes/${userBNote.id}`)
        .set('Cookie', userA.cookie);
      expect(deleteRes.status).to.equal(404);
      expect(deleteRes.body.code).to.equal('NOTE_NOT_FOUND');

      const verifyIntact = await noteModel.findNoteByIdAndUserId(
        userBNote.id,
        userB.userId
      );
      expect(verifyIntact).to.not.equal(null);
      expect(verifyIntact?.title).to.equal('User B Note');
    });
  });

  describe('HTML Sanitization & XSS Prevention', function () {
    it('strips dangerous HTML/scripts/protocols while preserving allowed rich-text formatting', async function () {
      const owner = await createAuthenticatedUser('xss');

      const dirtyHtml = [
        '<p>Hello <strong>bold</strong> <em>italic</em> <u>underline</u></p>',
        '<ul><li>Item 1</li></ul>',
        '<a href="https://example.com/docs" onclick="alert(1)" style="color:red">Docs</a>',
        '<a href="http://example.org">HttpLink</a>',
        '<a href="javascript:alert(1)">BadJS</a>',
        '<a href="//evil.example/phish">ProtoRel</a>',
        '<script>alert("xss")</script>',
        '<img src="x" onerror="alert(1)">',
        '<iframe src="https://evil.example"></iframe>',
      ].join('');

      const expectedCleanHtml = [
        '<p>Hello <strong>bold</strong> <em>italic</em> <u>underline</u></p>',
        '<ul><li>Item 1</li></ul>',
        '<a href="https://example.com/docs">Docs</a>',
        '<a href="http://example.org">HttpLink</a>',
        '<a>BadJS</a>',
        '<a>ProtoRel</a>',
      ].join('');

      const res = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({
          title: 'XSS Test',
          content: dirtyHtml,
        });

      expect(res.status).to.equal(201);
      /** @type {NoteApiResponse} */
      const sanitizedNote = res.body.note;
      expect(sanitizedNote.content).to.equal(expectedCleanHtml);
      expect(sanitizedNote.content).to.not.include('<script');
      expect(sanitizedNote.content).to.not.include('<iframe');
      expect(sanitizedNote.content).to.not.include('<img');
      expect(sanitizedNote.content).to.not.include('onclick');
      expect(sanitizedNote.content).to.not.include('onerror');
      expect(sanitizedNote.content).to.not.include('javascript:');
      expect(sanitizedNote.content).to.not.include('//evil.example');

      /** @type {[NoteDbRow[], unknown]} */
      const [rows] = await pool.execute(
        'SELECT content FROM notes WHERE id = ?',
        [sanitizedNote.id]
      );
      expect(rows[0].content).to.equal(expectedCleanHtml);
    });

    it('preserves allowlisted text colors, highlights, alignments, and ZIP writing fonts while stripping unsafe styles', async function () {
      const owner = await createAuthenticatedUser('rich-styles');
      const richInput = [
        '<h1 style="text-align: center">Journal Entry</h1>',
        '<p style="text-align: right"><span style="font-family: Caveat, Segoe Script, cursive; font-size: 24px; color: #c0507a; background-color: #fde3a7">Morning reflection</span></p>',
        '<p style="text-align: left; position: fixed"><span style="color: red; background-color: url(javascript:alert(1)); font-family: EvilFont, sans-serif">Stripped styles</span></p>',
      ].join('');

      const res = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({ title: 'Rich Styles Test', content: richInput });

      expect(res.status).to.equal(201);
      const savedContent = res.body.note.content;
      expect(savedContent).to.include('text-align:center');
      expect(savedContent).to.include('text-align:right');
      expect(savedContent).to.include('color:#c0507a');
      expect(savedContent).to.include('background-color:#fde3a7');
      expect(savedContent).to.include('Caveat');
      expect(savedContent).to.not.include('position:fixed');
      expect(savedContent).to.not.include('color:red');
      expect(savedContent).to.not.include('javascript:');
      expect(savedContent).to.not.include('EvilFont');
    });
  });

  describe('SQL Injection, Request Size Limits, & Database Error Handling', function () {
    it('treats SQL injection payloads as literal text and rejects injected route IDs', async function () {
      const owner = await createAuthenticatedUser('sqli');
      const sqliString = "'; DROP TABLE notes; --";

      const createRes = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({
          title: sqliString,
          content: `<p>${sqliString}</p>`,
        });

      expect(createRes.status).to.equal(201);
      /** @type {NoteApiResponse} */
      const sqliNote = createRes.body.note;
      expect(sqliNote.title).to.equal(sqliString);

      const injectedIdRes = await request(app)
        .get(`/api/notes/${encodeURIComponent('1 OR 1=1')}`)
        .set('Cookie', owner.cookie);

      expect(injectedIdRes.status).to.equal(400);
      expect(injectedIdRes.body.code).to.equal('VALIDATION_ERROR');

      const listRes = await request(app)
        .get('/api/notes')
        .set('Cookie', owner.cookie);
      expect(listRes.status).to.equal(200);
      /** @type {NoteApiResponse[]} */
      const listedNotes = listRes.body.notes;
      expect(listedNotes).to.have.lengthOf(1);
    });

    it('allows notes payloads above 10 KB up to 128 KB, rejects >128 KB, and preserves auth 10 KB limit', async function () {
      const owner = await createAuthenticatedUser('size-limit');

      const mediumContent = 'a'.repeat(20 * 1024);
      const allowedRes = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({
          title: 'Medium Rich Note',
          content: mediumContent,
        });

      expect(allowedRes.status).to.equal(201);
      /** @type {NoteApiResponse} */
      const mediumNote = allowedRes.body.note;
      expect(mediumNote.content).to.have.lengthOf(20 * 1024);

      const oversizedNoteRes = await request(app)
        .post('/api/notes')
        .set('Cookie', owner.cookie)
        .send({
          title: 'Too Large Note',
          content: 'a'.repeat(130 * 1024),
        });

      expect(oversizedNoteRes.status).to.equal(413);
      expect(oversizedNoteRes.body.code).to.equal('PAYLOAD_TOO_LARGE');

      const oversizedAuthRes = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: 'Oversized Auth',
          email: `${emailPrefix}oversized-auth@example.com`,
          password: 'StrongPassword123!',
          padding: 'x'.repeat(12 * 1024),
        });

      expect(oversizedAuthRes.status).to.equal(413);
      expect(oversizedAuthRes.body.code).to.equal('PAYLOAD_TOO_LARGE');
    });

    it('handles unexpected database errors without leaking SQL or internal details', async function () {
      const owner = await createAuthenticatedUser('db-err');
      const originalFindNotes = noteModel.findNotesByUserId;

      noteModel.findNotesByUserId = async function () {
        const dbError = new Error(
          "ER_ACCESS_DENIED_ERROR: Access denied for user 'root'@'localhost' on SELECT * FROM notes"
        );
        throw dbError;
      };

      try {
        const res = await request(app)
          .get('/api/notes')
          .set('Cookie', owner.cookie);

        expect(res.status).to.equal(500);
        expect(res.body.status).to.equal('error');
        expect(res.body.code).to.equal('INTERNAL_SERVER_ERROR');
        expect(res.body.message).to.equal('An unexpected error occurred');
        expect(JSON.stringify(res.body)).to.not.include('ER_ACCESS_DENIED_ERROR');
        expect(JSON.stringify(res.body)).to.not.include('localhost');
        expect(JSON.stringify(res.body)).to.not.include('SELECT');
        expect(res.body).to.not.have.property('stack');
      } finally {
        noteModel.findNotesByUserId = originalFindNotes;
      }
    });
  });
});
