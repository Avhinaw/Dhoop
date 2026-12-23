import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AiFlowService } from './ai-flow.service';
import { AiService } from './ai.service';
import { AiFlowRequestDto, AiFlowResponseDto } from './dto/ai-flow.dto';
import {
  AiGenerateRequestDto,
  AiGenerateResponseDto,
  AiStatusResponseDto,
} from './dto/ai-generate.dto';

@ApiTags('ai')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@Controller('ai')
export class AiController {
  constructor(
    private readonly ai: AiService,
    private readonly aiFlow: AiFlowService,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Check whether the AI assistant is configured and which model is active' })
  @ApiOkResponse({ type: AiStatusResponseDto })
  status(): AiStatusResponseDto {
    return this.ai.getStatus();
  }

  @Post('generate')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate a component tree or edit operations from a natural language prompt' })
  @ApiOkResponse({ type: AiGenerateResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid request payload' })
  @ApiTooManyRequestsResponse({ description: 'AI rate limit exceeded' })
  @ApiServiceUnavailableResponse({ description: 'AI assistant is not configured (missing GEMINI_API_KEY)' })
  @ApiBadGatewayResponse({ description: 'Upstream AI provider failed or returned invalid schema output' })
  generate(@Body() dto: AiGenerateRequestDto): Promise<AiGenerateResponseDto> {
    return this.ai.generate(dto);
  }

  @Post('flow')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate or update a visual logic flow graph from a natural language prompt' })
  @ApiOkResponse({ type: AiFlowResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid request payload' })
  @ApiTooManyRequestsResponse({ description: 'AI rate limit exceeded' })
  @ApiServiceUnavailableResponse({ description: 'AI assistant is not configured (missing GEMINI_API_KEY)' })
  @ApiBadGatewayResponse({ description: 'Upstream AI provider failed or returned invalid flow output' })
  generateFlow(@Body() dto: AiFlowRequestDto): Promise<AiFlowResponseDto> {
    return this.aiFlow.generateFlow(dto);
  }
}
