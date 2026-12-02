import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'My App', maxLength: 100, description: 'Project name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { screens: [] },
    description: 'JSON component tree (screens, components, styles)',
  })
  @IsOptional()
  @IsObject()
  tree?: Record<string, unknown>;
}
