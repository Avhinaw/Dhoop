import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcryptjs';
import { TokensService } from '../tokens/tokens.service';
import { toUserDto } from '../users/dto/user.dto';
import type { UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import type { AuthResponseDto } from './dto/auth-response.dto';
import type { ChangePasswordDto } from './dto/change-password.dto';
import type { LoginDto } from './dto/login.dto';
import type { SignupDto } from './dto/signup.dto';

@Injectable()
export class AuthService {
  private readonly rounds: number;
  /** Compared against when the email is unknown, so "no such user" takes as long as "wrong password". */
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokensService,
    config: ConfigService,
  ) {
    this.rounds = config.getOrThrow<number>('BCRYPT_ROUNDS');
    this.dummyHash = hash('dhoop-timing-equalizer', this.rounds);
  }

  async signup(dto: SignupDto): Promise<AuthResponseDto> {
    const passwordHash = await hash(dto.password, this.rounds);
    const user = await this.users.create({ email: dto.email, name: dto.name, passwordHash });
    return this.respond(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.users.findByEmail(dto.email);
    const matches = await compare(dto.password, user?.passwordHash ?? (await this.dummyHash));
    if (!user || !matches) throw new UnauthorizedException('Invalid email or password');
    return this.respond(user);
  }

  /** Exchanges a refresh token for a new pair. The old refresh token stops working. */
  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    const userId = await this.tokens.consume(refreshToken);
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException('Invalid or expired refresh token');
    return this.respond(user);
  }

  logout(refreshToken: string): Promise<void> {
    return this.tokens.revoke(refreshToken);
  }

  logoutAll(userId: string): Promise<void> {
    return this.tokens.revokeAllForUser(userId);
  }

  /** Changes the password, signs the user out everywhere else, and returns a fresh session. */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<AuthResponseDto> {
    const user = await this.users.getById(userId);
    if (!(await compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.users.updatePasswordHash(userId, await hash(dto.newPassword, this.rounds));
    await this.tokens.revokeAllForUser(userId);
    return this.respond(user);
  }

  private async respond(user: UserDocument): Promise<AuthResponseDto> {
    const tokens = await this.tokens.issue({ id: user.id as string, email: user.email });
    return { user: toUserDto(user), ...tokens };
  }
}
