import { plainToInstance, Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsString, Max, Min, MinLength, validateSync } from 'class-validator';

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
