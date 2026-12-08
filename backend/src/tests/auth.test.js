const { expect } = require('chai');
const { spawnSync } = require('child_process');
const path = require('path');
const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = require('../app');
const pool = require('../config/database');
const userModel = require('../models/user.model');
const {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  validateAuthConfig,
} = require('../utils/jwt');

describe('Local User Authentication', function () {
  const testRunId = Date.now();
  const emailPrefix = `auth-test-${testRunId}-`;
  /** @type {string | undefined} */
  let originalJwtSecret;
  /** @type {string | undefined} */
  let originalJwtExpiresIn;
  /** @type {string | undefined} */
  let originalCookieDomain;
  /** @type {string | undefined} */
  let originalNodeEnv;
  let userCounter = 0;

  /**
   * Database row returned when inspecting stored password hashes in tests.
   * @typedef {Object} UserAuthCheckRow
   * @property {string} email
   * @property {string | null} password_hash
   */

  /**
   * Generates a unique email for isolated test cases.
   * @param {string} [label]
   * @returns {string}
   */
  function makeTestEmail(label = 'user') {
    userCounter += 1;
    return `${emailPrefix}${label}-${userCounter}@example.com`;
  }

  /**
   * Extracts a named Set-Cookie header string from a Supertest response.
   * @param {import('supertest').Response} res
   * @param {string} cookieName
   * @returns {string | undefined}
   */
  function findSetCookieHeader(res, cookieName) {
    const cookies = res.headers['set-cookie'];
    if (!Array.isArray(cookies)) {
      return undefined;
    }
    return cookies.find((cookie) => cookie.startsWith(`${cookieName}=`));
  }

  before(function () {
    originalJwtSecret = process.env.JWT_SECRET;
    originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
    originalCookieDomain = process.env.COOKIE_DOMAIN;
    originalNodeEnv = process.env.NODE_ENV;

    if (!process.env.JWT_SECRET) {
      process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
    }
  });

  afterEach(async function () {
    if (originalJwtSecret === undefined) {
      process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }

    if (originalJwtExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
    }

    if (originalCookieDomain === undefined) {
      delete process.env.COOKIE_DOMAIN;
    } else {
      process.env.COOKIE_DOMAIN = originalCookieDomain;
    }

    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }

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

    if (originalJwtExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
    }

    if (originalCookieDomain === undefined) {
      delete process.env.COOKIE_DOMAIN;
    } else {
      process.env.COOKIE_DOMAIN = originalCookieDomain;
    }

    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  describe('POST /api/auth/register', function () {
    it('registers a user, normalizes email, hashes password, and excludes password_hash', async function () {
      const rawEmail = `  ${emailPrefix.toUpperCase()}Alice@Example.COM  `;
      const expectedEmail = rawEmail.trim().toLowerCase();
      const plainPassword = 'StrongPassword123!';

      const res = await request(app).post('/api/auth/register').send({
        fullName: '  Alice   Example  ',
        email: rawEmail,
        password: plainPassword,
      });

      expect(res.status).to.equal(201);
      expect(res.body.status).to.equal('success');
      expect(res.body.user).to.be.an('object');
      expect(res.body.user.fullName).to.equal('Alice Example');
      expect(res.body.user.email).to.equal(expectedEmail);
      expect(res.body.user.id).to.not.be.undefined;
      expect(res.body.user).to.not.have.property('password');
      expect(res.body.user).to.not.have.property('password_hash');
      expect(res.body.user).to.not.have.property('passwordHash');

      /** @type {[UserAuthCheckRow[], unknown]} */
      const [rows] = await pool.execute(
        'SELECT email, password_hash FROM users WHERE email = ?',
        [expectedEmail]
      );
      expect(rows).to.have.lengthOf(1);
      // password_hash is nullable in schema.sql for OAuth-only users; local registration must store a bcrypt hash
      expect(rows[0].password_hash).to.be.a('string');
      expect(rows[0].password_hash).to.not.equal(plainPassword);
      expect(rows[0].password_hash).to.match(/^\$2[aby]\$/);

      const matches = await bcrypt.compare(
        plainPassword,
        /** @type {string} */ (rows[0].password_hash)
      );
      expect(matches).to.equal(true);
    });

    it('rejects invalid registration input with 400', async function () {
      const invalidCases = [
        { fullName: 'A', email: makeTestEmail('short-name'), password: 'StrongPassword123!' },
        { fullName: 'Valid Name', email: 'not-an-email', password: 'StrongPassword123!' },
        { fullName: 'Valid Name', email: makeTestEmail('short-pw'), password: 'short' },
        { fullName: 'Valid Name', email: makeTestEmail('space-pw'), password: '        ' },
        {
          fullName: 'Valid Name',
          email: makeTestEmail('long-pw'),
          password: 'a'.repeat(73),
        },
        {
          fullName: 'Valid Name',
          email: 'alice@example..com',
          password: 'StrongPassword123!',
        },
        {
          fullName: 'Valid Name',
          email: 'alice@.example.com',
          password: 'StrongPassword123!',
        },
        {
          fullName: 'Valid Name',
          email: 'alice@example.com.',
          password: 'StrongPassword123!',
        },
      ];

      for (const payload of invalidCases) {
        const res = await request(app).post('/api/auth/register').send(payload);
        expect(res.status).to.equal(400);
        expect(res.body.status).to.equal('error');
        expect(res.body.code).to.equal('VALIDATION_ERROR');
      }
    });

    it('prevents duplicate email registration (including case-insensitive matches)', async function () {
      const email = makeTestEmail('dup');

      const firstRes = await request(app).post('/api/auth/register').send({
        fullName: 'First User',
        email,
        password: 'StrongPassword123!',
      });
      expect(firstRes.status).to.equal(201);

      const secondRes = await request(app).post('/api/auth/register').send({
        fullName: 'Second User',
        email: email.toUpperCase(),
        password: 'AnotherPassword123!',
      });

      expect(secondRes.status).to.equal(409);
      expect(secondRes.body.status).to.equal('error');
      expect(secondRes.body.code).to.equal('DUPLICATE_EMAIL');
    });
  });

  describe('POST /api/auth/login', function () {
    it('logs in with valid credentials and sets an HTTP-only JWT cookie with security attributes', async function () {
      const email = makeTestEmail('login');
      const password = 'ValidPassword123!';

      await request(app).post('/api/auth/register').send({
        fullName: 'Login User',
        email,
        password,
      });

      const res = await request(app).post('/api/auth/login').send({
        email: `  ${email.toUpperCase()}  `,
        password,
      });

      expect(res.status).to.equal(200);
      expect(res.body.status).to.equal('success');
      expect(res.body.user.email).to.equal(email);
      expect(res.body.user).to.not.have.property('password_hash');
      expect(res.body).to.not.have.property('token');

      const authCookie = findSetCookieHeader(res, AUTH_COOKIE_NAME);
      expect(authCookie).to.be.a('string');
      expect(authCookie).to.include('HttpOnly');
      expect(authCookie).to.include('Path=/');
      expect(authCookie).to.include('SameSite=Lax');

      // Verify Secure flag is enabled automatically in production mode
      process.env.NODE_ENV = 'production';
      expect(getAuthCookieOptions().secure).to.equal(true);
      expect(getAuthCookieOptions().httpOnly).to.equal(true);
      expect(getAuthCookieOptions().sameSite).to.equal('lax');
      process.env.NODE_ENV = originalNodeEnv;
    });

    it('returns a generic 401 error for incorrect password without setting a cookie', async function () {
      const email = makeTestEmail('wrong-pw');

      await request(app).post('/api/auth/register').send({
        fullName: 'Wrong Password User',
        email,
        password: 'CorrectPassword123!',
      });

      const res = await request(app).post('/api/auth/login').send({
        email,
        password: 'WrongPassword123!',
      });

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.code).to.equal('INVALID_CREDENTIALS');
      expect(res.body.message).to.equal('Invalid email or password');
      expect(findSetCookieHeader(res, AUTH_COOKIE_NAME)).to.equal(undefined);
    });

    it('returns the same generic 401 error for a nonexistent user', async function () {
      const res = await request(app).post('/api/auth/login').send({
        email: makeTestEmail('nonexistent'),
        password: 'SomePassword123!',
      });

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.code).to.equal('INVALID_CREDENTIALS');
      expect(res.body.message).to.equal('Invalid email or password');
      expect(findSetCookieHeader(res, AUTH_COOKIE_NAME)).to.equal(undefined);
    });
  });

  describe('Authentication Middleware & Protected Endpoint (GET /api/auth/me)', function () {
    it('rejects requests with a missing authentication token', async function () {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.code).to.equal('UNAUTHORIZED');
    });

    it('rejects requests with an invalid/tampered authentication token', async function () {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `${AUTH_COOKIE_NAME}=not.a.valid.jwt`);

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.code).to.equal('INVALID_TOKEN');
    });

    it('rejects requests with a malformed non-BIGINT subject claim', async function () {
      const malformedSubToken = jwt.sign(
        { sub: '1abc', email: makeTestEmail('bad-sub') },
        process.env.JWT_SECRET,
        { expiresIn: '15m', algorithm: 'HS256' }
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${malformedSubToken}`);

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.code).to.equal('INVALID_TOKEN');
    });

    it('rejects requests with an expired authentication token', async function () {
      const email = makeTestEmail('expired');
      const registerRes = await request(app).post('/api/auth/register').send({
        fullName: 'Expired Token User',
        email,
        password: 'StrongPassword123!',
      });

      const expiredToken = jwt.sign(
        { sub: String(registerRes.body.user.id), email },
        process.env.JWT_SECRET,
        { expiresIn: '-1s', algorithm: 'HS256' }
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${expiredToken}`);

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.code).to.equal('TOKEN_EXPIRED');
    });

    it('attaches verified user identity and ignores client-supplied userId overrides', async function () {
      const email = makeTestEmail('me');
      const password = 'StrongPassword123!';
      const agent = request.agent(app);

      const registerRes = await agent.post('/api/auth/register').send({
        fullName: 'Authenticated User',
        email,
        password,
      });

      await agent.post('/api/auth/login').send({ email, password });

      const res = await agent
        .get('/api/auth/me?userId=999999')
        .set('x-user-id', '999999');

      expect(res.status).to.equal(200);
      expect(res.body.status).to.equal('success');
      expect(String(res.body.user.id)).to.equal(
        String(registerRes.body.user.id)
      );
      expect(res.body.user.email).to.equal(email);
      expect(res.body.user).to.not.have.property('password_hash');
    });
  });

  describe('POST /api/auth/logout', function () {
    it('clears the authentication cookie and invalidates subsequent cookie-based access', async function () {
      const email = makeTestEmail('logout');
      const password = 'StrongPassword123!';
      const agent = request.agent(app);

      await agent.post('/api/auth/register').send({
        fullName: 'Logout User',
        email,
        password,
      });
      await agent.post('/api/auth/login').send({ email, password });

      const beforeLogout = await agent.get('/api/auth/me');
      expect(beforeLogout.status).to.equal(200);

      const logoutRes = await agent.post('/api/auth/logout');
      expect(logoutRes.status).to.equal(200);
      expect(logoutRes.body.status).to.equal('success');

      const clearedCookie = findSetCookieHeader(logoutRes, AUTH_COOKIE_NAME);
      expect(clearedCookie).to.be.a('string');
      expect(clearedCookie).to.include(`${AUTH_COOKIE_NAME}=;`);
      expect(clearedCookie).to.include('HttpOnly');
      expect(clearedCookie).to.include('Path=/');
      expect(clearedCookie).to.include('SameSite=Lax');

      const afterLogout = await agent.get('/api/auth/me');
      expect(afterLogout.status).to.equal(401);
    });
  });

  describe('Security & Database Error Handling', function () {
    it('rate-limits register and login endpoints without rate-limiting /me or /logout', async function () {
      const loginRes = await request(app).post('/api/auth/login').send({
        email: makeTestEmail('rate-limit'),
        password: 'SomePassword123!',
      });
      expect(loginRes.headers).to.have.property('ratelimit');
      expect(loginRes.headers).to.have.property('ratelimit-policy');

      const meRes = await request(app).get('/api/auth/me');
      expect(meRes.headers).to.not.have.property('ratelimit');
      expect(meRes.headers).to.not.have.property('ratelimit-policy');

      const logoutRes = await request(app).post('/api/auth/logout');
      expect(logoutRes.status).to.equal(200);
      expect(logoutRes.headers).to.not.have.property('ratelimit');
      expect(logoutRes.headers).to.not.have.property('ratelimit-policy');
    });

    it('aligns JWT expiration with cookie Max-Age and rejects invalid expiration config', async function () {
      process.env.JWT_EXPIRES_IN = '15m';

      const email = makeTestEmail('expiry-align');
      const password = 'ValidPassword123!';

      await request(app).post('/api/auth/register').send({
        fullName: 'Expiry User',
        email,
        password,
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email,
        password,
      });

      expect(loginRes.status).to.equal(200);
      const authCookie = findSetCookieHeader(loginRes, AUTH_COOKIE_NAME);
      expect(authCookie).to.be.a('string');
      expect(authCookie).to.include('Max-Age=900');

      const tokenValue = authCookie.split(';')[0].slice(`${AUTH_COOKIE_NAME}=`.length);
      const decoded = /** @type {import('jsonwebtoken').JwtPayload} */ (
        jwt.verify(tokenValue, process.env.JWT_SECRET, { algorithms: ['HS256'] })
      );
      expect(decoded.exp - decoded.iat).to.equal(900);

      process.env.JWT_EXPIRES_IN = 'invalid-duration';
      expect(() => validateAuthConfig()).to.throw(
        'Server authentication configuration is invalid'
      );

      process.env.JWT_EXPIRES_IN = '100000000d';
      expect(() => validateAuthConfig()).to.throw(
        'Server authentication configuration is invalid'
      );
    });

    it('matches cookie attributes between login and logout including optional domain', async function () {
      process.env.COOKIE_DOMAIN = 'notes.example.com';

      const setOpts = getAuthCookieOptions();
      const clearOpts = getClearCookieOptions();

      expect(clearOpts.domain).to.equal('notes.example.com');
      expect(setOpts.domain).to.equal(clearOpts.domain);
      expect(setOpts.path).to.equal(clearOpts.path);
      expect(setOpts.sameSite).to.equal(clearOpts.sameSite);
      expect(setOpts.httpOnly).to.equal(clearOpts.httpOnly);
      expect(setOpts.secure).to.equal(clearOpts.secure);

      const logoutRes = await request(app).post('/api/auth/logout');
      const clearedCookie = findSetCookieHeader(logoutRes, AUTH_COOKIE_NAME);
      expect(clearedCookie).to.include('Domain=notes.example.com');
      expect(clearedCookie).to.include('Path=/');
      expect(clearedCookie).to.include('SameSite=Lax');
      expect(clearedCookie).to.include('HttpOnly');
    });

    it('rejects weak JWT secrets and refuses to start in production without a valid secret', function () {
      this.timeout(7000);
      process.env.JWT_SECRET = 'too-short-secret';
      expect(() => validateAuthConfig()).to.throw(
        'Server authentication configuration is incomplete'
      );

      const serverPath = path.resolve(__dirname, '../server.js');
      const result = spawnSync(process.execPath, [serverPath], {
        env: {
          ...process.env,
          NODE_ENV: 'production',
          JWT_SECRET: 'weak',
        },
        encoding: 'utf8',
        timeout: 5000,
      });

      expect(result.error).to.equal(undefined);
      expect(result.signal).to.equal(null);
      expect(result.status).to.equal(1);
    });

    it('maps oversized payloads (413) and unsupported charsets (415) safely', async function () {
      const oversizedPayload = {
        fullName: 'Large Payload User',
        email: makeTestEmail('oversized'),
        password: 'StrongPassword123!',
        padding: 'x'.repeat(12 * 1024),
      };

      const tooLargeRes = await request(app)
        .post('/api/auth/register')
        .send(oversizedPayload);

      expect(tooLargeRes.status).to.equal(413);
      expect(tooLargeRes.body.status).to.equal('error');
      expect(tooLargeRes.body.code).to.equal('PAYLOAD_TOO_LARGE');

      const unsupportedCharsetRes = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json; charset=latin1')
        .send('{"email":"user@example.com","password":"StrongPassword123!"}');

      expect(unsupportedCharsetRes.status).to.equal(415);
      expect(unsupportedCharsetRes.body.status).to.equal('error');
      expect(unsupportedCharsetRes.body.code).to.equal('UNSUPPORTED_MEDIA_TYPE');
    });

    it('handles unexpected database errors without leaking SQL details', async function () {
      const originalFindByEmail = userModel.findUserByEmail;
      userModel.findUserByEmail = async function () {
        const dbError = new Error(
          "ER_ACCESS_DENIED_ERROR: Access denied for user 'root'@'localhost'"
        );
        throw dbError;
      };

      try {
        const res = await request(app).post('/api/auth/login').send({
          email: makeTestEmail('db-error'),
          password: 'StrongPassword123!',
        });

        expect(res.status).to.equal(500);
        expect(res.body.status).to.equal('error');
        expect(res.body.code).to.equal('INTERNAL_SERVER_ERROR');
        expect(res.body.message).to.equal('An unexpected error occurred');
        expect(JSON.stringify(res.body)).to.not.include('ER_ACCESS_DENIED_ERROR');
        expect(JSON.stringify(res.body)).to.not.include('localhost');
      } finally {
        userModel.findUserByEmail = originalFindByEmail;
      }
    });
  });
});
