import { randomBytes } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import request from 'supertest';

export interface TestApp {
  app: NestExpressApplication;
  http: () => ReturnType<typeof request>;
  close: () => Promise<void>;
}

/**
 * Boots the real app against its own throw-away database
 * (set TEST_MONGODB_URI to point at a different MongoDB server).
 *
 * The app reads its configuration when AppModule is first imported, so that import happens here,
 * after the variables are set. Jest gives every test file a fresh module registry, so a file that
 * needs different settings (limits, rate limiting) calls this once with its own overrides.
 */
export async function createTestApp(overrides: Record<string, string> = {}): Promise<TestApp> {
  const dbName = `dhoop_test_${randomBytes(6).toString('hex')}`;
  const base = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
  const env: Record<string, string> = {
    NODE_ENV: 'test',
    MONGODB_URI: `${base}/${dbName}`,
    JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-123',
    BCRYPT_ROUNDS: '4',
    THROTTLE_DISABLED: 'true',
    SWAGGER_ENABLED: 'false',
    ...overrides,
  };

  // Config is read while the app is built, so set the variables just for that moment.
  const previous = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  const { AppModule } = await import('../../src/app.module');
  const { configureApp } = await import('../../src/app.setup');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
  configureApp(app);
  await app.init();
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  return {
    app,
    http: () => request(app.getHttpServer()),
    close: async () => {
      await app.get<Connection>(getConnectionToken()).dropDatabase();
      await app.close();
    },
  };
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string };
}

let counter = 0;

/** Signs up a fresh user and returns their session. */
export async function signup(ctx: TestApp, overrides: { email?: string; password?: string; name?: string } = {}): Promise<Session & { password: string }> {
  const password = overrides.password ?? 'correct horse battery';
  const res = await ctx
    .http()
    .post('/api/auth/signup')
    .send({
      name: overrides.name ?? 'Test User',
      email: overrides.email ?? `user${++counter}-${randomBytes(3).toString('hex')}@example.com`,
      password,
    })
    .expect(201);
  return { ...(res.body as Session), password };
}

export const bearer = (session: Pick<Session, 'accessToken'>): [string, string] => ['Authorization', `Bearer ${session.accessToken}`];

/** A small valid project tree. */
export function sampleScreens(title = 'Hello'): Record<string, unknown>[] {
  return [
    {
      id: 'screen-home',
      name: 'Home',
      root: {
        id: 'root',
        type: 'View',
        props: {},
        style: { flex: 1, padding: 24 },
        children: [
          { id: 'title', type: 'Text', props: { text: title }, style: { fontSize: 28 }, children: [] },
          { id: 'cta', type: 'Button', props: { title: 'Go' }, style: {}, children: [] },
        ],
      },
    },
  ];
}
