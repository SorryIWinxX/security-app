import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { jwtOptions } from './jwt-options';
import { LoginThrottle } from './login-throttle';
import { User } from './user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User]), JwtModule.registerAsync({ useFactory: jwtOptions })],
  controllers: [AuthController],
  exports: [AuthService],
  // APP_GUARD applies to the whole application, not only to this module.
  providers: [AuthService, LoginThrottle, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
