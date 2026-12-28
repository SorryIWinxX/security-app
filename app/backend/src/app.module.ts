import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsModule } from './applications/applications.module';
import { CandidatesModule } from './candidates/candidates.module';
import { databaseOptions } from './database/database-options';
import { RecruitersModule } from './recruiters/recruiters.module';
import { SampleDataModule } from './sample-data/sample-data.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: databaseOptions }),
    // One server for the API and the built React app: one URL to deploy and no CORS.
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '../../frontend/dist'),
      exclude: ['/api/{*path}'],
    }),
    RecruitersModule,
    CandidatesModule,
    ApplicationsModule,
    SampleDataModule,
  ],
})
export class AppModule {}
