import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class DeleteAccountDto {
  @ApiProperty({ description: 'Current password, to confirm the deletion' })
  @IsString()
  @MaxLength(200)
  password: string;
}
