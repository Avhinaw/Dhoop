import { ApiProperty } from '@nestjs/swagger';
import type { UserDocument } from '../schemas/user.schema';

export class UserDto {
  @ApiProperty({ example: '665f1c2e8a1b2c3d4e5f6a7b' })
  id: string;

  @ApiProperty({ example: 'ada@example.com' })
  email: string;

  @ApiProperty({ example: 'Ada Lovelace' })
  name: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

/** Never exposes the password hash. */
export function toUserDto(user: UserDocument): UserDto {
  return { id: user.id as string, email: user.email, name: user.name, createdAt: user.createdAt, updatedAt: user.updatedAt };
}
