import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsMongoId, IsOptional, IsString, Matches, Max, Min, MaxLength, MinLength } from 'class-validator';

export class CreateBuildDto {
  @ApiProperty({ example: '665f1c2e8a1b2c3d4e5f6a7b' })
  @IsMongoId()
  projectId: string;

  @ApiProperty({ enum: ['android', 'ios', 'web'] })
  @IsIn(['android', 'ios', 'web'])
  platform: 'android' | 'ios' | 'web';

  @ApiPropertyOptional({ enum: ['apk', 'aab', 'ipa', 'web'], default: 'apk' })
  @IsOptional()
  @IsIn(['apk', 'aab', 'ipa', 'web'])
  artifactFormat?: 'apk' | 'aab' | 'ipa' | 'web';

  @ApiProperty({ enum: ['debug', 'release'] })
  @IsIn(['debug', 'release'])
  buildType: 'debug' | 'release';

  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @Matches(/^[^<>:"/\\|?*\u0000-\u001f]+$/)
  appName: string;

  @ApiProperty({ example: 'com.example.myapp' })
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/)
  packageName: string;

  @ApiProperty({ example: '1.0.0' })
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/)
  versionName: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 2100000000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_100_000_000)
  versionCode: number;

  @ApiProperty({ enum: ['upload', 'editor'], description: 'Upload a React Native CLI ZIP or build from the saved editor tree.' })
  @IsIn(['upload', 'editor'])
  sourceMode: 'upload' | 'editor';
}
