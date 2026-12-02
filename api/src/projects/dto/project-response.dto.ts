import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProjectResponseDto {
  @ApiProperty({ example: '665f1c2e8a1b2c3d4e5f6a7b' })
  _id: string;

  @ApiProperty({ example: 'My App' })
  name: string;

  @ApiProperty({ example: 1 })
  schemaVersion: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Omitted in the list endpoint',
  })
  tree?: Record<string, unknown>;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class DeleteProjectResponseDto {
  @ApiProperty({ example: true })
  deleted: boolean;
}
