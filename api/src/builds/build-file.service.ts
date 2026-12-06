import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { GridFSBucket, ObjectId } from 'mongodb';
import type { Response } from 'express';
import type { Connection } from 'mongoose';
import { Readable } from 'node:stream';

@Injectable()
export class BuildFileService {
  private readonly logger = new Logger(BuildFileService.name);
  private readonly bucket: GridFSBucket;

  constructor(@InjectConnection() connection: Connection) {
    if (!connection.db) throw new Error('MongoDB is not ready for build file storage');
    this.bucket = new GridFSBucket(connection.db, { bucketName: 'buildFiles' });
  }

  async store(buffer: Buffer, filename: string, metadata: Record<string, unknown>): Promise<ObjectId> {
    const upload = this.bucket.openUploadStream(filename, { metadata });
    return new Promise((resolve, reject) => {
      upload.once('error', reject);
      upload.once('finish', () => resolve(upload.id as ObjectId));
      Readable.from([buffer]).pipe(upload);
    });
  }

  async read(id: ObjectId, maxBytes: number): Promise<Buffer> {
    const stream = this.bucket.openDownloadStream(id);
    const chunks: Buffer[] = [];
    let total = 0;
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > maxBytes) {
          stream.destroy(new Error('Stored build file exceeds its configured size limit'));
          return;
        }
        chunks.push(chunk);
      });
      stream.once('error', reject);
      stream.once('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  streamToResponse(
    id: ObjectId,
    filename: string,
    response: Response,
    deleteAfterResponse = false,
    contentType = 'application/octet-stream',
    onFinish?: () => Promise<void>,
  ): void {
    const stream = this.bucket.openDownloadStream(id);
    response.setHeader('Content-Type', contentType);
    response.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/["\\\r\n]/g, '_')}"`);
    stream.once('error', (error) => {
      this.logger.error('Build file streaming failed', error.stack);
      if (!response.headersSent) response.status(500);
      response.destroy(error);
    });
    response.once('finish', () => {
      if (onFinish) {
        void onFinish().catch((error: unknown) => {
          this.logger.error('Build file completion callback failed', error instanceof Error ? error.stack : undefined);
        });
        return;
      }
      if (deleteAfterResponse) {
        void this.delete(id).catch((error: unknown) => {
          this.logger.error('Could not remove a downloaded build file', error instanceof Error ? error.stack : undefined);
        });
      }
    });
    stream.pipe(response);
  }

  async delete(id: ObjectId): Promise<void> {
    try {
      await this.bucket.delete(id);
    } catch (error) {
      if (error instanceof Error && error.message.includes('FileNotFound')) return;
      throw new InternalServerErrorException('Could not delete temporary build file');
    }
  }
}
