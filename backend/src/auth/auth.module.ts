import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { PrismaModule } from '../prisma/prisma.module';
import { CacheService } from '../redis/cache.service';
import { AuthModeService } from './auth-mode.service';
import { AccountModeGuard } from './guards/account-mode.guard';

@Module({
  imports: [
    PrismaModule,
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, CacheService, AuthModeService, AccountModeGuard],
  exports: [AuthService, AuthModeService, AccountModeGuard],
})
export class AuthModule {}
