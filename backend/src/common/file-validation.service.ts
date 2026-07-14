import { Injectable, BadRequestException } from '@nestjs/common';
import {
  AllowedMimeType,
  normalizeAllowedMimeType,
} from '../media/dto/request-upload.dto';

/**
 * File magic numbers (file signatures)
 * Used to verify actual file type regardless of extension
 */
const FILE_MAGIC_NUMBERS: Partial<Record<AllowedMimeType, Buffer[]>> = {
  'image/jpeg': [
    Buffer.from([0xff, 0xd8]), // JPEG
  ],
  'image/png': [
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), // PNG
  ],
  'image/webp': [
    Buffer.from([0x52, 0x49, 0x46, 0x46]), // RIFF (WebP)
  ],
  'image/heic': [
    Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]), // HEIC
    Buffer.from([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70]), // HEIC
  ],
};

const hasMp4FamilySignature = (buffer: Buffer): boolean =>
  buffer.length >= 12 && buffer.subarray(4, 8).equals(Buffer.from('ftyp'));

const hasWebmSignature = (buffer: Buffer): boolean =>
  buffer.length >= 4 &&
  buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));

/**
 * Dangerous file extensions to block
 */
const DANGEROUS_EXTENSIONS = [
  '.exe', '.bat', '.cmd', '.sh', '.ps1',
  '.msi', '.dll', '.vbs', '.js', '.jar',
  '.app', '.deb', '.rpm', '.dmg',
];

@Injectable()
export class FileValidationService {
  /**
   * Validate file type using magic numbers
   * @param buffer File buffer to validate
   *param declaredMimeType Declared MIME type from request
   *returns true if valid, throws exception if invalid
   */
  validateFileByMagicNumber(buffer: Buffer, declaredMimeType: AllowedMimeType): boolean {
    if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
      throw new BadRequestException('Invalid file buffer');
    }

    const normalizedMimeType = normalizeAllowedMimeType(declaredMimeType) as AllowedMimeType;
    const magicNumbers = FILE_MAGIC_NUMBERS[normalizedMimeType];

    if (!magicNumbers && !this.isSupportedVideoByMagicNumber(buffer, normalizedMimeType)) {
      throw new BadRequestException(`Unsupported MIME type: ${declaredMimeType}`);
    }

    // Check if file starts with any of the expected magic numbers
    const isValid = magicNumbers
      ? magicNumbers.some((magicNumber) =>
          buffer.subarray(0, magicNumber.length).equals(magicNumber),
        )
      : this.isSupportedVideoByMagicNumber(buffer, normalizedMimeType);

    if (!isValid) {
      throw new BadRequestException(
        `File content does not match declared type: ${normalizedMimeType}`,
      );
    }

    return true;
  }

  private isSupportedVideoByMagicNumber(
    buffer: Buffer,
    mimeType: AllowedMimeType,
  ): boolean {
    if (mimeType === AllowedMimeType.MP4 || mimeType === AllowedMimeType.QUICKTIME) {
      return hasMp4FamilySignature(buffer);
    }

    if (mimeType === AllowedMimeType.WEBM) {
      return hasWebmSignature(buffer);
    }

    return false;
  }

  /**
   * Validate filename is safe
   * @param filename Original filename
   * @returns true if safe, throws exception if dangerous
   */
  validateFilename(filename: string): boolean {
    if (!filename || typeof filename !== 'string') {
      throw new BadRequestException('Invalid filename');
    }

    const lowerFilename = filename.toLowerCase();

    // Check for dangerous extensions
    const hasDangerousExtension = DANGEROUS_EXTENSIONS.some((ext) =>
      lowerFilename.endsWith(ext),
    );

    if (hasDangerousExtension) {
      throw new BadRequestException(
        `Dangerous file extension detected: ${filename}`,
      );
    }

    // Check for path traversal attempts
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new BadRequestException(
        'Invalid filename: path traversal detected',
      );
    }

    return true;
  }

  /**
   * Validate MIME type is allowed
   * @param mimeType MIME type to validate
   * @returns true if allowed, throws exception if not
   */
  validateMimeType(mimeType: string): mimeType is AllowedMimeType {
    const allowedTypes = Object.values(AllowedMimeType);
    const normalizedMimeType = normalizeAllowedMimeType(mimeType) as AllowedMimeType;

    if (!allowedTypes.includes(normalizedMimeType)) {
      throw new BadRequestException(
        `MIME type not allowed: ${mimeType}. Allowed types: ${allowedTypes.join(', ')}`,
      );
    }

    return true;
  }

  /**
   * Validate file size is within limits
   * @param fileSize File size in bytes
   * @param maxSize Maximum allowed size in bytes
   * @returns true if within limits
   */
  validateFileSize(fileSize: number, maxSize: number = 500 * 1024 * 1024): boolean {
    // Default max: 500MB
    if (fileSize > maxSize) {
      throw new BadRequestException(
        `File size ${fileSize} bytes exceeds maximum allowed size ${maxSize} bytes`,
      );
    }

    if (fileSize <= 0) {
      throw new BadRequestException('File size must be greater than 0');
    }

    return true;
  }

  /**
   * Comprehensive file validation
   * @param buffer File buffer
   * @param declaredMimeType Declared MIME type
   * @param filename Original filename
   * @param fileSize File size in bytes
   * @param maxSize Maximum allowed file size
   * @returns true if all validations pass
   */
  validateFile(
    buffer: Buffer,
    declaredMimeType: AllowedMimeType,
    filename: string,
    fileSize: number,
    maxSize: number = 104857600,
  ): boolean {
    this.validateMimeType(declaredMimeType);
    this.validateFileByMagicNumber(buffer, declaredMimeType);
    this.validateFilename(filename);
    this.validateFileSize(fileSize, maxSize);

    return true;
  }
}
