import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, Types } from 'mongoose';

// `minimize: false` keeps empty objects like `props: {}` and `style: {}` instead of dropping them.
@Schema({ timestamps: true, collection: 'projects', minimize: false })
export class Project {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerId!: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 100 })
  name!: string;

  /** Lower-cased name, so sorting by name ignores case without needing collations. */
  @Prop({ required: true })
  nameKey!: string;

  @Prop({ default: '', trim: true, maxlength: 500 })
  description!: string;

  @Prop({ required: true, default: 1 })
  schemaVersion!: number;

  /** Counts data saves; clients send it back to detect that someone else saved first. */
  @Prop({ required: true, default: 0 })
  revision!: number;

  /** Kept in step with `screens` so the project list doesn't have to load the trees. */
  @Prop({ required: true, default: 0 })
  screenCount!: number;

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

  @Prop({ type: [Object], default: [] })
  components!: Record<string, unknown>[];

  @Prop({ type: [Object], default: [] })
  connectors!: Record<string, unknown>[];

  /** Server-only API secrets; never returned in project DTOs or exported code. */
  @Prop({ type: Object, default: {} })
  secrets!: Record<string, string>;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ProjectDocument = HydratedDocument<Project>;
export const ProjectSchema = SchemaFactory.createForClass(Project);
ProjectSchema.index({ ownerId: 1, updatedAt: -1 });
ProjectSchema.index({ ownerId: 1, nameKey: 1 });
