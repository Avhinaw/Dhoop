import archiver from 'archiver';

/** Packs a map of relative POSIX paths to UTF-8 contents into a ZIP buffer. */
export function zipFiles(files: Record<string, string>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const archive = archiver('zip', { zlib: { level: 9 } });
    const chunks: Buffer[] = [];
    archive.on('data', (chunk: Buffer) => chunks.push(chunk));
    archive.on('error', reject);
    archive.on('end', () => resolve(Buffer.concat(chunks)));
    for (const [name, content] of Object.entries(files)) {
      const base64Image = /^data:image\/[a-zA-Z0-9+.-]+;base64,([A-Za-z0-9+/=]+)$/.exec(content);
      archive.append(base64Image ? Buffer.from(base64Image[1]!, 'base64') : content, { name });
    }
    void archive.finalize().catch(reject);
  });
}
