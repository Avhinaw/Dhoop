import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdateProjectDto {
  @ApiPropertyOptional({ example: 'Renamed App', maxLength: 100 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Tree format version' })
  @IsOptional()
  @IsInt()
  @Min(1)
  schemaVersion?: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'JSON component tree (replaces the existing tree)',
  })
  @IsOptional()
  @IsObject()
  tree?: Record<string, unknown>;
}
