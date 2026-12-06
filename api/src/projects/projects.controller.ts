import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import type { AuthUser } from '../common/types/authenticated-request';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsDto } from './dto/list-projects.dto';
import { CreateVersionDto, DuplicateProjectDto } from './dto/project-names.dto';
import {
  ProjectDataDto,
  ProjectDto,
  ProjectListDto,
  VersionDto,
  VersionSummaryDto,
} from './dto/project.dto';
import { SaveProjectDataDto } from './dto/save-project-data.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('projects')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a project (a blank "Home" screen unless screens are given)' })
  @ApiCreatedResponse({ type: ProjectDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiForbiddenResponse({ description: 'Project limit reached' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectDto): Promise<ProjectDto> {
    return this.projects.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: "List the signed-in user's projects (summaries, no screens)" })
  @ApiOkResponse({ type: ProjectListDto })
  list(@CurrentUser() user: AuthUser, @Query() query: ListProjectsDto): Promise<ProjectListDto> {
    return this.projects.list(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a project with its screens' })
  @ApiOkResponse({ type: ProjectDto })
  @ApiNotFoundResponse({ description: 'Project not found' })
  get(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<ProjectDto> {
    return this.projects.get(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename or re-describe a project' })
  @ApiOkResponse({ type: ProjectDto })
  @ApiNotFoundResponse({ description: 'Project not found' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ): Promise<ProjectDto> {
    return this.projects.updateMeta(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a project and its versions' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Project not found' })
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.projects.remove(user.id, id);
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Copy a project' })
  @ApiCreatedResponse({ type: ProjectDto })
  @ApiNotFoundResponse({ description: 'Project not found' })
  duplicate(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: DuplicateProjectDto,
  ): Promise<ProjectDto> {
    return this.projects.duplicate(user.id, id, dto.name);
  }

  // ---- project data ----

  @Get(':id/data')
  @ApiOperation({ summary: "Get the project's editor data: schemaVersion, revision, screens, theme and API requests" })
  @ApiOkResponse({ type: ProjectDataDto })
  @ApiNotFoundResponse({ description: 'Project not found' })
  getData(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<ProjectDataDto> {
    return this.projects.getData(user.id, id);
  }

  @Put(':id/data')
  @ApiOperation({
    summary: 'Save the editor state: replaces screens, theme and API requests. Send `revision` to detect conflicting saves.',
  })
  @ApiOkResponse({ type: ProjectDataDto })
  @ApiBadRequestResponse({ description: 'The project data is malformed (see `errors`)' })
  @ApiNotFoundResponse({ description: 'Project not found' })
  @ApiConflictResponse({ description: 'The project changed since `revision`' })
  saveData(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SaveProjectDataDto,
  ): Promise<ProjectDataDto> {
    return this.projects.saveData(user.id, id, dto);
  }

  // ---- versions ----

  @Post(':id/versions')
  @ApiOperation({ summary: 'Save a snapshot of the current data' })
  @ApiCreatedResponse({ type: VersionSummaryDto })
  createVersion(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: CreateVersionDto,
  ): Promise<VersionSummaryDto> {
    return this.projects.createVersion(user.id, id, dto.label);
  }

  @Get(':id/versions')
  @ApiOperation({ summary: 'List snapshots, newest first' })
  @ApiOkResponse({ type: [VersionSummaryDto] })
  listVersions(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<VersionSummaryDto[]> {
    return this.projects.listVersions(user.id, id);
  }

  @Get(':id/versions/:versionId')
  @ApiOperation({ summary: 'Get one snapshot with its screens' })
  @ApiOkResponse({ type: VersionDto })
  @ApiNotFoundResponse({ description: 'Version not found' })
  getVersion(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('versionId', ParseObjectIdPipe) versionId: string,
  ): Promise<VersionDto> {
    return this.projects.getVersion(user.id, id, versionId);
  }

  @Post(':id/versions/:versionId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a snapshot (the current data is snapshotted first)' })
  @ApiOkResponse({ type: ProjectDto })
  @ApiNotFoundResponse({ description: 'Project or version not found' })
  restoreVersion(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('versionId', ParseObjectIdPipe) versionId: string,
  ): Promise<ProjectDto> {
    return this.projects.restoreVersion(user.id, id, versionId);
  }

  @Delete(':id/versions/:versionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a snapshot' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Version not found' })
  removeVersion(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('versionId', ParseObjectIdPipe) versionId: string,
  ): Promise<void> {
    return this.projects.removeVersion(user.id, id, versionId);
  }
}
