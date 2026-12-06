import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class SaveProjectDataDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  schemaVersion: number;

  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    description: 'The complete list of screens (replaces what is stored).',
  })
  @IsArray()
  screens: unknown[];

  @ApiPropertyOptional({
    example: 3,
    description: 'The revision this edit was based on. If someone saved since, the request fails with 409.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  revision?: number;

  @ApiPropertyOptional({ enum: ['light', 'dark'] })
  @IsOptional()
  @IsIn(['light', 'dark'])
  theme?: 'light' | 'dark';

  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } })
  @IsOptional()
  @IsArray()
  apiRequests?: unknown[];
}
