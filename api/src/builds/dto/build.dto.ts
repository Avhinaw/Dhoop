import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { BuildSourceMode, BuildStatus } from '../schemas/build.schema';

export class BuildDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: '665f1c2e8a1b2c3d4e5f6a7b' })
  projectId: string;

  @ApiProperty({ enum: ['upload', 'editor'] })
  sourceMode: BuildSourceMode;

  @ApiProperty({ enum: ['queued', 'dispatching', 'in_progress', 'succeeded', 'failed', 'cancelled', 'timed_out'] })
  status: BuildStatus;

  @ApiProperty({ example: 'building' })
  stage: string;

  @ApiPropertyOptional({ example: 'Gradle returned a non-zero exit code' })
  errorInfo?: string;

  @ApiPropertyOptional({ example: 'app-release.apk' })
  artifactFilename?: string;

  @ApiProperty({ example: 1 })
  versionCode: number;

  @ApiProperty({ example: '1.0.0' })
  versionName: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  completedAt?: Date;
}
