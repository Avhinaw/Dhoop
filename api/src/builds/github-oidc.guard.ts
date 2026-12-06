import {
  CanActivate,
  Injectable,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPublicKey, verify as verifySignature, type JsonWebKey } from 'node:crypto';
import type { Request } from 'express';

export interface GitHubOidcClaims {
  repository: string;
  workflow_ref: string;
  event_name: string;
  run_id: string;
  iss: string;
  aud: string | string[];
  exp: number;
  nbf?: number;
}

interface GitHubOidcRequest extends Request {
  githubOidc?: GitHubOidcClaims;
}

interface JwksResponse {
  keys: JsonWebKey[];
}

@Injectable()
export class GitHubOidcGuard implements CanActivate {
  private keys: JsonWebKey[] = [];
  private keysExpireAt = 0;

  constructor(private readonly config: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<GitHubOidcRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Missing GitHub Actions identity token');
    const claims = await this.verifyToken(token);
    const configuredRepository = this.config.getOrThrow<string>('GITHUB_BUILD_REPOSITORY');
    const repository = configuredRepository.toLowerCase();
    const workflow = this.config.get<string>('GITHUB_BUILD_WORKFLOW', 'android-apk.yml');
    const ref = this.config.get<string>('GITHUB_BUILD_REF', 'main');
    const expectedWorkflowRef =
      this.config.get<string>('BUILD_GITHUB_WORKFLOW_REF') ??
      `${configuredRepository}/.github/workflows/${workflow}@refs/heads/${ref}`;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];

    if (
      claims.iss !== 'https://token.actions.githubusercontent.com' ||
      !audiences.includes('dhoop-build-source') ||
      claims.repository.toLowerCase() !== repository ||
      claims.workflow_ref !== expectedWorkflowRef ||
      claims.event_name !== 'workflow_dispatch' ||
      !/^\d+$/.test(claims.run_id)
    ) {
      throw new UnauthorizedException('GitHub Actions identity is not authorized for source transfer');
    }
    request.githubOidc = claims;
    return true;
  }

  private async verifyToken(token: string): Promise<GitHubOidcClaims> {
    const parts = token.split('.');
    if (parts.length !== 3) throw new UnauthorizedException('Invalid GitHub Actions identity token');

    let header: { alg?: string; kid?: string };
    let claims: GitHubOidcClaims;
    try {
      header = JSON.parse(Buffer.from(parts[0]!, 'base64url').toString('utf8')) as typeof header;
      claims = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as GitHubOidcClaims;
    } catch {
      throw new UnauthorizedException('Invalid GitHub Actions identity token');
    }
    if (header.alg !== 'RS256' || !header.kid) throw new UnauthorizedException('Unsupported GitHub Actions identity token');

    const now = Math.floor(Date.now() / 1000);
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (
      !Number.isInteger(claims.exp) ||
      claims.exp <= now ||
      claims.exp > now + 15 * 60 ||
      (claims.nbf !== undefined && claims.nbf > now + 30) ||
      !audiences.includes('dhoop-build-source')
    ) {
      throw new UnauthorizedException('Expired or invalid GitHub Actions identity token');
    }

    const jwk = (await this.getKeys()).find((key) => key.kid === header.kid);
    if (!jwk) throw new UnauthorizedException('Unknown GitHub Actions signing key');
    const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = Buffer.from(parts[2]!, 'base64url');
    const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
    if (!verifySignature('RSA-SHA256', signingInput, publicKey, signature)) {
      throw new UnauthorizedException('Invalid GitHub Actions identity signature');
    }
    return claims;
  }

  private async getKeys(): Promise<JsonWebKey[]> {
    if (this.keysExpireAt > Date.now()) return this.keys;
    let response: Response;
    try {
      response = await fetch('https://token.actions.githubusercontent.com/.well-known/jwks', {
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new UnauthorizedException('GitHub Actions identity provider is unavailable');
    }
    if (!response.ok) throw new UnauthorizedException('GitHub Actions identity provider rejected verification');
    const result = (await response.json()) as JwksResponse;
    if (!Array.isArray(result.keys) || result.keys.length === 0) {
      throw new UnauthorizedException('GitHub Actions identity keys are unavailable');
    }
    this.keys = result.keys;
    this.keysExpireAt = Date.now() + 5 * 60_000;
    return this.keys;
  }
}
