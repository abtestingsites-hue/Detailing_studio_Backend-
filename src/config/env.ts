import dotenv from 'dotenv';
import path from 'path';

// Load .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export interface EnvironmentConfig {
  NODE_ENV: 'development' | 'test' | 'staging' | 'production';
  PORT: number;
  DATABASE_URL: string;
  DIRECT_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_STORAGE_BUCKET: string;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  CORS_ORIGINS: string[];
  STORAGE_DRIVER: 'local' | 's3' | 'gcs' | 'supabase';
  S3_BUCKET?: string;
  S3_REGION?: string;
  REDIS_URL?: string;
  LOG_LEVEL: 'debug' | 'info' | 'warn' | 'error';
  RATE_LIMIT_MAX: number;
  RATE_LIMIT_WINDOW_MS: number;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
}

const INSECURE_DEFAULT_SECRET = 'autostudio-enterprise-production-jwt-secret-key-360-super-secure';

export function validateEnvironment(): EnvironmentConfig {
  const nodeEnv = (process.env.NODE_ENV || 'development').toLowerCase() as EnvironmentConfig['NODE_ENV'];
  const isProduction = nodeEnv === 'production';
  const isStaging = nodeEnv === 'staging';

  // 1. Database URL
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('FATAL: DATABASE_URL environment variable is required.');
  }

  // 2. JWT Secrets Hardening
  const jwtSecret = process.env.JWT_SECRET || INSECURE_DEFAULT_SECRET;
  const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET || INSECURE_DEFAULT_SECRET;

  if (isProduction || isStaging) {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET === INSECURE_DEFAULT_SECRET) {
      throw new Error('FATAL: A secure, unique JWT_SECRET must be configured in production/staging environments.');
    }
    if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET === INSECURE_DEFAULT_SECRET) {
      throw new Error('FATAL: A secure, unique JWT_REFRESH_SECRET must be configured in production/staging environments.');
    }
    if (process.env.JWT_SECRET.length < 32) {
      throw new Error('FATAL: JWT_SECRET must be at least 32 characters long in production.');
    }
  }

  // 3. Port
  const port = parseInt(process.env.PORT || '5000', 10);
  if (isNaN(port) || port <= 0 || port > 65535) {
    throw new Error(`FATAL: Invalid PORT specified: ${process.env.PORT}`);
  }

  // 4. CORS Allowed Origins
  let corsOrigins: string[] = ['*'];
  if (process.env.CORS_ALLOWED_ORIGINS) {
    corsOrigins = process.env.CORS_ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  } else if (isProduction) {
    corsOrigins = ['https://app.autostudio360.io', 'https://portal.autostudio360.io'];
  } else if (isStaging) {
    corsOrigins = ['https://staging.autostudio360.io'];
  } else {
    corsOrigins = ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173', '*'];
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: process.env.DIRECT_URL,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET || 'uploads',
    JWT_SECRET: jwtSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    CORS_ORIGINS: corsOrigins,
    STORAGE_DRIVER: (process.env.STORAGE_DRIVER as any) || 'local',
    S3_BUCKET: process.env.S3_BUCKET,
    S3_REGION: process.env.S3_REGION || 'ap-south-1',
    REDIS_URL: process.env.REDIS_URL,
    LOG_LEVEL: (process.env.LOG_LEVEL as any) || (isProduction ? 'info' : 'debug'),
    RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
    RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  };
}

export const ENV = validateEnvironment();

