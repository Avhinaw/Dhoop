import { createTestApp } from './helpers/app';

describe('rate limiting', () => {
  it('throttles repeated login attempts', async () => {
    const limited = await createTestApp({ THROTTLE_DISABLED: 'false' });
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 12; i++) {
        const res = await limited.http().post('/api/auth/login').send({ email: 'someone@example.com', password: 'whatever123' });
        statuses.push(res.status);
      }
      expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
      expect(statuses.slice(10)).toEqual([429, 429]);
    } finally {
      await limited.close();
    }
  });
});
