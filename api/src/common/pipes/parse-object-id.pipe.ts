import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';

/** Rejects anything that isn't a 24-character hex MongoDB ObjectId. */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[0-9a-fA-F]{24}$/.test(value)) throw new BadRequestException('Invalid id');
    return value;
  }
}
