import { Module } from '@nestjs/common';
import { RecruitersModule } from '../recruiters/recruiters.module';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

@Module({
  imports: [RecruitersModule],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}
