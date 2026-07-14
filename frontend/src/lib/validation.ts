/**
 * Validation utilities for frontend
 * Provides defense-in-depth security layer
 */

import { validate as uuidValidate } from 'uuid';

/**
 * Validates UUID v4 format
 * @param id - The ID to validate
 * @param fieldName - Field name for error message (default: 'ID')
 * @throws Error if ID is invalid
 */
export const validateUUID = (id: string, fieldName: string = 'ID'): void => {
  if (!id || typeof id !== 'string') {
    throw new Error(`${fieldName} 不能为空`);
  }

  if (!uuidValidate(id)) {
    throw new Error(`${fieldName} 格式无效`);
  }
};

/**
 * Checks if a string is valid UUID v4
 * @param id - The ID to check
 * @returns true if valid, false otherwise
 */
export const isValidUUID = (id: string): boolean => {
  return uuidValidate(id);
};

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

const IMAGE_MIME_TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

export const getSupportedMediaContentType = (file: File): string => {
  const browserType = file.type.toLowerCase();

  if (ALLOWED_IMAGE_MIME_TYPES.has(browserType)) {
    return browserType;
  }

  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  const contentType = IMAGE_MIME_TYPE_BY_EXTENSION[extension];

  if (!contentType) {
    throw new Error('Unsupported media type');
  }

  return contentType;
};

export const getSupportedImageContentType = getSupportedMediaContentType;
