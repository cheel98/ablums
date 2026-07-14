import { Controller, Get, Post, Body, HttpCode, HttpStatus, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AccessLoginDto } from './dto/access-login.dto';
import { AccountModeGuard } from './guards/account-mode.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';

@Controller('v1/auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Get('mode')
  getMode() {
    return this.authService.getMode();
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('access-login')
  @HttpCode(HttpStatus.OK)
  async accessLogin(@Body() accessLoginDto: AccessLoginDto) {
    return this.authService.accessLogin(accessLoginDto);
  }

  @Public()
  @UseGuards(AccountModeGuard)
  @Throttle({ default: { limit: 100, ttl: 60000 } })
  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @UseGuards(AccountModeGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body('refreshToken') refreshToken: string) {
    return this.authService.refreshTokens(refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser('userId') userId: string,
    @Req() request: any,
  ) {
    // Extract token from Authorization header for blacklisting
    const authHeader = request.headers?.authorization;
    const token = authHeader?.replace('Bearer ', '');
    return this.authService.logout(userId, token);
  }
}
