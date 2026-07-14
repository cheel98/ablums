import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EnvValidationService implements OnModuleInit {
  private readonly logger = new Logger(EnvValidationService.name);

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    this.validateRequiredEnvVars();
    this.validateJwtConfiguration();
    this.validateAccessPasswordConfiguration();
    this.validateDatabaseConfiguration();
    this.validateS3Configuration();
    this.validateAIConfiguration();
    this.logger.log('✅ Environment validation passed');
  }

  /**
   * Validate required environment variables
   */
  private validateRequiredEnvVars() {
    const requiredVars = [
      'DATABASE_URL',
      'JWT_SECRET',
      'PORT',
    ];

    const missing = requiredVars.filter(
      (varName) => !this.configService.get(varName),
    );

    if (missing.length > 0) {
      throw new Error(
        `❌ Missing required environment variables: ${missing.join(', ')}\n` +
          `Please set them in your .env file before starting the application.`,
      );
    }
  }

  /**
   * Validate JWT security configuration
   */
  private validateJwtConfiguration() {
    const jwtSecret = this.configService.get<string>('JWT_SECRET');

    // Check if JWT secret is still the default value
    const defaultSecrets = [
      'your-super-secret-jwt-key',
      'your-super-secret-jwt-key-change-this-in-production',
      'secret',
      'changeit',
    ];

    if (!jwtSecret || defaultSecrets.includes(jwtSecret)) {
      throw new Error(
        '❌ SECURITY ALERT: JWT_SECRET is using a default value!\n' +
          'Generate a secure random string (at least 32 characters):\n' +
          '  node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"\n' +
          'Or use: openssl rand -base64 48\n\n' +
          'Then update JWT_SECRET in your .env file',
      );
    }

    // Validate JWT secret strength
    if (jwtSecret && jwtSecret.length < 32) {
      this.logger.warn(
        `⚠️ JWT_SECRET length is ${jwtSecret.length} (minimum: 32 characters)`,
      );
    }

    // Log JWT configuration (without exposing the secret)
    const jwtExpiresIn = this.configService.get<string>('JWT_EXPIRES_IN', '15m');
    const refreshTokenExpiresIn = this.configService.get<string>(
      'REFRESH_TOKEN_EXPIRES_IN',
      '30d',
    );

    this.logger.log(`JWT Configuration:`);
    this.logger.log(`  Access Token TTL: ${jwtExpiresIn}`);
    this.logger.log(`  Refresh Token TTL: ${refreshTokenExpiresIn}`);
    this.logger.log(`  Secret Length: ${jwtSecret?.length || 0} chars ✅`);

    // Warn if using very long expiration times
    if (jwtExpiresIn && !jwtExpiresIn.match(/^\d+[m|h]$/)) {
      this.logger.warn(
        `⚠️ JWT_EXPIRES_IN should use 'm' (minutes) or 'h' (hours), got: ${jwtExpiresIn}`,
      );
    }
  }

  private validateAccessPasswordConfiguration() {
    const mode = this.getAuthMode();
    const accessPassword = this.configService.get<string>(
      'ACCESS_PASSWORD',
      '123456',
    );
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');

    this.logger.log(`Auth Mode: ${mode}`);

    if (mode === 'account') {
      return;
    }

    if (!accessPassword) {
      this.logger.warn('ACCESS_PASSWORD is empty; defaulting to 123456');
      return;
    }

    if (accessPassword === '123456') {
      this.logger.warn('Using default ACCESS_PASSWORD=123456');
      if (nodeEnv === 'production') {
        this.logger.warn('Change ACCESS_PASSWORD before production deployment');
      }
    }
  }

  private getAuthMode(): 'access' | 'account' {
    const envMode = this.configService.get<string>('AUTH_MODE', '').toLowerCase();
    if (process.argv.includes('--account') || envMode === 'account') {
      return 'account';
    }
    return 'access';
  }

  /**
   * Validate database configuration
   */
  private validateDatabaseConfiguration() {
    const databaseUrl = this.configService.get<string>('DATABASE_URL');

    if (!databaseUrl) {
      throw new Error('❌ DATABASE_URL is not configured');
    }

    // Check for PostgreSQL connection string (production recommended)
    if (databaseUrl.startsWith('file:')) {
      this.logger.warn(
        '⚠️ Using SQLite database (recommended for development only)',
      );
      this.logger.warn('For production, use PostgreSQL:');
      this.logger.warn('  DATABASE_URL="postgresql://user:password@localhost:5432/dbname"');
    }

    // Log database type
    const dbType = databaseUrl.includes('postgres')
      ? 'PostgreSQL'
      : databaseUrl.includes('mysql')
      ? 'MySQL'
      : databaseUrl.includes('file:')
      ? 'SQLite'
      : 'Unknown';

    this.logger.log(`Database Type: ${dbType}`);
  }

  /**
   * Validate S3/Object Storage configuration
   */
  private validateS3Configuration() {
    const s3Endpoint = this.configService.get<string>('S3_ENDPOINT');
    const s3Bucket = this.configService.get<string>('S3_BUCKET');
    const s3AccessKey = this.configService.get<string>('S3_ACCESS_KEY');

    if (!s3Endpoint || !s3Bucket || !s3AccessKey) {
      this.logger.warn('⚠️ S3 configuration incomplete');
      this.logger.warn('Photo upload functionality may not work properly');
    }

    // Check for default S3 credentials
    if (s3AccessKey === 'minioadmin') {
      this.logger.warn(
        '⚠️ Using default S3 credentials (minioadmin)',
      );
      this.logger.warn('Change S3_ACCESS_KEY and S3_SECRET_KEY for production');
    }

    // Validate S3 endpoint format
    if (s3Endpoint && !s3Endpoint.startsWith('http')) {
      this.logger.error(`❌ Invalid S3_ENDPOINT: ${s3Endpoint}`);
      this.logger.error('S3_ENDPOINT must start with http:// or https://');
    }
  }

  private validateAIConfiguration() {
    const aiEnabled = this.configService.get<string>(
      'CLIP_ANALYSIS_ENABLED',
      'true',
    );
    const clipBaseUrl = this.configService.get<string>('CLIP_API_BASE_URL');
    const visionModel = this.configService.get<string>('CLIP_VISION_MODEL');
    const embeddingModel = this.configService.get<string>(
      'CLIP_EMBEDDING_MODEL',
    );
    const embeddingDim = Number(
      this.configService.get<string>('CLIP_EMBEDDING_DIM', '0'),
    );
    const milvusAddress = this.configService.get<string>('MILVUS_ADDRESS');

    if (aiEnabled === 'false') {
      this.logger.warn('AI photo analysis disabled');
      return;
    }

    if (!clipBaseUrl || !visionModel || !embeddingModel) {
      this.logger.warn('CLIP API configuration incomplete');
      this.logger.warn(
        'Photo uploads will work, but image descriptions will not be generated',
      );
    }

    if (!milvusAddress || embeddingDim <= 0) {
      this.logger.warn('Milvus vector search configuration incomplete');
      this.logger.warn(
        'Semantic search will fall back to description text matching',
      );
    }
  }

  /**
   * Validate security settings
   */
  validateSecuritySettings() {
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');

    if (nodeEnv === 'production') {
      // Check for CORS wildcard
      const corsOrigin = this.configService.get<string>('CORS_ORIGIN');
      if (corsOrigin === '*') {
        this.logger.error('❌ CORS_ORIGIN cannot be "*" in production');
      }

      // Check for insecure defaults
      const jwtSecret = this.configService.get<string>('JWT_SECRET');
      if (!jwtSecret || jwtSecret.length < 64) {
        this.logger.warn(
          '⚠️ JWT_SECRET should be at least 64 characters in production',
        );
      }
    }
  }

  /**
   * Get JWT configuration summary (safe for logging)
   */
  getJwtConfigSummary() {
    return {
      accessTTL: this.configService.get<string>('JWT_EXPIRES_IN'),
      refreshTTL: this.configService.get<string>('REFRESH_TOKEN_EXPIRES_IN'),
      secretLength: this.configService
        .get<string>('JWT_SECRET')
        ?.length,
    };
  }
}
