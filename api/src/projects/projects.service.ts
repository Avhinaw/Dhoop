import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { Project, ProjectDocument } from './project.schema';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
  ) {}

  create(dto: CreateProjectDto) {
    return this.projectModel.create(dto);
  }

  findAll() {
    // List view: skip the heavy tree field.
    return this.projectModel.find().select('-tree').sort({ updatedAt: -1 }).exec();
  }

  async findOne(id: string) {
    const project = isValidObjectId(id) ? await this.projectModel.findById(id).exec() : null;
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async update(id: string, dto: UpdateProjectDto) {
    const project = isValidObjectId(id)
      ? await this.projectModel.findByIdAndUpdate(id, dto, { new: true }).exec()
      : null;
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async remove(id: string) {
    const project = isValidObjectId(id)
      ? await this.projectModel.findByIdAndDelete(id).exec()
      : null;
    if (!project) throw new NotFoundException('Project not found');
    return { deleted: true };
  }
}
