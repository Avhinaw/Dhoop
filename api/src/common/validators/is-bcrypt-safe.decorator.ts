import { registerDecorator, type ValidationOptions } from 'class-validator';

/** bcrypt silently ignores everything after 72 bytes, so refuse longer passwords outright. */
export function IsBcryptSafe(options?: ValidationOptions) {
  return (target: object, propertyName: string): void => {
    registerDecorator({
      name: 'isBcryptSafe',
      target: target.constructor,
      propertyName,
      options: { message: 'password must be at most 72 bytes', ...options },
      validator: {
        validate: (value: unknown) => typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 72,
      },
    });
  };
}
