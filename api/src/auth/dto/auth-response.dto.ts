import { ApiProperty } from '@nestjs/swagger';
import { UserDto } from '../../users/dto/user.dto';

export class TokensDto {
  @ApiProperty({ description: 'Short-lived JWT. Send as "Authorization: Bearer <token>".' })
  accessToken: string;

  @ApiProperty({ description: 'Opaque, single-use token for POST /auth/refresh.' })
  refreshToken: string;

  @ApiProperty({ example: 900, description: 'Access token lifetime in seconds' })
  expiresIn: number;
}

export class AuthResponseDto extends TokensDto {
  @ApiProperty({ type: UserDto })
  user: UserDto;
}
