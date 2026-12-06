import { bearer, createTestApp, signup, type TestApp } from './helpers/app';

describe('limits', () => {
  let ctx: TestApp;
  beforeAll(async () => {
    ctx = await createTestApp({ MAX_PROJECTS_PER_USER: '2', MAX_VERSIONS_PER_PROJECT: '2' });
  });
  afterAll(() => ctx.close());

  it('caps projects per user, per user', async () => {
    const a = await signup(ctx);
    const b = await signup(ctx);
    await ctx.http().post('/api/projects').set(...bearer(a)).send({ name: '1' }).expect(201);
    const second = await ctx.http().post('/api/projects').set(...bearer(a)).send({ name: '2' }).expect(201);
    await ctx.http().post('/api/projects').set(...bearer(a)).send({ name: '3' }).expect(403);
    await ctx.http().post(`/api/projects/${second.body.id}/duplicate`).set(...bearer(a)).send({}).expect(403);
    await ctx.http().post('/api/projects').set(...bearer(b)).send({ name: 'b1' }).expect(201);
  });

  it('keeps only the newest versions of a project', async () => {
    const a = await signup(ctx);
    const p = (await ctx.http().post('/api/projects').set(...bearer(a)).send({ name: 'V' }).expect(201)).body;
    for (const label of ['one', 'two', 'three']) {
      await ctx.http().post(`/api/projects/${p.id}/versions`).set(...bearer(a)).send({ label }).expect(201);
    }
    const list = await ctx.http().get(`/api/projects/${p.id}/versions`).set(...bearer(a)).expect(200);
    expect(list.body.map((v: { label: string }) => v.label)).toEqual(['three', 'two']);
  });
});
