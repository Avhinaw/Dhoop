import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, Types } from 'mongoose';

/** A saved snapshot of a project's data that can be restored later. */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'project_versions', minimize: false })
export class ProjectVersion {
  @Prop({ type: Types.ObjectId, ref: 'Project', required: true })
  projectId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerId!: Types.ObjectId;

  @Prop({ default: '', trim: true, maxlength: 100 })
  label!: string;

  /** The project's revision when the snapshot was taken. */
  @Prop({ required: true })
  revision!: number;

  @Prop({ required: true })
  schemaVersion!: number;

  @Prop({ type: [Object], default: [] })
  screens!: Record<string, unknown>[];

  @Prop({ type: String, enum: ['light', 'dark'], default: 'light' })
  theme!: 'light' | 'dark';

  @Prop({ type: [Object], default: [] })
  apiRequests!: Record<string, unknown>[];

  @Prop({ type: Object, default: {} })
  metadata!: Record<string, unknown>;

  @Prop({ type: Object, default: {} })
  designTokens!: Record<string, unknown>;

  @Prop({ type: [Object], default: [] })
  variables!: Record<string, unknown>[];

  @Prop({ type: Object, default: {} })
  navigation!: Record<string, unknown>;

  @Prop({ type: [Object], default: [] })
  assets!: Record<string, unknown>[];

  @Prop({ type: Object, default: {} })
  customCode!: Record<string, unknown>;

  createdAt!: Date;
}

export type ProjectVersionDocument = HydratedDocument<ProjectVersion>;
export const ProjectVersionSchema = SchemaFactory.createForClass(ProjectVersion);
ProjectVersionSchema.index({ projectId: 1, createdAt: -1 });
