import { Module } from '@nestjs/common';
import { CompanyAreaController } from './company-area.controller';
import { CompanyAreaService } from './company-area.service';

@Module({ controllers: [CompanyAreaController], providers: [CompanyAreaService] })
export class CompanyAreaModule {}
