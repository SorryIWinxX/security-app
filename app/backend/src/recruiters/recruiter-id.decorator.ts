import {
  BadRequestException,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { Recruiter } from './recruiter.entity';

const RecruiterHeader = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<Request>().header('x-recruiter-id'),
);

@Injectable()
class ExistingRecruiterPipe implements PipeTransform<string | undefined, Promise<string>> {
  constructor(@InjectRepository(Recruiter) private readonly recruiters: Repository<Recruiter>) {}

  async transform(id: string | undefined): Promise<string> {
    if (id === undefined || !(await this.recruiters.existsBy({ id }))) {
      throw new BadRequestException('Choose which recruiter is using the app.');
    }
    return id;
  }
}

/** Id of the recruiter who acts, taken from `X-Recruiter-Id`. There is no login by design. */
export const RecruiterId = (): ParameterDecorator => RecruiterHeader(ExistingRecruiterPipe);
