import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, Types } from 'mongoose';

/** Only a SHA-256 hash of the refresh token is stored, never the token itself. */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'refresh_tokens' })
export class RefreshToken {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, unique: true })
  tokenHash!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  /** Set when the token was traded in for a new pair (rotation). Replaying it signals theft. */
  @Prop({ type: Date, default: null })
  usedAt!: Date | null;

  /** Set by logout, logout-all, password change or theft detection. */
  @Prop({ type: Date, default: null })
  revokedAt!: Date | null;

  createdAt!: Date;
}

export type RefreshTokenDocument = HydratedDocument<RefreshToken>;
export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);
// MongoDB removes expired documents on its own.
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
