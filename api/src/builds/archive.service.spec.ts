import archiver from 'archiver';
import { ArchiveService } from './archive.service';

async function zip(files: Record<string, string>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const archive = archiver('zip', { zlib: { level: 1 } });
    const chunks: Buffer[] = [];
    archive.on('data', (chunk: Buffer) => chunks.push(chunk));
    archive.on('error', reject);
    archive.on('end', () => resolve(Buffer.concat(chunks)));
    for (const [name, content] of Object.entries(files)) archive.append(content, { name });
    void archive.finalize().catch(reject);
  });
}

describe('ArchiveService', () => {
  const service = new ArchiveService();

  it('accepts one complete React Native CLI Android project', async () => {
    const archive = await zip({
      'mobile/package.json': JSON.stringify({ dependencies: { 'react-native': '0.76.9' } }),
      'mobile/android/gradlew': '#!/bin/sh',
      'mobile/android/settings.gradle': 'rootProject.name = "mobile"',
      'mobile/android/app/build.gradle': 'android {}',
    });

    await expect(service.validateReactNativeCliArchive(archive, 10_000)).resolves.toEqual({
      projectRoot: 'mobile',
    });
  });

  it('rejects a project missing the React Native dependency', async () => {
    const archive = await zip({
      'package.json': JSON.stringify({ dependencies: { react: '18.0.0' } }),
      'android/gradlew': '#!/bin/sh',
      'android/settings.gradle': 'rootProject.name = "mobile"',
      'android/app/build.gradle': 'android {}',
    });

    await expect(service.validateReactNativeCliArchive(archive, 10_000)).rejects.toThrow(
      'exactly one React Native CLI project',
    );
  });

  it('creates a multi-file project ZIP archive with createProjectArchive', async () => {
    const buffer = await service.createProjectArchive({
      'App.tsx': 'export default function App() { return null; }\n',
      'package.json': '{"name":"demo"}\n',
      'src/screens/HomeScreen.tsx': 'export function HomeScreen() { return null; }\n',
    });

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);
    // ZIP magic header PK\x03\x04
    expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK');
  });
});
