import { BadRequestException, Injectable } from '@nestjs/common';
import archiver from 'archiver';
import path from 'node:path';
import yauzl, { type Entry, type ZipFile } from 'yauzl';

const MAX_ARCHIVE_ENTRIES = 20_000;
const MAX_PACKAGE_JSON_BYTES = 1_048_576;
const MAX_LOG_BYTES = 1_048_576;

export interface ValidatedCliArchive {
  projectRoot: string;
}

interface ApkFile {
  filename: string;
  buffer: Buffer;
}

function openZip(buffer: Buffer): Promise<ZipFile> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(
      buffer,
      { lazyEntries: true, autoClose: false, decodeStrings: true, validateEntrySizes: true, strictFileNames: true },
      (error, zip) => {
        if (error || !zip) reject(error ?? new Error('Could not open ZIP archive'));
        else resolve(zip);
      },
    );
  });
}

function readEntry(zip: ZipFile, entry: Entry, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error || !stream) return reject(error ?? new Error('Could not read ZIP entry'));
      const chunks: Buffer[] = [];
      let total = 0;
      stream.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > maxBytes) {
          stream.destroy(new Error('ZIP entry is too large'));
          return;
        }
        chunks.push(chunk);
      });
      stream.on('error', reject);
      stream.on('end', () => resolve(Buffer.concat(chunks)));
    });
  });
}

function validateEntryName(entry: Entry): string {
  const name = entry.fileName;
  const segments = name.split('/');
  const mode = (entry.externalFileAttributes >>> 16) & 0xf000;
  if (
    !name ||
    name.includes('\\') ||
    name.includes('\0') ||
    path.posix.isAbsolute(name) ||
    /^[a-zA-Z]:/.test(name) ||
    segments.some((segment) => segment === '..' || segment === '.') ||
    mode === 0xa000
  ) {
    throw new BadRequestException('The project archive contains an unsafe path or link');
  }

  const lower = name.toLowerCase();
  if (
    segments.some((segment) => segment.toLowerCase() === 'node_modules' || segment.toLowerCase() === '.git') ||
    ['.npmrc', '.yarnrc.yml', '.netrc', '.git-credentials'].includes(path.posix.basename(lower)) ||
    /(^|\/)\.env(?:\.[^/]*)?$/.test(lower) ||
    /\.(?:jks|keystore|p12|pfx|pem|key)$/.test(lower)
  ) {
    throw new BadRequestException('Remove dependency folders and private credentials from the project archive');
  }
  return name.replace(/\/+$/, '');
}

function extractTextEntry(zip: ZipFile, entry: Entry): Promise<string> {
  if (entry.uncompressedSize > MAX_PACKAGE_JSON_BYTES) {
    return Promise.reject(new BadRequestException('The project package.json is too large'));
  }
  return readEntry(zip, entry, MAX_PACKAGE_JSON_BYTES).then((buffer) => buffer.toString('utf8'));
}

@Injectable()
export class ArchiveService {
  async validateReactNativeCliArchive(buffer: Buffer, maxUncompressedBytes: number): Promise<ValidatedCliArchive> {
    let zip: ZipFile;
    try {
      zip = await openZip(buffer);
    } catch {
      throw new BadRequestException('Upload a valid ZIP archive');
    }

    return new Promise((resolve, reject) => {
      const names = new Set<string>();
      const packageEntries: Array<{ name: string; entry: Entry }> = [];
      let totalUncompressed = 0;
      let entryCount = 0;
      let finished = false;
      const fail = (error: Error): void => {
        if (finished) return;
        finished = true;
        zip.close();
        reject(error);
      };

      zip.on('error', (error) => fail(new BadRequestException(`Invalid project ZIP: ${error.message}`)));
      zip.on('entry', (entry: Entry) => {
        try {
          const name = validateEntryName(entry);
          if (names.has(name)) throw new BadRequestException('The project archive contains duplicate paths');
          names.add(name);
          if (++entryCount > MAX_ARCHIVE_ENTRIES) throw new BadRequestException('The project archive has too many files');
          totalUncompressed += entry.uncompressedSize;
          if (totalUncompressed > maxUncompressedBytes) {
            throw new BadRequestException('The uncompressed project archive is too large');
          }
          if (name.endsWith('package.json') && !entry.fileName.endsWith('/')) {
            packageEntries.push({ name, entry });
          }
          zip.readEntry();
        } catch (error) {
          fail(error instanceof Error ? error : new Error('Invalid project archive'));
        }
      });
      zip.on('end', () => {
        void (async () => {
          try {
            const candidates: string[] = [];
            for (const { name, entry } of packageEntries) {
              const prefix = name.slice(0, -'package.json'.length);
              const requiredPaths = [
                `${prefix}android/gradlew`,
                `${prefix}android/settings.gradle`,
                `${prefix}android/settings.gradle.kts`,
                `${prefix}android/app/build.gradle`,
                `${prefix}android/app/build.gradle.kts`,
              ];
              const rootPaths = new Set(names);
              const hasGradle = rootPaths.has(requiredPaths[1]!) || rootPaths.has(requiredPaths[2]!);
              const hasAppBuild = rootPaths.has(requiredPaths[3]!) || rootPaths.has(requiredPaths[4]!);
              if (!rootPaths.has(requiredPaths[0]!) || !hasGradle || !hasAppBuild) continue;

              let packageJson: unknown;
              try {
                packageJson = JSON.parse(await extractTextEntry(zip, entry));
              } catch {
                throw new BadRequestException('The project archive contains an invalid package.json');
              }
              if (!packageJson || typeof packageJson !== 'object' || Array.isArray(packageJson)) continue;
              const manifest = packageJson as Record<string, unknown>;
              const dependencies = [manifest.dependencies, manifest.devDependencies]
                .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item));
              if (!dependencies.some((item) => typeof item['react-native'] === 'string')) continue;
              candidates.push(prefix.replace(/\/$/, ''));
            }

            if (candidates.length !== 1) {
              throw new BadRequestException(
                'The archive must contain exactly one React Native CLI project with package.json and an Android Gradle wrapper',
              );
            }
            finished = true;
            zip.close();
            resolve({ projectRoot: candidates[0]! });
          } catch (error) {
            fail(error instanceof Error ? error : new Error('Invalid project archive'));
          }
        })();
      });
      zip.readEntry();
    });
  }

  createEditorArchive(appSource: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const archive = archiver('zip', { zlib: { level: 9 } });
      const chunks: Buffer[] = [];
      archive.on('data', (chunk: Buffer) => chunks.push(chunk));
      archive.on('error', reject);
      archive.on('end', () => resolve(Buffer.concat(chunks)));
      archive.append(appSource, { name: 'App.tsx' });
      void archive.finalize().catch(reject);
    });
  }

  async extractApk(artifactZip: Buffer, maxApkBytes: number): Promise<ApkFile> {
    let zip: ZipFile;
    try {
      zip = await openZip(artifactZip);
    } catch {
      throw new Error('GitHub returned an invalid APK artifact archive');
    }

    return new Promise((resolve, reject) => {
      const apkEntries: Entry[] = [];
      let count = 0;
      let total = 0;
      let finished = false;
      const fail = (error: Error): void => {
        if (finished) return;
        finished = true;
        zip.close();
        reject(error);
      };
      zip.on('error', (error) => fail(new Error(`Invalid APK artifact archive: ${error.message}`)));
      zip.on('entry', (entry: Entry) => {
        try {
          validateEntryName(entry);
          if (++count > MAX_ARCHIVE_ENTRIES) throw new Error('APK artifact archive has too many files');
          total += entry.uncompressedSize;
          if (total > maxApkBytes + 100_000_000) throw new Error('APK artifact archive is too large');
          if (!entry.fileName.endsWith('/') && entry.fileName.toLowerCase().endsWith('.apk')) {
            apkEntries.push(entry);
          }
          zip.readEntry();
        } catch (error) {
          fail(error instanceof Error ? error : new Error('Invalid APK artifact archive'));
        }
      });
      zip.on('end', () => {
        void (async () => {
          try {
            if (apkEntries.length !== 1) throw new Error('The build artifact must contain exactly one APK');
            const entry = apkEntries[0]!;
            if (entry.uncompressedSize > maxApkBytes) throw new Error('The generated APK is too large');
            const apk = await readEntry(zip, entry, maxApkBytes);
            await this.validateApk(apk);
            finished = true;
            zip.close();
            resolve({ filename: path.posix.basename(entry.fileName), buffer: apk });
          } catch (error) {
            fail(error instanceof Error ? error : new Error('Invalid generated APK'));
          }
        })();
      });
      zip.readEntry();
    });
  }

  async extractLogs(logZip: Buffer): Promise<string> {
    let zip: ZipFile;
    try {
      zip = await openZip(logZip);
    } catch {
      throw new Error('GitHub returned an invalid workflow log archive');
    }

    return new Promise((resolve, reject) => {
      const entries: Entry[] = [];
      let total = 0;
      let finished = false;
      const fail = (error: Error): void => {
        if (finished) return;
        finished = true;
        zip.close();
        reject(error);
      };
      zip.on('error', (error) => fail(new Error(`Invalid workflow logs archive: ${error.message}`)));
      zip.on('entry', (entry: Entry) => {
        try {
          validateEntryName(entry);
          total += entry.uncompressedSize;
          if (total > MAX_LOG_BYTES) throw new Error('Workflow logs exceed the retrieval limit');
          if (!entry.fileName.endsWith('/') && entry.fileName.toLowerCase().endsWith('.txt')) entries.push(entry);
          zip.readEntry();
        } catch (error) {
          fail(error instanceof Error ? error : new Error('Invalid workflow logs archive'));
        }
      });
      zip.on('end', () => {
        void (async () => {
          try {
            const parts: string[] = [];
            for (const entry of entries) {
              parts.push(`--- ${path.posix.basename(entry.fileName)} ---`);
              parts.push((await readEntry(zip, entry, MAX_LOG_BYTES)).toString('utf8'));
            }
            finished = true;
            zip.close();
            resolve(parts.join('\n').slice(-MAX_LOG_BYTES));
          } catch (error) {
            fail(error instanceof Error ? error : new Error('Could not read workflow logs'));
          }
        })();
      });
      zip.readEntry();
    });
  }

  private async validateApk(buffer: Buffer): Promise<void> {
    let zip: ZipFile;
    try {
      zip = await openZip(buffer);
    } catch {
      throw new Error('The build artifact is not a valid APK archive');
    }
    return new Promise((resolve, reject) => {
      const files = new Set<string>();
      let finished = false;
      const fail = (error: Error): void => {
        if (finished) return;
        finished = true;
        zip.close();
        reject(error);
      };
      zip.on('error', (error) => fail(new Error(`Invalid APK: ${error.message}`)));
      zip.on('entry', (entry: Entry) => {
        try {
          validateEntryName(entry);
          files.add(entry.fileName);
          if (files.has('AndroidManifest.xml') && [...files].some((file) => /^classes(?:\d+)?\.dex$/.test(file))) {
            finished = true;
            zip.close();
            resolve();
            return;
          }
          zip.readEntry();
        } catch (error) {
          fail(error instanceof Error ? error : new Error('Invalid APK'));
        }
      });
      zip.on('end', () => {
        if (!finished) fail(new Error('APK is missing AndroidManifest.xml or classes.dex'));
      });
      zip.readEntry();
    });
  }
}
