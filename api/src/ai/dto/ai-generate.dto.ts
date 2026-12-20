import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export type AiMode = 'generate' | 'edit' | 'app';

export class AiMessageDto {
  @ApiProperty({ enum: ['user', 'assistant'] })
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  content!: string;
}

export class AiGenerateRequestDto {
  @ApiProperty({
    description: 'Natural language instruction describing the component, layout, or edit to perform',
    example: 'Create a modern login card with email, password inputs, and a primary sign in button',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  prompt!: string;

  @ApiPropertyOptional({ enum: ['generate', 'edit', 'app'], default: 'generate' })
  @IsOptional()
  @IsIn(['generate', 'edit', 'app'])
  mode?: AiMode = 'generate';

  @ApiPropertyOptional({ description: 'Optional app theme object (colors, spacing, radius, etc.)' })
  @IsOptional()
  @IsObject()
  theme?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Active screen name for context' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  screenName?: string;

  @ApiPropertyOptional({ type: [String], description: 'Existing screen IDs in the project for navigateTo wiring' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  screenIds?: string[];

  @ApiPropertyOptional({ description: 'Currently selected node JSON (required/helpful in edit mode)' })
  @IsOptional()
  @IsObject()
  selectedNode?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Currently selected node ID (so "this" is unambiguous in full-screen edits)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  selectedNodeId?: string;

  @ApiPropertyOptional({ description: 'Full active screen root node JSON for full-screen awareness' })
  @IsOptional()
  @IsObject()
  screenRoot?: Record<string, unknown>;

  @ApiPropertyOptional({ type: [Object], description: 'Project variables for logic wiring (setVariable, conditions, etc.)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  variables?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ type: [Object], description: 'Project API requests for apiRequest logic actions' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  apiRequests?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ description: 'Type of the parent container where a generated node will be inserted' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  parentNodeType?: string;

  @ApiPropertyOptional({ description: 'Optional persistent app context (app info, theme, brand, rules) sent with every message' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  appContext?: string;

  @ApiPropertyOptional({ type: [AiMessageDto], description: 'Recent conversation turns (max 10)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AiMessageDto)
  history?: AiMessageDto[];
}

export class AiPatchOperationDto {
  @ApiProperty({ enum: ['updateProps', 'updateStyle', 'addNode', 'removeNode', 'moveNode', 'replaceNode', 'updateLogic'] })
  type!: 'updateProps' | 'updateStyle' | 'addNode' | 'removeNode' | 'moveNode' | 'replaceNode' | 'updateLogic';

  @ApiProperty({ description: 'Target node ID (or parent node ID for addNode)' })
  targetId!: string;

  @ApiPropertyOptional({ description: 'Props or style patch object for updateProps / updateStyle' })
  patch?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Full validated Node object for addNode / replaceNode' })
  node?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Optional 0-based child index for addNode or moveNode' })
  @IsOptional()
  @IsInt()
  @Min(0)
  index?: number;

  @ApiPropertyOptional({ description: 'Target parent container ID for moveNode (defaults to current parent)' })
  @IsOptional()
  @IsString()
  newParentId?: string;

  @ApiPropertyOptional({ type: [Object], description: 'Logic actions array for updateLogic' })
  @IsOptional()
  @IsArray()
  actions?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ type: [Object], description: 'Conditional behaviors array for updateLogic' })
  @IsOptional()
  @IsArray()
  conditionalBehaviors?: Array<Record<string, unknown>>;
}

export class AiGenerateResponseDto {
  @ApiProperty({ enum: ['generate', 'edit', 'app'] })
  mode!: AiMode;

  @ApiProperty({ description: 'Short human-readable summary of what the AI generated or changed' })
  summary!: string;

  @ApiPropertyOptional({ description: 'Validated @dhoop/schema Node tree (present when mode is generate)' })
  node?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Validated multi-screen array (present when mode is app)' })
  screens?: Array<{ id: string; name: string; root: Record<string, unknown> }>;

  @ApiPropertyOptional({ type: [AiPatchOperationDto], description: 'Validated edit operations (present when mode is edit)' })
  operations?: AiPatchOperationDto[];

  @ApiProperty({ description: 'Model identifier used to generate the response' })
  model!: string;
}

export class AiStatusResponseDto {
  @ApiProperty()
  enabled!: boolean;

  @ApiProperty()
  model!: string;
}
