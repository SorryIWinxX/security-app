import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Opening } from '../openings/opening.entity';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [TypeOrmModule.forFeature([Opening])],
  controllers: [JobsController],
  providers: [JobsService],
})
export class JobsModule {}
