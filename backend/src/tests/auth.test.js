const { expect } = require('chai');
const { spawnSync } = require('child_process');
const path = require('path');
const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const originalRefreshRateLimitMax = process.env.REFRESH_RATE_LIMIT_MAX;
process.env.REFRESH_RATE_LIMIT_MAX = '60';

const app = require('../app');

if (originalRefreshRateLimitMax === undefined) {
  delete process.env.REFRESH_RATE_LIMIT_MAX;
} else {
  process.env.REFRESH_RATE_LIMIT_MAX = originalRefreshRateLimitMax;
}
const pool = require('../config/database');
const userModel = require('../models/user.model');
const refreshTokenModel = require('../models/refreshToken.model');
const authService = require('../services/auth.service');
const {
  validateRegisterInput,
  validateLoginInput,
} = require('../validators/auth.validator');
const {
  AUTH_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
  validateAuthConfig,
  generateRefreshToken,
  generateTokenFamilyId,
  hashRefreshToken,
  getRefreshTokenExpiresAt,
} = require('../utils/jwt');

describe('Local User Authentication', function () {
  const testRunId = Date.now();
  const emailPrefix = `auth-test-${testRunId}-`;
  /** @type {string | undefined} */
  let originalJwtSecret;
  /** @type {string | undefined} */
  let originalJwtExpiresIn;
  /** @type {string | undefined} */
  let originalRefreshTokenExpiresIn;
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

  /**
   * Extracts the raw value of a named Set-Cookie header.
   * @param {import('supertest').Response} res
   * @param {string} cookieName
   * @returns {string | undefined}
   */
  function extractSetCookieValue(res, cookieName) {
    const header = findSetCookieHeader(res, cookieName);
    if (!header) {
      return undefined;
    }
    return header.split(';')[0].slice(`${cookieName}=`.length);
  }

  /**
   * Creates an isolated user and refresh token row directly in MySQL for refresh tests.
   * @param {string} [label]
   * @param {{ expiresAt?: Date, markUsed?: boolean, markRevoked?: boolean }} [options]
   * @returns {Promise<{
   *   userId: number | string | bigint,
   *   email: string,
   *   rawRefreshToken: string,
   *   tokenHash: string,
   *   tokenFamilyId: string
   * }>}
   */
  async function createTestRefreshSession(label = 'refresh', options = {}) {
    const email = makeTestEmail(label);
    const user = await userModel.createUser({
      fullName: `Refresh Test ${label}`,
      email,
      passwordHash: null,
      googleId: null,
    });

    const rawRefreshToken = generateRefreshToken();
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const tokenFamilyId = generateTokenFamilyId();
    const expiresAt = options.expiresAt || getRefreshTokenExpiresAt();

    const tokenId = await refreshTokenModel.createRefreshToken({
      userId: user.id,
      tokenHash,
      tokenFamilyId,
      expiresAt,
    });

    if (options.markUsed) {
      await refreshTokenModel.markRefreshTokenUsed(tokenId);
    }

    if (options.markRevoked) {
      await refreshTokenModel.revokeRefreshTokenFamily(tokenFamilyId);
    }

    return {
      userId: user.id,
      email: user.email,
      rawRefreshToken,
      tokenHash,
      tokenFamilyId,
    };
  }

  before(function () {
    originalJwtSecret = process.env.JWT_SECRET;
    originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
    originalRefreshTokenExpiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN;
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

    if (originalRefreshTokenExpiresIn === undefined) {
      delete process.env.REFRESH_TOKEN_EXPIRES_IN;
    } else {
      process.env.REFRESH_TOKEN_EXPIRES_IN = originalRefreshTokenExpiresIn;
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

    if (originalRefreshTokenExpiresIn === undefined) {
      delete process.env.REFRESH_TOKEN_EXPIRES_IN;
    } else {
      process.env.REFRESH_TOKEN_EXPIRES_IN = originalRefreshTokenExpiresIn;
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
        {
          payload: { fullName: 'A', email: makeTestEmail('short-name'), password: 'StrongPassword123!' },
        },
        {
          payload: { fullName: 'Valid Name', email: 'not-an-email', password: 'StrongPassword123!' },
        },
        {
          payload: { fullName: 'Valid Name', email: makeTestEmail('short-pw'), password: 'a'.repeat(14) },
          expectedMessage: 'Password must be at least 15 characters',
        },
        {
          payload: { fullName: 'Valid Name', email: makeTestEmail('space-pw'), password: '        ' },
          expectedMessage: 'Password cannot contain only whitespace',
        },
        {
          payload: {
            fullName: 'Valid Name',
            email: makeTestEmail('long-pw'),
            password: 'a'.repeat(73),
          },
          expectedMessage: 'Password must not exceed 72 UTF-8 bytes',
        },
        {
          payload: {
            fullName: 'Valid Name',
            email: 'alice@example..com',
            password: 'StrongPassword123!',
          },
        },
        {
          payload: {
            fullName: 'Valid Name',
            email: 'alice@.example.com',
            password: 'StrongPassword123!',
          },
        },
        {
          payload: {
            fullName: 'Valid Name',
            email: 'alice@example.com.',
            password: 'StrongPassword123!',
          },
        },
      ];

      for (const { payload, expectedMessage } of invalidCases) {
        const res = await request(app).post('/api/auth/register').send(payload);
        expect(res.status).to.equal(400);
        expect(res.body.status).to.equal('error');
        expect(res.body.code).to.equal('VALIDATION_ERROR');
        if (expectedMessage) {
          expect(res.body.message).to.equal(expectedMessage);
        }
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
      expect(res.body).to.not.have.property('refreshToken');

      const authCookie = findSetCookieHeader(res, AUTH_COOKIE_NAME);
      expect(authCookie).to.be.a('string');
      expect(authCookie).to.include('HttpOnly');
      expect(authCookie).to.include('Path=/');
      expect(authCookie).to.include('SameSite=Lax');

      const refreshCookie = findSetCookieHeader(res, REFRESH_COOKIE_NAME);
      expect(refreshCookie).to.be.a('string');
      expect(refreshCookie).to.include('HttpOnly');
      expect(refreshCookie).to.include('Path=/api/auth');
      expect(refreshCookie).to.include('SameSite=Lax');

      const rawRefreshToken = extractSetCookieValue(res, REFRESH_COOKIE_NAME);
      expect(rawRefreshToken).to.match(/^[a-f0-9]{64}$/);
      const storedHash = hashRefreshToken(/** @type {string} */ (rawRefreshToken));
      const storedRow = await refreshTokenModel.findRefreshTokenByHash(storedHash);
      expect(storedRow).to.not.equal(null);
      expect(storedRow?.token_hash).to.equal(storedHash);
      expect(storedRow?.token_hash).to.not.equal(rawRefreshToken);

      // Verify Secure flag is enabled automatically in production mode
      process.env.NODE_ENV = 'production';
      expect(getAuthCookieOptions().secure).to.equal(true);
      expect(getAuthCookieOptions().httpOnly).to.equal(true);
      expect(getAuthCookieOptions().sameSite).to.equal('lax');
      expect(getRefreshCookieOptions().secure).to.equal(true);
      expect(getRefreshCookieOptions().httpOnly).to.equal(true);
      expect(getRefreshCookieOptions().sameSite).to.equal('lax');
      expect(getRefreshCookieOptions().path).to.equal('/api/auth');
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

  describe('Refresh rate-limit configuration', function () {
    it('uses the default only when unset and rejects invalid configured limits', function () {
      this.timeout(10000);
      const middlewarePath = path.resolve(
        __dirname,
        '../middleware/rateLimit.middleware.js'
      );
      const loadMiddleware = `require(${JSON.stringify(middlewarePath)})`;
      const defaultEnv = { ...process.env };
      delete defaultEnv.REFRESH_RATE_LIMIT_MAX;

      const defaultResult = spawnSync(process.execPath, ['-e', loadMiddleware], {
        env: defaultEnv,
        encoding: 'utf8',
      });
      expect(defaultResult.status).to.equal(0);

      const validResult = spawnSync(process.execPath, ['-e', loadMiddleware], {
        env: { ...process.env, REFRESH_RATE_LIMIT_MAX: '17' },
        encoding: 'utf8',
      });
      expect(validResult.status).to.equal(0);

      for (const value of ['invalid', '1.5', '0', '-1', '9007199254740992']) {
        const result = spawnSync(process.execPath, ['-e', loadMiddleware], {
          env: { ...process.env, REFRESH_RATE_LIMIT_MAX: value },
          encoding: 'utf8',
        });
        expect(result.status, value).to.equal(1);
        expect(result.stderr).to.include(
          'REFRESH_RATE_LIMIT_MAX must be a positive integer'
        );
      }
    });
  });

  describe('Refresh Token Authentication (POST /api/auth/refresh & Session Revocation)', function () {
    it('refreshes access token, rotates refresh token in the same family, and marks old token used', async function () {
      const session = await createTestRefreshSession('rotate');

      const refreshRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`);

      expect(refreshRes.status).to.equal(200);
      expect(refreshRes.body.status).to.equal('success');
      expect(refreshRes.body.user.email).to.equal(session.email);
      expect(refreshRes.body).to.not.have.property('token');
      expect(refreshRes.body).to.not.have.property('refreshToken');
      expect(refreshRes.headers).to.have.property('ratelimit');

      const newAccessToken = extractSetCookieValue(refreshRes, AUTH_COOKIE_NAME);
      const newRefreshToken = extractSetCookieValue(refreshRes, REFRESH_COOKIE_NAME);
      expect(newAccessToken).to.be.a('string').and.not.be.empty;
      expect(newRefreshToken).to.match(/^[a-f0-9]{64}$/);
      expect(newRefreshToken).to.not.equal(session.rawRefreshToken);

      const refreshCookieHeader = findSetCookieHeader(refreshRes, REFRESH_COOKIE_NAME);
      expect(refreshCookieHeader).to.include('HttpOnly');
      expect(refreshCookieHeader).to.include('Path=/api/auth');
      expect(refreshCookieHeader).to.include('SameSite=Lax');

      const oldRow = await refreshTokenModel.findRefreshTokenByHash(session.tokenHash);
      expect(oldRow?.used_at).to.not.equal(null);
      expect(oldRow?.revoked_at).to.equal(null);

      const newHash = hashRefreshToken(/** @type {string} */ (newRefreshToken));
      const newRow = await refreshTokenModel.findRefreshTokenByHash(newHash);
      expect(newRow).to.not.equal(null);
      expect(newRow?.token_family_id).to.equal(session.tokenFamilyId);
      expect(newRow?.used_at).to.equal(null);
      expect(newRow?.revoked_at).to.equal(null);

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${newAccessToken}`);
      expect(meRes.status).to.equal(200);
      expect(meRes.body.user.email).to.equal(session.email);
    });

    it('rejects missing, malformed, and unknown refresh tokens', async function () {
      const missingRes = await request(app).post('/api/auth/refresh');
      expect(missingRes.status).to.equal(401);
      expect(missingRes.body.code).to.equal('UNAUTHORIZED');

      const malformedRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=not-a-valid-refresh-token`);
      expect(malformedRes.status).to.equal(401);
      expect(malformedRes.body.code).to.equal('INVALID_TOKEN');

      const unknownRaw = generateRefreshToken();
      const unknownRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${unknownRaw}`);
      expect(unknownRes.status).to.equal(401);
      expect(unknownRes.body.code).to.equal('INVALID_TOKEN');
      expect(findSetCookieHeader(unknownRes, AUTH_COOKIE_NAME)).to.equal(undefined);
      expect(findSetCookieHeader(unknownRes, REFRESH_COOKIE_NAME)).to.equal(undefined);
    });

    it('rejects expired refresh tokens', async function () {
      const expiredSession = await createTestRefreshSession('expired-rt', {
        expiresAt: new Date(Date.now() - 60 * 1000),
      });

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${expiredSession.rawRefreshToken}`);

      expect(res.status).to.equal(401);
      expect(res.body.code).to.equal('TOKEN_EXPIRED');
      expect(findSetCookieHeader(res, AUTH_COOKIE_NAME)).to.equal(undefined);
      expect(findSetCookieHeader(res, REFRESH_COOKIE_NAME)).to.equal(undefined);
    });

    it('rejects revoked refresh tokens', async function () {
      const revokedSession = await createTestRefreshSession('revoked-rt', {
        markRevoked: true,
      });

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${revokedSession.rawRefreshToken}`);

      expect(res.status).to.equal(401);
      expect(res.body.code).to.equal('REFRESH_TOKEN_REVOKED');
      expect(findSetCookieHeader(res, AUTH_COOKIE_NAME)).to.equal(undefined);
    });

    it('detects reuse of an already-used refresh token and revokes the entire token family', async function () {
      const session = await createTestRefreshSession('reuse');

      const firstRefresh = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`);
      expect(firstRefresh.status).to.equal(200);

      const rotatedRefreshToken = extractSetCookieValue(
        firstRefresh,
        REFRESH_COOKIE_NAME
      );
      expect(rotatedRefreshToken).to.be.a('string');

      const reuseAttempt = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`);
      expect(reuseAttempt.status).to.equal(401);
      expect(reuseAttempt.body.code).to.equal('TOKEN_REUSE_DETECTED');

      const [familyRows] = await pool.execute(
        'SELECT revoked_at FROM refresh_tokens WHERE token_family_id = ?',
        [session.tokenFamilyId]
      );
      expect(familyRows).to.have.lengthOf(2);
      for (const row of /** @type {Array<{ revoked_at: Date | null }>} */ (familyRows)) {
        expect(row.revoked_at).to.not.equal(null);
      }

      const subsequentRotatedAttempt = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${rotatedRefreshToken}`);
      expect(subsequentRotatedAttempt.status).to.equal(401);
      expect(subsequentRotatedAttempt.body.code).to.equal('REFRESH_TOKEN_REVOKED');
    });

    it('handles concurrent refresh attempts safely without double-rotation and revokes the family', async function () {
      const session = await createTestRefreshSession('concurrent');

      const [resA, resB] = await Promise.all([
        request(app)
          .post('/api/auth/refresh')
          .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`),
        request(app)
          .post('/api/auth/refresh')
          .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).to.deep.equal([200, 401]);

      const winner = resA.status === 200 ? resA : resB;
      const loser = resA.status === 401 ? resA : resB;
      expect(loser.body.code).to.equal('TOKEN_REUSE_DETECTED');

      const winnerRefreshToken = extractSetCookieValue(winner, REFRESH_COOKIE_NAME);
      expect(winnerRefreshToken).to.be.a('string');

      const [familyRows] = await pool.execute(
        'SELECT revoked_at FROM refresh_tokens WHERE token_family_id = ?',
        [session.tokenFamilyId]
      );
      expect(familyRows).to.have.lengthOf(2);
      for (const row of /** @type {Array<{ revoked_at: Date | null }>} */ (familyRows)) {
        expect(row.revoked_at).to.not.equal(null);
      }

      const afterRaceRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${winnerRefreshToken}`);
      expect(afterRaceRes.status).to.equal(401);
      expect(afterRaceRes.body.code).to.equal('REFRESH_TOKEN_REVOKED');
    });

    it('revokes the refresh-token family and clears both cookies on logout', async function () {
      const session = await createTestRefreshSession('logout-rt');
      const refreshRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`);
      expect(refreshRes.status).to.equal(200);

      const rotatedRefreshToken = extractSetCookieValue(
        refreshRes,
        REFRESH_COOKIE_NAME
      );
      const accessToken = extractSetCookieValue(refreshRes, AUTH_COOKIE_NAME);

      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set(
          'Cookie',
          `${AUTH_COOKIE_NAME}=${accessToken}; ${REFRESH_COOKIE_NAME}=${rotatedRefreshToken}`
        );

      expect(logoutRes.status).to.equal(200);
      expect(logoutRes.body.status).to.equal('success');

      const clearedAccessCookie = findSetCookieHeader(logoutRes, AUTH_COOKIE_NAME);
      expect(clearedAccessCookie).to.include(`${AUTH_COOKIE_NAME}=;`);
      expect(clearedAccessCookie).to.include('Path=/');

      const clearedRefreshCookie = findSetCookieHeader(logoutRes, REFRESH_COOKIE_NAME);
      expect(clearedRefreshCookie).to.include(`${REFRESH_COOKIE_NAME}=;`);
      expect(clearedRefreshCookie).to.include('Path=/api/auth');
      expect(clearedRefreshCookie).to.include('HttpOnly');
      expect(clearedRefreshCookie).to.include('SameSite=Lax');

      const clearRefreshOpts = getClearRefreshCookieOptions();
      const setRefreshOpts = getRefreshCookieOptions();
      expect(clearRefreshOpts.path).to.equal(setRefreshOpts.path);
      expect(clearRefreshOpts.sameSite).to.equal(setRefreshOpts.sameSite);
      expect(clearRefreshOpts.httpOnly).to.equal(setRefreshOpts.httpOnly);

      const postLogoutRefresh = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${rotatedRefreshToken}`);
      expect(postLogoutRefresh.status).to.equal(401);
      expect(postLogoutRefresh.body.code).to.equal('REFRESH_TOKEN_REVOKED');
    });

    it('validates REFRESH_TOKEN_EXPIRES_IN configuration bounds', function () {
      process.env.REFRESH_TOKEN_EXPIRES_IN = 'invalid-refresh-duration';
      expect(() => validateAuthConfig()).to.throw(
        'Server authentication configuration is invalid'
      );

      process.env.REFRESH_TOKEN_EXPIRES_IN = '3000000d';
      expect(() => validateAuthConfig()).to.throw(
        'Server authentication configuration is invalid'
      );

      process.env.REFRESH_TOKEN_EXPIRES_IN = '100000000d';
      expect(() => validateAuthConfig()).to.throw(
        'Server authentication configuration is invalid'
      );
    });

    it('round-trips refresh-token expiry values using UTC', async function () {
      const expiresAt = new Date('2040-02-03T04:05:06.789Z');
      const session = await createTestRefreshSession('utc-expiry', {
        expiresAt,
      });

      const tokenRow = await refreshTokenModel.findRefreshTokenByHash(
        session.tokenHash
      );
      expect(tokenRow.expires_at.getTime()).to.equal(expiresAt.getTime());
    });

    it('rolls back refresh rotation if JWT signing fails so no partial rotation is committed', async function () {
      const session = await createTestRefreshSession('tx-rollback');
      const originalJwtSecretValue = process.env.JWT_SECRET;
      process.env.JWT_SECRET = 'too-short';

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`);

      expect(res.status).to.equal(500);
      expect(res.body.code).to.equal('CONFIG_ERROR');

      process.env.JWT_SECRET = originalJwtSecretValue;

      const originalRow = await refreshTokenModel.findRefreshTokenByHash(
        session.tokenHash
      );
      expect(originalRow?.used_at).to.equal(null);
      expect(originalRow?.revoked_at).to.equal(null);

      const [familyRows] = await pool.execute(
        'SELECT id FROM refresh_tokens WHERE token_family_id = ?',
        [session.tokenFamilyId]
      );
      expect(familyRows).to.have.lengthOf(1);

      const retryRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=${session.rawRefreshToken}`);
      expect(retryRes.status).to.equal(200);
    });

    it('clears cookies and returns 200 on logout with invalid or already-revoked refresh cookies', async function () {
      const revokedSession = await createTestRefreshSession('logout-revoked', {
        markRevoked: true,
      });

      const invalidLogout = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', `${REFRESH_COOKIE_NAME}=malformed-refresh-token`);
      expect(invalidLogout.status).to.equal(200);
      expect(findSetCookieHeader(invalidLogout, AUTH_COOKIE_NAME)).to.include(
        `${AUTH_COOKIE_NAME}=;`
      );
      expect(
        findSetCookieHeader(invalidLogout, REFRESH_COOKIE_NAME)
      ).to.include(`${REFRESH_COOKIE_NAME}=;`);

      const revokedLogout = await request(app)
        .post('/api/auth/logout')
        .set(
          'Cookie',
          `${REFRESH_COOKIE_NAME}=${revokedSession.rawRefreshToken}`
        );
      expect(revokedLogout.status).to.equal(200);
      expect(
        findSetCookieHeader(revokedLogout, REFRESH_COOKIE_NAME)
      ).to.include(`${REFRESH_COOKIE_NAME}=;`);
    });

    it('supports end-to-end cookie-jar flow across login, protected notes, refresh, and logout', async function () {
      const email = makeTestEmail('agent-flow');
      const password = 'ValidPassword123!';
      const passwordHash = await bcrypt.hash(password, 10);
      await userModel.createUser({
        fullName: 'Agent Flow User',
        email,
        passwordHash,
        googleId: null,
      });

      const agent = request.agent(app);
      const loginRes = await agent.post('/api/auth/login').send({
        email,
        password,
      });
      expect(loginRes.status).to.equal(200);

      const notesRes = await agent.get('/api/notes');
      expect(notesRes.status).to.equal(200);

      const refreshRes = await agent.post('/api/auth/refresh');
      expect(refreshRes.status).to.equal(200);

      const meRes = await agent.get('/api/auth/me');
      expect(meRes.status).to.equal(200);
      expect(meRes.body.user.email).to.equal(email);

      const logoutRes = await agent.post('/api/auth/logout');
      expect(logoutRes.status).to.equal(200);

      const postLogoutRefresh = await agent.post('/api/auth/refresh');
      expect(postLogoutRefresh.status).to.equal(401);
    });
  });

  describe('Password Policy Validation (NIST SP 800-63B-4 & bcrypt limit)', function () {
    it('rejects passwords under 15 characters and counts Unicode code points accurately', function () {
      const shortAscii = 'a'.repeat(14);
      expect(() =>
        validateRegisterInput({
          fullName: 'Policy User',
          email: makeTestEmail('short-ascii'),
          password: shortAscii,
        })
      ).to.throw('Password must be at least 15 characters');

      // 14 astral-plane characters have JS .length === 28 and 56 UTF-8 bytes, but only 14 characters.
      const shortAstralUnicode = '\u{1F510}'.repeat(14);
      expect(shortAstralUnicode.length).to.equal(28);
      expect(() =>
        validateRegisterInput({
          fullName: 'Policy User',
          email: makeTestEmail('short-unicode'),
          password: shortAstralUnicode,
        })
      ).to.throw('Password must be at least 15 characters');

      // 15 two-byte characters (30 UTF-8 bytes) meet the 15-character minimum; 14 (28 bytes) do not.
      expect(() =>
        validateRegisterInput({
          fullName: 'Policy User',
          email: makeTestEmail('short-2byte'),
          password: 'é'.repeat(14),
        })
      ).to.throw('Password must be at least 15 characters');
    });

    it('accepts exact 15-character passwords without character-class composition rules', async function () {
      const lowercaseOnly = 'a'.repeat(15);
      const email = makeTestEmail('exact-15');
      const validated = validateRegisterInput({
        fullName: 'Policy User',
        email,
        password: lowercaseOnly,
      });
      expect(validated.password).to.equal(lowercaseOnly);

      await authService.registerUser(validated);
      const loginResult = await authService.loginUser({
        email,
        password: lowercaseOnly,
      });
      expect(loginResult.user.email).to.equal(email);
    });

    it('accepts exact 72 UTF-8 byte passwords and rejects payloads exceeding 72 UTF-8 bytes', async function () {
      const exact72Ascii = 'b'.repeat(72);
      const exact72Unicode2Byte = 'é'.repeat(36);
      const exact72Unicode4Byte = '\u{1F510}'.repeat(18);

      expect(Buffer.byteLength(exact72Ascii, 'utf8')).to.equal(72);
      expect(Buffer.byteLength(exact72Unicode2Byte, 'utf8')).to.equal(72);
      expect(Buffer.byteLength(exact72Unicode4Byte, 'utf8')).to.equal(72);

      const unicodeEmail = makeTestEmail('exact-72-utf8');
      const validatedUnicode = validateRegisterInput({
        fullName: 'Unicode Boundary User',
        email: unicodeEmail,
        password: exact72Unicode2Byte,
      });
      expect(validatedUnicode.password).to.equal(exact72Unicode2Byte);
      await authService.registerUser(validatedUnicode);

      const loginUnicode = await authService.loginUser(
        validateLoginInput({
          email: unicodeEmail,
          password: exact72Unicode2Byte,
        })
      );
      expect(loginUnicode.user.email).to.equal(unicodeEmail);

      expect(
        validateRegisterInput({
          fullName: 'Ascii Boundary User',
          email: makeTestEmail('exact-72-ascii'),
          password: exact72Ascii,
        }).password
      ).to.equal(exact72Ascii);

      expect(
        validateRegisterInput({
          fullName: 'Emoji Boundary User',
          email: makeTestEmail('exact-72-emoji'),
          password: exact72Unicode4Byte,
        }).password
      ).to.equal(exact72Unicode4Byte);

      for (const oversized of ['a'.repeat(73), 'é'.repeat(37), '\u{1F510}'.repeat(19)]) {
        expect(() =>
          validateRegisterInput({
            fullName: 'Oversized User',
            email: makeTestEmail('oversized-reg'),
            password: oversized,
          })
        ).to.throw('Password must not exceed 72 UTF-8 bytes');

        expect(() =>
          validateLoginInput({
            email: makeTestEmail('oversized-login'),
            password: oversized,
          })
        ).to.throw('Password must not exceed 72 UTF-8 bytes');
      }
    });

    it('preserves leading, trailing, and internal spaces plus special characters without trimming', async function () {
      const passphrase = '  correct horse !@# 2026  ';
      const email = makeTestEmail('spaces-special');
      const validated = validateRegisterInput({
        fullName: 'Passphrase User',
        email,
        password: passphrase,
      });
      expect(validated.password).to.equal(passphrase);

      await authService.registerUser(validated);

      /** @type {unknown} */
      let trimmedError;
      try {
        await authService.loginUser({
          email,
          password: passphrase.trim(),
        });
      } catch (error) {
        trimmedError = error;
      }
      if (
        !trimmedError ||
        typeof trimmedError !== 'object' ||
        !('code' in trimmedError)
      ) {
        throw new Error('Expected login to reject with INVALID_CREDENTIALS');
      }
      expect(trimmedError.code).to.equal('INVALID_CREDENTIALS');

      const exactLogin = await authService.loginUser({
        email,
        password: passphrase,
      });
      expect(exactLogin.user.email).to.equal(email);
    });

    it('uses separate login errors for missing vs oversized passwords and allows shorter existing login passwords', function () {
      expect(() =>
        validateLoginInput({
          email: makeTestEmail('missing-pw'),
          password: '',
        })
      ).to.throw('Password is required');

      expect(() =>
        validateLoginInput({
          email: makeTestEmail('omitted-pw'),
        })
      ).to.throw('Password is required');

      expect(() =>
        validateLoginInput({
          email: makeTestEmail('oversized-login-msg'),
          password: 'x'.repeat(73),
        })
      ).to.throw('Password must not exceed 72 UTF-8 bytes');

      const legacyLogin = validateLoginInput({
        email: makeTestEmail('legacy-short-login'),
        password: 'legacy88',
      });
      expect(legacyLogin.password).to.equal('legacy88');
    });
  });
});
