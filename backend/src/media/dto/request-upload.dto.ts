import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsEnum,
  Max,
  IsPositive,
} from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * Allowed MIME types for image upload
 * Prevents malicious file uploads
 */
export enum AllowedMimeType {
  JPEG = 'image/jpeg',
  PNG = 'image/png',
  WEBP = 'image/webp',
  HEIC = 'image/heic',
  MP4 = 'video/mp4',
  QUICKTIME = 'video/quicktime',
  WEBM = 'video/webm',
}

export function normalizeAllowedMimeType(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === 'image/jpg') {
    return AllowedMimeType.JPEG;
  }
  if (normalized === 'video/mov') {
    return AllowedMimeType.QUICKTIME;
  }
  return normalized;
}

/**
 * Maximum file size in bytes (500MB)
 * Prevents DoS attacks via large file uploads
 */
const MAX_FILE_SIZE = 500 * 1024 * 1024;

export class RequestUploadDto {
  @IsString()
  @IsNotEmpty()
  filename: string;

  @IsEnum(AllowedMimeType, {
    message: 'contentType must be one of: image/jpeg, image/png, image/webp, image/heic, video/mp4, video/quicktime, video/webm',
  })
  @Transform(({ value }) => normalizeAllowedMimeType(value))
  @IsNotEmpty()
  contentType: AllowedMimeType;

  @IsString()
  @IsNotEmpty()
  checksum: string; // SHA-256 hash for deduplication

  @IsNumber()
  @IsPositive()
  @Max(MAX_FILE_SIZE, {
    message: `File size must not exceed ${MAX_FILE_SIZE} bytes (500MB)`,
  })
  fileSize: number;
}
