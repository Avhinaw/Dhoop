import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

// Read the raw value: implicit conversion would already have turned the string "false" into true.
const toBool = ({ obj, key }: { obj: Record<string, unknown>; key: string }): boolean => {
  const raw = obj[key];
  return raw === true || (typeof raw === 'string' && raw.trim().toLowerCase() === 'true');
};

/** Every environment variable the API reads, with defaults. */
export class EnvVars {
  @IsIn(['development', 'production', 'test'])
  NODE_ENV: string = 'development';

  @IsInt() @Min(1) @Max(65535)
  PORT: number = 4000;

  @IsString() @IsNotEmpty()
  MONGODB_URI!: string;

  @IsString() @MinLength(32, { message: 'JWT_ACCESS_SECRET must be at least 32 characters' })
  JWT_ACCESS_SECRET!: string;

  @IsInt() @Min(60)
  ACCESS_TOKEN_TTL_SECONDS: number = 900;

  @IsInt() @Min(1)
  REFRESH_TOKEN_TTL_DAYS: number = 30;

  @IsString()
  CORS_ORIGIN: string = 'http://localhost:5173';

  @IsInt() @Min(4) @Max(15)
  BCRYPT_ROUNDS: number = 12;

  @IsInt() @Min(1)
  MAX_PROJECTS_PER_USER: number = 200;

  @IsInt() @Min(1)
  MAX_VERSIONS_PER_PROJECT: number = 50;

  @IsInt() @Min(1)
  THROTTLE_LIMIT: number = 120;

  @Transform(toBool) @IsBoolean()
  THROTTLE_DISABLED: boolean = false;

  @Transform(toBool) @IsBoolean()
  TRUST_PROXY: boolean = false;

  @Transform(toBool) @IsBoolean()
  SWAGGER_ENABLED: boolean = true;

  @IsOptional() @IsString()
  GITHUB_ACTIONS_TOKEN?: string;

  @IsOptional() @IsString()
  GITHUB_BUILD_REPOSITORY?: string;

  @IsOptional() @IsString()
  GITHUB_BUILD_WORKFLOW: string = 'android-apk.yml';

  @IsOptional() @IsString()
  GITHUB_BUILD_REF: string = 'main';

  @IsOptional() @IsString()
  BUILD_GITHUB_WORKFLOW_REF?: string;

  @IsInt() @Min(1) @Max(100)
  BUILD_DAILY_LIMIT: number = 30;

  @IsInt() @Min(1) @Max(20)
  BUILD_MAX_GLOBAL_CONCURRENCY: number = 2;

  @IsInt() @Min(1) @Max(100)
  BUILD_MAX_QUEUE: number = 20;

  @IsInt() @Min(5) @Max(360)
  BUILD_TIMEOUT_MINUTES: number = 60;

  @IsInt() @Min(1_048_576) @Max(52_428_800)
  BUILD_SOURCE_MAX_BYTES: number = 52_428_800;

  @IsInt() @Min(1_048_576) @Max(2_147_483_648)
  BUILD_SOURCE_MAX_UNCOMPRESSED_BYTES: number = 536_870_912;

  @IsInt() @Min(1_048_576) @Max(1_073_741_824)
  BUILD_APK_MAX_BYTES: number = 262_144_000;

  @IsInt() @Min(1) @Max(72)
  BUILD_SOURCE_TTL_HOURS: number = 6;

  @IsInt() @Min(1) @Max(168)
  BUILD_ARTIFACT_TTL_HOURS: number = 24;

  @IsInt() @Min(1) @Max(500)
  BUILD_HISTORY_LIMIT: number = 50;

  @IsInt() @Min(1) @Max(365)
  BUILD_HISTORY_RETENTION_DAYS: number = 30;

  @IsString() @MinLength(3)
  BUILD_REACT_NATIVE_VERSION: string = '0.76.9';

  @IsOptional() @IsString()
  GEMINI_API_KEY?: string;

  @IsString() @MinLength(1)
  AI_MODEL: string = 'gemini-2.5-flash';

  @IsInt() @Min(256) @Max(65536)
  AI_MAX_OUTPUT_TOKENS: number = 8192;

  @IsInt() @Min(1) @Max(200)
  AI_THROTTLE_LIMIT: number = 20;
}

/** Used by ConfigModule: fails fast at startup with a readable list of problems. */
export function validateEnv(raw: Record<string, unknown>): EnvVars {
  const env = plainToInstance(EnvVars, raw, { enableImplicitConversion: true });
  const errors = validateSync(env);
  if (errors.length > 0) {
    const lines = errors.flatMap((e) => Object.values(e.constraints ?? {}).map((m) => `  - ${m}`));
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return env;
}
