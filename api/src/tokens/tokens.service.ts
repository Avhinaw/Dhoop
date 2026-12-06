import { createHash, randomBytes } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import type { JwtPayload } from '../common/types/authenticated-request';
import { RefreshToken } from './schemas/refresh-token.schema';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

@Injectable()
export class TokensService {
  private readonly accessTtl: number;
  private readonly refreshTtlMs: number;

  constructor(
    @InjectModel(RefreshToken.name) private readonly refreshTokens: Model<RefreshToken>,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.accessTtl = config.getOrThrow<number>('ACCESS_TOKEN_TTL_SECONDS');
    this.refreshTtlMs = config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS') * 24 * 60 * 60 * 1000;
  }

  /** A short-lived signed access token plus an opaque, revocable refresh token. */
  async issue(user: { id: string; email: string }): Promise<TokenPair> {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: this.accessTtl });

    const refreshToken = randomBytes(48).toString('base64url');
    await this.refreshTokens.create({
      userId: new Types.ObjectId(user.id),
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + this.refreshTtlMs),
    });
    return { accessToken, refreshToken, expiresIn: this.accessTtl };
  }

  /**
   * Spends a refresh token (each one works once) and returns its user id.
   * Presenting a token that was already traded in means it may have leaked, so every session
   * of that user is revoked. A token revoked by logout or a password change is simply rejected.
   */
  async consume(refreshToken: string): Promise<string> {
    const tokenHash = sha256(refreshToken);
    const now = new Date();
    const spent = await this.refreshTokens
      .findOneAndUpdate(
        { tokenHash, usedAt: null, revokedAt: null, expiresAt: { $gt: now } },
        { $set: { usedAt: now } },
      )
      .exec();
    if (spent) return spent.userId.toString();

    const existing = await this.refreshTokens.findOne({ tokenHash }).exec();
    if (existing?.usedAt) await this.revokeAllForUser(existing.userId.toString());
    throw new UnauthorizedException('Invalid or expired refresh token');
  }

  /** Revokes one refresh token. Unknown or already-revoked tokens are ignored. */
  async revoke(refreshToken: string): Promise<void> {
    await this.refreshTokens
      .updateOne({ tokenHash: sha256(refreshToken), revokedAt: null }, { $set: { revokedAt: new Date() } })
      .exec();
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokens
      .updateMany({ userId: new Types.ObjectId(userId), revokedAt: null }, { $set: { revokedAt: new Date() } })
      .exec();
  }

  async deleteAllForUser(userId: string): Promise<void> {
    await this.refreshTokens.deleteMany({ userId: new Types.ObjectId(userId) }).exec();
  }
}
