import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../common/types/authenticated-request';
import { BuildDto } from './dto/build.dto';
import { CreateBuildDto } from './dto/create-build.dto';
import { BuildsService } from './builds.service';
import { GitHubOidcGuard, type GitHubOidcClaims } from './github-oidc.guard';

interface GitHubOidcRequest extends Request {
  githubOidc?: GitHubOidcClaims;
}

@ApiTags('builds')
@Controller('builds')
export class BuildsController {
  constructor(private readonly builds: BuildsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary: 'Queue an Android APK build from an uploaded React Native CLI ZIP or the saved editor project',
  })
  @ApiAcceptedResponse({ type: BuildDto })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @UseInterceptors(
    FileInterceptor('sourceArchive', {
      storage: memoryStorage(),
      limits: { fileSize: 52_428_800, files: 1 },
    }),
  )
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBuildDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<BuildDto> {
    return this.builds.create(user, dto, file);
  }

  @Get()
  @ApiBearerAuth()
  @ApiOkResponse({ type: [BuildDto] })
  @ApiOperation({ summary: "List the signed-in user's recent APK builds" })
  list(@CurrentUser() user: AuthUser): Promise<BuildDto[]> {
    return this.builds.list(user.id);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOkResponse({ type: BuildDto })
  @ApiNotFoundResponse({ description: 'Build not found' })
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<BuildDto> {
    return this.builds.get(user.id, id);
  }

  @Get(':id/logs')
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Sanitized text output from the GitHub Actions run' })
  @ApiNotFoundResponse({ description: 'Build not found' })
  getLogs(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<string> {
    return this.builds.getLogs(user.id, id);
  }

  @Get(':id/download')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Download the APK for a successful owned build' })
  @ApiNotFoundResponse({ description: 'Build or APK not found' })
  download(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ): Promise<void> {
    return this.builds.download(user.id, id, response);
  }

  @Get(':id/source')
  @Public()
  @UseGuards(GitHubOidcGuard)
  @ApiOperation({ summary: 'One-time source transfer for the configured GitHub Actions workflow' })
  @ApiOkResponse({ description: 'Short-lived ZIP source archive' })
  source(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: GitHubOidcRequest,
    @Res() response: Response,
  ): Promise<void> {
    const claims = request.githubOidc;
    if (!claims) throw new Error('OIDC guard did not attach GitHub identity claims');
    return this.builds.streamSource(id, claims, response);
  }
}
