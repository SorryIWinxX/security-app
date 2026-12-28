import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Recruiter } from './recruiter.entity';
import { RecruitersController } from './recruiters.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Recruiter])],
  controllers: [RecruitersController],
  exports: [TypeOrmModule],
})
export class RecruitersModule {}
