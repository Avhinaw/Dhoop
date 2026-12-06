import { bearer, createTestApp, signup, type TestApp } from './helpers/app';

describe('auth and account', () => {
  let ctx: TestApp;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  describe('POST /auth/signup', () => {
    it('creates an account, returns tokens, and never returns the password hash', async () => {
      const res = await ctx.http().post('/api/auth/signup').send({ name: '  Ada  ', email: 'Ada@Example.COM ', password: 'correct horse' }).expect(201);
      expect(res.body.user).toMatchObject({ name: 'Ada', email: 'ada@example.com' });
      expect(res.body.user.id).toMatch(/^[0-9a-f]{24}$/);
      expect(res.body).toEqual(expect.objectContaining({ accessToken: expect.any(String), refreshToken: expect.any(String), expiresIn: 900 }));
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    });

    it('rejects a duplicate email regardless of case', async () => {
      await ctx.http().post('/api/auth/signup').send({ name: 'A', email: 'dup@example.com', password: 'password123' }).expect(201);
      await ctx.http().post('/api/auth/signup').send({ name: 'B', email: 'DUP@example.com', password: 'password123' }).expect(409);
    });

    it.each([
      ['short password', { name: 'A', email: 'a@example.com', password: 'short' }],
      ['bad email', { name: 'A', email: 'nope', password: 'password123' }],
      ['missing name', { email: 'a@example.com', password: 'password123' }],
      ['password over 72 bytes', { name: 'A', email: 'a@example.com', password: 'é'.repeat(40) }],
      ['unknown field', { name: 'A', email: 'a@example.com', password: 'password123', role: 'admin' }],
    ])('returns 400 for %s', async (_label, body) => {
      await ctx.http().post('/api/auth/signup').send(body).expect(400);
    });
  });

  describe('POST /auth/login', () => {
    it('signs in with the right password (email is case-insensitive)', async () => {
      const user = await signup(ctx);
      const res = await ctx.http().post('/api/auth/login').send({ email: user.user.email.toUpperCase(), password: user.password }).expect(200);
      expect(res.body.user.id).toBe(user.user.id);
      expect(res.body.accessToken).toEqual(expect.any(String));
    });

    it('gives the same 401 for a wrong password and an unknown email', async () => {
      const user = await signup(ctx);
      const wrong = await ctx.http().post('/api/auth/login').send({ email: user.user.email, password: 'wrong password' }).expect(401);
      const unknown = await ctx.http().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'whatever123' }).expect(401);
      expect(wrong.body.message).toBe(unknown.body.message);
    });
  });

  describe('access tokens', () => {
    it('are required, and must be valid', async () => {
      await ctx.http().get('/api/users/me').expect(401);
      await ctx.http().get('/api/users/me').set('Authorization', 'Bearer garbage').expect(401);
      await ctx.http().get('/api/users/me').set('Authorization', 'Basic abc').expect(401);
      await ctx.http().get('/api/projects').expect(401);
    });

    it('work for the owner', async () => {
      const user = await signup(ctx);
      const res = await ctx.http().get('/api/users/me').set(...bearer(user)).expect(200);
      expect(res.body).toMatchObject({ id: user.user.id, email: user.user.email });
    });

    it('health stays public', async () => {
      const res = await ctx.http().get('/api/health').expect(200);
      expect(res.body).toEqual({ status: 'ok', database: 'up' });
    });
  });

  describe('POST /auth/refresh', () => {
    it('rotates: the new pair works and the old refresh token is spent', async () => {
      const user = await signup(ctx);
      const res = await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(200);
      expect(res.body.refreshToken).not.toBe(user.refreshToken);
      await ctx.http().get('/api/users/me').set(...bearer(res.body)).expect(200);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
    });

    it('treats reuse of a spent token as theft and revokes the whole session family', async () => {
      const user = await signup(ctx);
      const rotated = await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(200);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401); // replay
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: rotated.body.refreshToken }).expect(401); // now dead too
    });

    it('rejects unknown tokens', async () => {
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: 'not-a-real-token' }).expect(401);
      await ctx.http().post('/api/auth/refresh').send({}).expect(400);
    });
  });

  describe('logout', () => {
    it('revokes one session and ignores unknown tokens', async () => {
      const user = await signup(ctx);
      await ctx.http().post('/api/auth/logout').send({ refreshToken: user.refreshToken }).expect(204);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
      await ctx.http().post('/api/auth/logout').send({ refreshToken: 'unknown' }).expect(204);
    });

    it('logout-all revokes every session of the user only', async () => {
      const user = await signup(ctx);
      const other = await signup(ctx);
      const second = await ctx.http().post('/api/auth/login').send({ email: user.user.email, password: user.password }).expect(200);
      await ctx.http().post('/api/auth/logout-all').set(...bearer(user)).expect(204);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: second.body.refreshToken }).expect(401);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: other.refreshToken }).expect(200);
    });
  });

  describe('POST /auth/change-password', () => {
    it('rejects a wrong current password', async () => {
      const user = await signup(ctx);
      await ctx.http().post('/api/auth/change-password').set(...bearer(user)).send({ currentPassword: 'nope nope nope', newPassword: 'a brand new one' }).expect(400);
    });

    it('changes the password, signs out other sessions, and returns a fresh session', async () => {
      const user = await signup(ctx);
      const res = await ctx.http().post('/api/auth/change-password').set(...bearer(user)).send({ currentPassword: user.password, newPassword: 'a brand new one' }).expect(200);
      await ctx.http().post('/api/auth/login').send({ email: user.user.email, password: user.password }).expect(401);
      await ctx.http().post('/api/auth/login').send({ email: user.user.email, password: 'a brand new one' }).expect(200);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: res.body.refreshToken }).expect(200);
    });

    it('does not treat a replayed logged-out token as theft of the new session', async () => {
      const user = await signup(ctx);
      const fresh = await ctx.http().post('/api/auth/login').send({ email: user.user.email, password: user.password }).expect(200);
      await ctx.http().post('/api/auth/logout').send({ refreshToken: user.refreshToken }).expect(204);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: fresh.body.refreshToken }).expect(200);
    });

    it('requires a valid new password', async () => {
      const user = await signup(ctx);
      await ctx.http().post('/api/auth/change-password').set(...bearer(user)).send({ currentPassword: user.password, newPassword: 'short' }).expect(400);
    });
  });

  describe('/users/me', () => {
    it('updates the name', async () => {
      const user = await signup(ctx);
      const res = await ctx.http().patch('/api/users/me').set(...bearer(user)).send({ name: ' Renamed ' }).expect(200);
      expect(res.body.name).toBe('Renamed');
      await ctx.http().patch('/api/users/me').set(...bearer(user)).send({ name: '  ' }).expect(400);
      await ctx.http().patch('/api/users/me').set(...bearer(user)).send({ email: 'x@example.com', name: 'A' }).expect(400);
    });

    it('deletes the account with its sessions and projects, after confirming the password', async () => {
      const user = await signup(ctx);
      const project = await ctx.http().post('/api/projects').set(...bearer(user)).send({ name: 'Mine' }).expect(201);

      await ctx.http().delete('/api/users/me').set(...bearer(user)).send({ password: 'wrong password' }).expect(400);
      await ctx.http().delete('/api/users/me').set(...bearer(user)).send({ password: user.password }).expect(204);

      await ctx.http().post('/api/auth/login').send({ email: user.user.email, password: user.password }).expect(401);
      await ctx.http().post('/api/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
      await ctx.http().get('/api/users/me').set(...bearer(user)).expect(404);

      // The same email can sign up again, and the old project is really gone.
      const again = await signup(ctx, { email: user.user.email });
      await ctx.http().get(`/api/projects/${project.body.id}`).set(...bearer(again)).expect(404);
    });
  });
});
