import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProjectsModule } from '../projects/projects.module';
import { ArchiveService } from './archive.service';
import { BuildFileService } from './build-file.service';
import { BuildsController } from './builds.controller';
import { BuildsService } from './builds.service';
import { GitHubOidcGuard } from './github-oidc.guard';
import { GitHubService } from './github.service';
import { Build, BuildSchema } from './schemas/build.schema';

@Module({
  imports: [ProjectsModule, MongooseModule.forFeature([{ name: Build.name, schema: BuildSchema }])],
  controllers: [BuildsController],
  providers: [BuildsService, BuildFileService, ArchiveService, GitHubService, GitHubOidcGuard],
  exports: [BuildsService],
})
export class BuildsModule {}
