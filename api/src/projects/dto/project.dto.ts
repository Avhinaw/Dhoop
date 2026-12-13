import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const treeSchema = {
  type: 'array',
  items: { type: 'object', additionalProperties: true },
  description: 'Screens, each { id, name, root: Node }. Node is { id, type, props, style, children[] }.',
  example: [
    { id: 'screen-home', name: 'Home', root: { id: 'root', type: 'View', props: {}, style: { flex: 1 }, children: [] } },
  ],
} as const;

const foundationSchema = {
  type: 'object',
  additionalProperties: true,
} as const;

const foundationArraySchema = {
  type: 'array',
  items: { type: 'object', additionalProperties: true },
} as const;

export class ProjectSummaryDto {
  @ApiProperty({ example: '665f1c2e8a1b2c3d4e5f6a7b' }) id: string;
  @ApiProperty({ example: 'My App' }) name: string;
  @ApiProperty({ example: '' }) description: string;
  @ApiProperty({ example: 1 }) schemaVersion: number;
  @ApiProperty({ example: 3, description: 'Number of data saves so far' }) revision: number;
  @ApiProperty({ example: 2 }) screenCount: number;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}

export class ProjectDto extends ProjectSummaryDto {
  @ApiProperty(treeSchema) screens: Record<string, unknown>[];
  @ApiPropertyOptional({ enum: ['light', 'dark'] }) theme?: 'light' | 'dark';
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } }) apiRequests?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) metadata?: Record<string, unknown>;
  @ApiPropertyOptional(foundationSchema) designTokens?: Record<string, unknown>;
  @ApiPropertyOptional(foundationArraySchema) variables?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) navigation?: Record<string, unknown>;
  @ApiPropertyOptional(foundationArraySchema) assets?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) customCode?: Record<string, unknown>;
}

export class ProjectDataDto {
  @ApiProperty({ example: 1 }) schemaVersion: number;
  @ApiProperty({ example: 3 }) revision: number;
  @ApiProperty(treeSchema) screens: Record<string, unknown>[];
  @ApiPropertyOptional({ enum: ['light', 'dark'] }) theme?: 'light' | 'dark';
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } }) apiRequests?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) metadata?: Record<string, unknown>;
  @ApiPropertyOptional(foundationSchema) designTokens?: Record<string, unknown>;
  @ApiPropertyOptional(foundationArraySchema) variables?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) navigation?: Record<string, unknown>;
  @ApiPropertyOptional(foundationArraySchema) assets?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) customCode?: Record<string, unknown>;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}

export class ProjectListDto {
  @ApiProperty({ type: [ProjectSummaryDto] }) items: ProjectSummaryDto[];
  @ApiProperty({ example: 42 }) total: number;
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 20 }) limit: number;
  @ApiProperty({ example: 3 }) totalPages: number;
}

export class VersionSummaryDto {
  @ApiProperty({ example: '665f1c2e8a1b2c3d4e5f6a7c' }) id: string;
  @ApiProperty({ example: 'Before redesign' }) label: string;
  @ApiProperty({ example: 4 }) revision: number;
  @ApiProperty({ example: 1 }) schemaVersion: number;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
}

export class VersionDto extends VersionSummaryDto {
  @ApiProperty(treeSchema) screens: Record<string, unknown>[];
  @ApiPropertyOptional({ enum: ['light', 'dark'] }) theme?: 'light' | 'dark';
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } }) apiRequests?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) metadata?: Record<string, unknown>;
  @ApiPropertyOptional(foundationSchema) designTokens?: Record<string, unknown>;
  @ApiPropertyOptional(foundationArraySchema) variables?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) navigation?: Record<string, unknown>;
  @ApiPropertyOptional(foundationArraySchema) assets?: Record<string, unknown>[];
  @ApiPropertyOptional(foundationSchema) customCode?: Record<string, unknown>;
}

export class DeletedDto {
  @ApiPropertyOptional({ example: true }) deleted?: boolean;
}

export class ProjectExportDto {
  @ApiProperty({ example: 'my-app' }) slug: string;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } }) files: Record<string, string>;
}

export class ProjectSecretsDto {
  @ApiProperty({ type: [String], example: ['STRIPE_KEY', 'OPENAI_KEY'] }) keys: string[];
}

export class ProxyResponseDto {
  @ApiProperty() ok: boolean;
  @ApiProperty() status: number;
  @ApiProperty() statusText: string;
  @ApiProperty({ nullable: true }) data: unknown;
}
