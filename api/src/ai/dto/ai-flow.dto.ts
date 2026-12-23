import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AiMessageDto } from './ai-generate.dto';

export class AiFlowElementDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  id!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  screenId!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  type!: string;

  @ApiProperty()
  @IsString()
  label!: string;
}

export class AiFlowBlockDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  id!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  kind!: string;

  @ApiProperty()
  @IsNumber()
  x!: number;

  @ApiProperty()
  @IsNumber()
  y!: number;

  @ApiProperty()
  @IsString()
  a!: string;

  @ApiProperty()
  @IsString()
  b!: string;
}

export class AiFlowWireDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  from!: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  port!: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  to!: string;
}

export class AiFlowGraphDto {
  @ApiProperty({ type: [AiFlowBlockDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AiFlowBlockDto)
  blocks!: AiFlowBlockDto[];

  @ApiProperty({ type: [AiFlowWireDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AiFlowWireDto)
  wires!: AiFlowWireDto[];
}

export class AiFlowRequestDto {
  @ApiProperty({
    description: 'Natural language instruction describing the logic flow to create or update',
    example: 'When the Login button is tapped, run the login API request; on success go to Home, on error show a toast',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  prompt!: string;

  @ApiPropertyOptional({ description: 'Current active flow graph to edit or extend' })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => AiFlowGraphDto)
  currentFlow?: AiFlowGraphDto;

  @ApiPropertyOptional({ description: 'Active flow name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  flowName?: string;

  @ApiPropertyOptional({ type: [Object], description: 'Screens in the project ({ id, name })' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  screens?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ type: [AiFlowElementDto], description: 'UI elements available for triggers and actions' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(300)
  @ValidateNested({ each: true })
  @Type(() => AiFlowElementDto)
  elements?: AiFlowElementDto[];

  @ApiPropertyOptional({ type: [Object], description: 'Project variables ({ id, name, type, initialValue })' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  variables?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ type: [Object], description: 'Project API requests ({ id, name, method, url })' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  apiRequests?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ type: [AiMessageDto], description: 'Recent conversation turns (max 10)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AiMessageDto)
  history?: AiMessageDto[];
}

export class AiFlowResponseDto {
  @ApiProperty()
  summary!: string;

  @ApiProperty({ type: AiFlowGraphDto })
  flow!: AiFlowGraphDto;

  @ApiProperty()
  model!: string;
}
