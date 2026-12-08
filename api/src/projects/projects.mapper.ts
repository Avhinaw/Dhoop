import type { Types } from 'mongoose';
import type { ProjectDataDto, ProjectDto, ProjectSummaryDto, VersionDto, VersionSummaryDto } from './dto/project.dto';
import type { Project } from './schemas/project.schema';
import type { ProjectVersion } from './schemas/project-version.schema';

/** Shapes returned by `.lean()` queries. */
export type ProjectLean = Project & { _id: Types.ObjectId };
export type VersionLean = ProjectVersion & { _id: Types.ObjectId };

export function toSummary(p: ProjectLean): ProjectSummaryDto {
  return {
    id: p._id.toString(),
    name: p.name,
    description: p.description,
    schemaVersion: p.schemaVersion,
    revision: p.revision,
    screenCount: p.screenCount,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function toProjectDto(p: ProjectLean): ProjectDto {
  return {
    ...toSummary(p), screens: p.screens, theme: p.theme, apiRequests: p.apiRequests,
    metadata: p.metadata, designTokens: p.designTokens, variables: p.variables,
    navigation: p.navigation, assets: p.assets, customCode: p.customCode,
  };
}

export function toDataDto(p: ProjectLean): ProjectDataDto {
  return {
    schemaVersion: p.schemaVersion,
    revision: p.revision,
    screens: p.screens,
    theme: p.theme,
    apiRequests: p.apiRequests,
    metadata: p.metadata,
    designTokens: p.designTokens,
    variables: p.variables,
    navigation: p.navigation,
    assets: p.assets,
    customCode: p.customCode,
    updatedAt: p.updatedAt,
  };
}

export function toVersionSummary(v: VersionLean): VersionSummaryDto {
  return {
    id: v._id.toString(),
    label: v.label,
    revision: v.revision,
    schemaVersion: v.schemaVersion,
    createdAt: v.createdAt,
  };
}

export function toVersionDto(v: VersionLean): VersionDto {
  return {
    ...toVersionSummary(v), screens: v.screens, theme: v.theme, apiRequests: v.apiRequests,
    metadata: v.metadata, designTokens: v.designTokens, variables: v.variables,
    navigation: v.navigation, assets: v.assets, customCode: v.customCode,
  };
}
