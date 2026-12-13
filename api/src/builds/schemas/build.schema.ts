import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, Types } from 'mongoose';

export const BUILD_STATUSES = [
  'queued',
  'dispatching',
  'in_progress',
  'succeeded',
  'failed',
  'cancelled',
  'timed_out',
] as const;

export type BuildStatus = (typeof BUILD_STATUSES)[number];
export type BuildSourceMode = 'upload' | 'editor';

@Schema({ timestamps: true, collection: 'builds' })
export class Build {
  @Prop({ required: true })
  buildId!: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Project', required: true, index: true })
  projectId!: Types.ObjectId;

  @Prop({ type: String, enum: ['upload', 'editor'], required: true })
  sourceMode!: BuildSourceMode;

  @Prop({ required: true })
  appName!: string;

  @Prop({ required: true })
  packageName!: string;

  @Prop({ required: true })
  versionName!: string;

  @Prop({ required: true })
  versionCode!: number;

  @Prop({ type: String, enum: ['debug', 'release'], required: true })
  buildType!: 'debug' | 'release';

  @Prop({ type: String, enum: ['android', 'ios', 'web'], default: 'android' })
  platform!: 'android' | 'ios' | 'web';

  @Prop({ type: String, enum: ['apk', 'aab', 'ipa', 'web'], default: 'apk' })
  artifactFormat!: 'apk' | 'aab' | 'ipa' | 'web';

  @Prop({ type: String, enum: BUILD_STATUSES, default: 'queued', index: true })
  status!: BuildStatus;

  @Prop({ default: 'queued' })
  stage!: string;

  @Prop({ default: '' })
  errorInfo!: string;

  @Prop({ type: Types.ObjectId })
  sourceFileId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  artifactFileId?: Types.ObjectId;

  @Prop()
  artifactFilename?: string;

  @Prop()
  githubRunId?: number;

  @Prop()
  githubArtifactId?: number;

  @Prop()
  githubArtifactName?: string;

  @Prop()
  artifactWaitStartedAt?: Date;

  @Prop()
  dispatchStartedAt?: Date;

  @Prop()
  sourceDownloadedAt?: Date;

  @Prop()
  sourceClaimedAt?: Date;

  @Prop()
  artifactDownloadedAt?: Date;

  @Prop()
  completedAt?: Date;

  @Prop()
  sourceExpiresAt?: Date;

  @Prop()
  artifactExpiresAt?: Date;

  @Prop()
  historyExpiresAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  activeUserId?: Types.ObjectId;

  @Prop()
  globalSlot?: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export type BuildDocument = HydratedDocument<Build>;
export const BuildSchema = SchemaFactory.createForClass(Build);

BuildSchema.index({ buildId: 1 }, { unique: true });
BuildSchema.index({ activeUserId: 1 }, { unique: true, sparse: true });
BuildSchema.index({ globalSlot: 1 }, { unique: true, sparse: true });
BuildSchema.index({ userId: 1, createdAt: -1 });
BuildSchema.index({ status: 1, createdAt: 1 });
