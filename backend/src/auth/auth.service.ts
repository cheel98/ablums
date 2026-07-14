import { Injectable, UnauthorizedException, ConflictException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AccessLoginDto } from './dto/access-login.dto';
import { CacheService } from '../redis/cache.service';
import { AuthModeService } from './auth-mode.service';

const ACCESS_USER_EMAIL = 'access@local.invalid';
const ACCESS_USER_DISPLAY_NAME = '家庭访问';
const ACCESS_FAMILY_NAME = '默认家庭';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private cacheService: CacheService,
    private authMode: AuthModeService,
  ) {}

  getMode() {
    return { mode: this.authMode.getMode() };
  }

  async accessLogin(dto: AccessLoginDto) {
    if (this.authMode.isAccountMode()) {
      throw new ForbiddenException('Access password login is disabled in account mode');
    }

    if (!this.passwordMatches(dto.password, this.authMode.getAccessPassword())) {
      throw new UnauthorizedException('Access password is incorrect');
    }

    const user = await this.ensureAccessUser();
    const tokens = await this.generateTokens(user.id, user.email);

    await this.prisma.refreshToken.deleteMany({
      where: { userId: user.id },
    });

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: await bcrypt.hash(tokens.refreshToken, 10),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        familyId: user.familyId,
        family: user.family,
      },
    };
  }

  async register(dto: RegisterDto) {
    // 检查用户是否已存在
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('该邮箱已被注册');
    }

    // 加密密码
    const passwordHash = await bcrypt.hash(dto.password, 10);

    // 创建用户和家庭（使用事务确保数据一致性）
    const result = await this.prisma.$transaction(async (tx) => {
      // 创建用户
      const user = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          displayName: dto.displayName,
        },
      });

      // 创建家庭
      const family = await tx.family.create({
        data: {
          name: `${dto.displayName || dto.email.split('@')[0]}的家庭`,
        },
      });

      // 创建家庭成员（OWNER）
      await tx.familyMember.create({
        data: {
          familyId: family.id,
          userId: user.id,
          role: 'OWNER',
        },
      });

      // 更新用户的 familyId
      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: { familyId: family.id },
        include: {
          family: true,
        },
      });

      return updatedUser;
    });

    const user = result;

    // 生成 tokens
    const tokens = await this.generateTokens(user.id, user.email);

    // 保存 refresh token
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: await bcrypt.hash(tokens.refreshToken, 10),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 天
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        familyId: user.familyId,
        family: user.family,
      },
    };
  }

  async login(dto: LoginDto) {
    // 查找用户
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    // 验证密码
    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!passwordValid) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    // 检查用户状态
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('账户已被禁用');
    }

    // 生成 tokens
    const tokens = await this.generateTokens(user.id, user.email);

    // 保存 refresh token（删除旧的）
    await this.prisma.refreshToken.deleteMany({
      where: { userId: user.id },
    });

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: await bcrypt.hash(tokens.refreshToken, 10),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 天
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
      },
    };
  }

  async refreshTokens(refreshToken: string) {
    // 验证 refresh token
    let payload: any;
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_SECRET,
      });
    } catch {
      throw new UnauthorizedException('无效的 refresh token');
    }

    // 查找 token 记录
    const tokenRecord = await this.prisma.refreshToken.findFirst({
      where: {
        userId: payload.sub,
        revokedAt: null,
      },
      orderBy: {
        id: 'desc',
      },
    });

    if (!tokenRecord) {
      throw new UnauthorizedException('Refresh token 不存在');
    }

    // 验证 token hash
    const tokenValid = await bcrypt.compare(refreshToken, tokenRecord.tokenHash);
    if (!tokenValid) {
      throw new UnauthorizedException('无效的 refresh token');
    }

    // 检查是否过期
    if (tokenRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token 已过期');
    }

    // 获取用户信息
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('用户不存在或已被禁用');
    }

    // 生成新的 tokens
    const tokens = await this.generateTokens(user.id, user.email);

    // 撤销旧 token，创建新 token
    await this.prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { revokedAt: new Date() },
    });

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: await bcrypt.hash(tokens.refreshToken, 10),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 天
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async logout(userId: string, token?: string) {
    // If access token provided, blacklist it
    if (token) {
      try {
        // Decode token to get remaining time
        const decoded = this.jwtService.decode(token);
        if (decoded && decoded.exp) {
          const ttl = Math.floor(decoded.exp - Date.now() / 1000);
          if (ttl > 0) {
            // Blacklist for remaining token lifetime
            await this.cacheService.addToBlacklist(token, ttl);
          }
        }
      } catch (error) {
        // If we can't decode the token, just continue
        console.warn('Failed to decode token during logout:', error.message);
      }
    }

    // Revoke all refresh tokens
    await this.prisma.refreshToken.updateMany({
      where: { userId },
      data: { revokedAt: new Date() },
    });

    // Invalidate user cache
    await this.cacheService.invalidateUser(userId);

    return { message: '登出成功' };
  }

  private async generateTokens(userId: string, email: string) {
    const payload = { sub: userId, email };

    const accessToken = this.jwtService.sign(payload);

    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: '30d',
    });

    return { accessToken, refreshToken };
  }

  private async ensureAccessUser() {
    return this.prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({
        where: { email: ACCESS_USER_EMAIL },
        include: { family: true },
      });

      if (!user) {
        const family = await tx.family.create({
          data: { name: ACCESS_FAMILY_NAME },
        });
        const passwordHash = await bcrypt.hash(crypto.randomUUID(), 10);

        user = await tx.user.create({
          data: {
            email: ACCESS_USER_EMAIL,
            passwordHash,
            displayName: ACCESS_USER_DISPLAY_NAME,
            familyId: family.id,
            status: 'ACTIVE',
          },
          include: { family: true },
        });

        await tx.familyMember.create({
          data: {
            familyId: family.id,
            userId: user.id,
            role: 'OWNER',
          },
        });

        return user;
      }

      if (!user.familyId || !user.family) {
        const family = await tx.family.create({
          data: { name: ACCESS_FAMILY_NAME },
        });

        user = await tx.user.update({
          where: { id: user.id },
          data: {
            displayName: user.displayName || ACCESS_USER_DISPLAY_NAME,
            familyId: family.id,
            status: 'ACTIVE',
          },
          include: { family: true },
        });
      } else if (user.status !== 'ACTIVE') {
        user = await tx.user.update({
          where: { id: user.id },
          data: { status: 'ACTIVE' },
          include: { family: true },
        });
      }

      if (!user.familyId) {
        throw new Error('Access user family was not initialized');
      }

      const familyId = user.familyId;

      await tx.familyMember.upsert({
        where: {
          familyId_userId: {
            familyId,
            userId: user.id,
          },
        },
        update: { role: 'OWNER' },
        create: {
          familyId,
          userId: user.id,
          role: 'OWNER',
        },
      });

      return user;
    });
  }

  private passwordMatches(input: string, expected: string): boolean {
    const inputHash = crypto.createHash('sha256').update(input).digest();
    const expectedHash = crypto.createHash('sha256').update(expected).digest();
    return crypto.timingSafeEqual(inputHash, expectedHash);
  }
}
