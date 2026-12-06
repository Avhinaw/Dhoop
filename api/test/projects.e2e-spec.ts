import type { Test } from 'supertest';
import { bearer, createTestApp, sampleScreens, signup, type Session, type TestApp } from './helpers/app';

describe('projects', () => {
  let ctx: TestApp;
  let user: Session;
  let other: Session;

  beforeAll(async () => {
    ctx = await createTestApp();
    user = await signup(ctx);
    other = await signup(ctx);
  });
  afterAll(() => ctx.close());

  const create = async (session: Session, body: Record<string, unknown> = { name: 'Untitled' }) =>
    (await ctx.http().post('/api/projects').set(...bearer(session)).send(body).expect(201)).body;

  describe('create and read', () => {
    it('creates a blank project with one Home screen', async () => {
      const p = await create(user, { name: '  My App  ' });
      expect(p).toMatchObject({ name: 'My App', description: '', schemaVersion: 1, revision: 0, screenCount: 1 });
      expect(p.screens).toEqual([
        { id: 'screen-home', name: 'Home', root: { id: 'root', type: 'View', props: {}, style: { flex: 1 }, children: [] } },
      ]);
    });

    it('creates a project from supplied screens', async () => {
      const p = await create(user, { name: 'From data', description: 'desc', screens: sampleScreens() });
      expect(p.description).toBe('desc');
      expect(p.screens[0].root.children).toHaveLength(2);
    });

    it('keeps empty props/style objects when reading back', async () => {
      const p = await create(user, { name: 'Empty objects', screens: sampleScreens() });
      const read = (await ctx.http().get(`/api/projects/${p.id}`).set(...bearer(user)).expect(200)).body;
      const cta = read.screens[0].root.children[1];
      expect(cta.style).toEqual({});
      expect(read.screens[0].root.props).toEqual({});
    });

    it('rejects bad input', async () => {
      await ctx.http().post('/api/projects').set(...bearer(user)).send({}).expect(400);
      await ctx.http().post('/api/projects').set(...bearer(user)).send({ name: '' }).expect(400);
      await ctx.http().post('/api/projects').set(...bearer(user)).send({ name: 'x'.repeat(101) }).expect(400);
      await ctx.http().post('/api/projects').set(...bearer(user)).send({ name: 'ok', ownerId: 'abc' }).expect(400);
    });

    it('rejects malformed ids with 400 and unknown ids with 404', async () => {
      await ctx.http().get('/api/projects/not-an-id').set(...bearer(user)).expect(400);
      await ctx.http().get('/api/projects/665f1c2e8a1b2c3d4e5f6a7b').set(...bearer(user)).expect(404);
    });
  });

  describe('ownership', () => {
    it("hides other users' projects behind a 404 for every operation", async () => {
      const mine = await create(user, { name: 'Private' });
      const id = mine.id;
      const as = (r: Test) => r.set(...bearer(other));
      await as(ctx.http().get(`/api/projects/${id}`)).expect(404);
      await as(ctx.http().patch(`/api/projects/${id}`)).send({ name: 'hijack' }).expect(404);
      await as(ctx.http().put(`/api/projects/${id}/data`)).send({ schemaVersion: 1, screens: sampleScreens() }).expect(404);
      await as(ctx.http().get(`/api/projects/${id}/data`)).expect(404);
      await as(ctx.http().post(`/api/projects/${id}/duplicate`)).send({}).expect(404);
      await as(ctx.http().post(`/api/projects/${id}/versions`)).send({}).expect(404);
      await as(ctx.http().delete(`/api/projects/${id}`)).expect(404);

      const list = await as(ctx.http().get('/api/projects')).expect(200);
      expect(list.body.items.find((p: { id: string }) => p.id === id)).toBeUndefined();
      // and it is untouched
      const still = await ctx.http().get(`/api/projects/${id}`).set(...bearer(user)).expect(200);
      expect(still.body.name).toBe('Private');
    });
  });

  describe('list', () => {
    let lister: Session;
    beforeAll(async () => {
      lister = await signup(ctx);
      for (const name of ['Banana', 'apple', 'Cherry', 'Apple Pie', 'Durian']) await create(lister, { name });
    });

    it('returns summaries without screens, newest first by default', async () => {
      const res = await ctx.http().get('/api/projects').set(...bearer(lister)).expect(200);
      expect(res.body).toMatchObject({ total: 5, page: 1, limit: 20, totalPages: 1 });
      expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(['Durian', 'Apple Pie', 'Cherry', 'apple', 'Banana']);
      expect(res.body.items[0]).not.toHaveProperty('screens');
      expect(res.body.items[0]).toMatchObject({ screenCount: 1, revision: 0 });
    });

    it('paginates', async () => {
      const first = await ctx.http().get('/api/projects?limit=2&page=1').set(...bearer(lister)).expect(200);
      const last = await ctx.http().get('/api/projects?limit=2&page=3').set(...bearer(lister)).expect(200);
      expect(first.body).toMatchObject({ total: 5, totalPages: 3 });
      expect(first.body.items).toHaveLength(2);
      expect(last.body.items.map((p: { name: string }) => p.name)).toEqual(['Banana']);
    });

    it('searches by name, case-insensitively, treating the text literally', async () => {
      const res = await ctx.http().get('/api/projects?search=APPLE&sort=name&order=asc').set(...bearer(lister)).expect(200);
      expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(['apple', 'Apple Pie']);
      const regex = await ctx.http().get('/api/projects?search=.*').set(...bearer(lister)).expect(200);
      expect(regex.body.total).toBe(0);
    });

    it('sorts by name ignoring case', async () => {
      const res = await ctx.http().get('/api/projects?sort=name&order=asc').set(...bearer(lister)).expect(200);
      expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(['apple', 'Apple Pie', 'Banana', 'Cherry', 'Durian']);
    });

    it('keeps name sorting right after a rename', async () => {
      const p = await create(lister, { name: 'zzz' });
      await ctx.http().patch(`/api/projects/${p.id}`).set(...bearer(lister)).send({ name: 'AAA first' }).expect(200);
      const res = await ctx.http().get('/api/projects?sort=name&order=asc&limit=1').set(...bearer(lister)).expect(200);
      expect(res.body.items[0].name).toBe('AAA first');
      await ctx.http().delete(`/api/projects/${p.id}`).set(...bearer(lister)).expect(204);
    });

    it('validates query parameters', async () => {
      await ctx.http().get('/api/projects?limit=1000').set(...bearer(lister)).expect(400);
      await ctx.http().get('/api/projects?page=0').set(...bearer(lister)).expect(400);
      await ctx.http().get('/api/projects?sort=owner').set(...bearer(lister)).expect(400);
    });
  });

  describe('metadata', () => {
    it('renames and describes', async () => {
      const p = await create(user);
      const res = await ctx.http().patch(`/api/projects/${p.id}`).set(...bearer(user)).send({ name: 'Renamed', description: 'Hello' }).expect(200);
      expect(res.body).toMatchObject({ name: 'Renamed', description: 'Hello', revision: 0 });
    });

    it('requires at least one field and a valid name', async () => {
      const p = await create(user);
      await ctx.http().patch(`/api/projects/${p.id}`).set(...bearer(user)).send({}).expect(400);
      await ctx.http().patch(`/api/projects/${p.id}`).set(...bearer(user)).send({ name: '' }).expect(400);
    });
  });

  describe('data (the editor save)', () => {
    it('saves, bumps the revision and updates screenCount', async () => {
      const p = await create(user);
      const saved = await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens: sampleScreens('v1'), revision: 0 }).expect(200);
      expect(saved.body.revision).toBe(1);
      const read = await ctx.http().get(`/api/projects/${p.id}/data`).set(...bearer(user)).expect(200);
      expect(read.body.screens[0].root.children[0].props.text).toBe('v1');
      const summary = await ctx.http().get('/api/projects').set(...bearer(user)).expect(200);
      expect(summary.body.items.find((i: { id: string }) => i.id === p.id)).toMatchObject({ revision: 1, screenCount: 1 });
    });

    it('detects conflicting saves with 409 and lets a reloaded client save', async () => {
      const p = await create(user);
      await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens: sampleScreens('A'), revision: 0 }).expect(200);
      await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens: sampleScreens('B'), revision: 0 }).expect(409);
      const after = await ctx.http().get(`/api/projects/${p.id}/data`).set(...bearer(user)).expect(200);
      expect(after.body.screens[0].root.children[0].props.text).toBe('A');
      await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens: sampleScreens('B'), revision: after.body.revision }).expect(200);
    });

    it('saves without a revision (last write wins)', async () => {
      const p = await create(user);
      await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens: sampleScreens() }).expect(200);
    });

    it('rejects malformed data and says where', async () => {
      const p = await create(user);
      const put = (body: Record<string, unknown>) => ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send(body);

      const dup = sampleScreens();
      (dup[0] as { root: { children: { id: string }[] } }).root.children[1]!.id = 'title';
      const res = await put({ schemaVersion: 1, screens: dup }).expect(400);
      expect(res.body.message).toBe('Invalid project data');
      expect(res.body.errors[0].message).toContain('duplicate id');

      await put({ schemaVersion: 1, screens: 'nope' }).expect(400);
      await put({ schemaVersion: 99, screens: sampleScreens() }).expect(400);
      await put({ schemaVersion: 1, screens: [{ id: 's', name: 'S', root: { id: 'r', type: 'bad type!', props: {}, style: {}, children: [] } }] }).expect(400);
      await put({ schemaVersion: 1, screens: [{ id: 's', name: 'S', root: { id: 'r', type: 'View', props: { $where: 'x' }, style: {}, children: [] } }] }).expect(400);
      await put({ schemaVersion: 1, screens: [{ id: 's', name: 'S', root: { id: 'r', type: 'View', props: {}, style: {} } }] }).expect(400);
    });

    it('leaves stored data untouched when a save is rejected', async () => {
      const p = await create(user, { name: 'Safe', screens: sampleScreens('keep me') });
      await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens: [{ nope: true }] }).expect(400);
      const read = await ctx.http().get(`/api/projects/${p.id}/data`).set(...bearer(user)).expect(200);
      expect(read.body.screens[0].root.children[0].props.text).toBe('keep me');
      expect(read.body.revision).toBe(0);
    });

    it('accepts large trees up to the body limit', async () => {
      const p = await create(user);
      const children = Array.from({ length: 1500 }, (_, i) => ({ id: `n${i}`, type: 'Text', props: { text: 'x'.repeat(200) }, style: {}, children: [] }));
      const screens = [{ id: 's', name: 'Big', root: { id: 'root', type: 'View', props: {}, style: {}, children } }];
      await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens }).expect(200);
    });
  });

  describe('duplicate and delete', () => {
    it('duplicates with a copied tree and a new id', async () => {
      const p = await create(user, { name: 'Original', screens: sampleScreens('orig') });
      const copy = (await ctx.http().post(`/api/projects/${p.id}/duplicate`).set(...bearer(user)).send({}).expect(201)).body;
      expect(copy.id).not.toBe(p.id);
      expect(copy).toMatchObject({ name: 'Original (copy)', revision: 0 });
      expect(copy.screens[0].root.children[0].props.text).toBe('orig');

      const named = await ctx.http().post(`/api/projects/${p.id}/duplicate`).set(...bearer(user)).send({ name: 'Fork' }).expect(201);
      expect(named.body.name).toBe('Fork');
    });

    it('deletes a project and its versions', async () => {
      const p = await create(user);
      await ctx.http().post(`/api/projects/${p.id}/versions`).set(...bearer(user)).send({ label: 'v' }).expect(201);
      await ctx.http().delete(`/api/projects/${p.id}`).set(...bearer(user)).expect(204);
      await ctx.http().get(`/api/projects/${p.id}`).set(...bearer(user)).expect(404);
      await ctx.http().delete(`/api/projects/${p.id}`).set(...bearer(user)).expect(404);
    });
  });

  describe('versions', () => {
    it('snapshots, lists, reads and restores (taking a safety snapshot first)', async () => {
      const p = await create(user, { name: 'Versioned', screens: sampleScreens('one') });
      const v1 = (await ctx.http().post(`/api/projects/${p.id}/versions`).set(...bearer(user)).send({ label: 'First' }).expect(201)).body;
      expect(v1).toMatchObject({ label: 'First', revision: 0 });
      expect(v1).not.toHaveProperty('screens');

      await ctx.http().put(`/api/projects/${p.id}/data`).set(...bearer(user)).send({ schemaVersion: 1, screens: sampleScreens('two') }).expect(200);

      const one = await ctx.http().get(`/api/projects/${p.id}/versions/${v1.id}`).set(...bearer(user)).expect(200);
      expect(one.body.screens[0].root.children[0].props.text).toBe('one');

      const restored = await ctx.http().post(`/api/projects/${p.id}/versions/${v1.id}/restore`).set(...bearer(user)).expect(200);
      expect(restored.body.screens[0].root.children[0].props.text).toBe('one');
      expect(restored.body.revision).toBe(2);

      const list = (await ctx.http().get(`/api/projects/${p.id}/versions`).set(...bearer(user)).expect(200)).body;
      expect(list.map((v: { label: string }) => v.label)).toEqual(['Before restore', 'First']);
      const backup = await ctx.http().get(`/api/projects/${p.id}/versions/${list[0].id}`).set(...bearer(user)).expect(200);
      expect(backup.body.screens[0].root.children[0].props.text).toBe('two');
    });

    it('deletes a snapshot, and 404s for unknown or foreign versions', async () => {
      const p = await create(user);
      const v = (await ctx.http().post(`/api/projects/${p.id}/versions`).set(...bearer(user)).send({}).expect(201)).body;
      await ctx.http().get(`/api/projects/${p.id}/versions/${v.id}`).set(...bearer(other)).expect(404);
      await ctx.http().delete(`/api/projects/${p.id}/versions/${v.id}`).set(...bearer(user)).expect(204);
      await ctx.http().get(`/api/projects/${p.id}/versions/${v.id}`).set(...bearer(user)).expect(404);
      await ctx.http().post(`/api/projects/${p.id}/versions/665f1c2e8a1b2c3d4e5f6a7b/restore`).set(...bearer(user)).expect(404);
    });

    it("can't read a version through a different project", async () => {
      const a = await create(user);
      const b = await create(user);
      const v = (await ctx.http().post(`/api/projects/${a.id}/versions`).set(...bearer(user)).send({}).expect(201)).body;
      await ctx.http().get(`/api/projects/${b.id}/versions/${v.id}`).set(...bearer(user)).expect(404);
    });
  });
});
