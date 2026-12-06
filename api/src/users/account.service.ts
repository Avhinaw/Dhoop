import { BadRequestException, Injectable } from '@nestjs/common';
import { compare } from 'bcryptjs';
import { ProjectsService } from '../projects/projects.service';
import { TokensService } from '../tokens/tokens.service';
import { UsersService } from './users.service';

@Injectable()
export class AccountService {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokensService,
    private readonly projects: ProjectsService,
  ) {}

  /** Permanently removes the user, their sessions and all of their projects. */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.users.getById(userId);
    if (!(await compare(password, user.passwordHash))) throw new BadRequestException('Password is incorrect');

    await this.projects.deleteAllForOwner(userId);
    await this.tokens.deleteAllForUser(userId);
    await this.users.delete(userId);
  }
}
