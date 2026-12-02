import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ProjectDocument = HydratedDocument<Project>;

@Schema({ timestamps: true, minimize: false })
export class Project {
  @Prop({ required: true, trim: true })
  name: string;

  // Bump when the document tree format changes, so old projects can be migrated.
  @Prop({ default: 1 })
  schemaVersion: number;

  // The JSON component tree (screens, components, styles). Source of truth.
  @Prop({ type: Object, default: {} })
  tree: Record<string, unknown>;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);
