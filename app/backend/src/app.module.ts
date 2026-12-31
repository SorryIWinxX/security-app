import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CompanyAreaModule } from './company-area/company-area.module';
import { databaseOptions } from './database/database-options';
import { HealthController } from './health/health.controller';
import { JobsModule } from './jobs/jobs.module';
import { MeModule } from './me/me.module';
import { SampleDataModule } from './sample-data/sample-data.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: databaseOptions }),
    // One server for the API and the built React app: one URL to deploy and no CORS.
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '../../frontend/dist'),
      exclude: ['/api/{*path}'],
    }),
    AuthModule,
    AdminModule,
    CompanyAreaModule,
    JobsModule,
    MeModule,
    SampleDataModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
