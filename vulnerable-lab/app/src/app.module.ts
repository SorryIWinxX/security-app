import { Controller, Get, Module } from '@nestjs/common';
import { getLabMode } from './lab-mode';
import { AuthController } from './modules/auth.controller';
import { CandidatesController } from './modules/candidates.controller';
import { AdminController } from './modules/admin.controller';
import { ApplicationsController } from './modules/applications.controller';
import { CvController } from './modules/cv.controller';
import { FilesController } from './modules/files.controller';
import { FetchController } from './modules/fetch.controller';
import { BonusController } from './modules/bonus.controller';

@Controller()
class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', mode: getLabMode() };
  }
}

@Module({
  controllers: [
    HealthController,
    AuthController,
    CandidatesController,
    AdminController,
    ApplicationsController,
    CvController,
    FilesController,
    FetchController,
    BonusController,
  ],
})
export class AppModule {}
