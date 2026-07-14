import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AllowedMimeType,
  RequestUploadDto,
  normalizeAllowedMimeType,
} from './request-upload.dto';

describe('RequestUploadDto', () => {
  const validPayload = {
    filename: 'photo.JPG',
    contentType: 'image/jpeg',
    checksum: 'checksum-123',
    fileSize: 1024,
  };

  it('normalizes image/jpg to image/jpeg', async () => {
    const dto = plainToInstance(RequestUploadDto, {
      ...validPayload,
      contentType: 'image/jpg',
    });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.contentType).toBe(AllowedMimeType.JPEG);
  });

  it('normalizes MIME type casing and whitespace before validation', async () => {
    const dto = plainToInstance(RequestUploadDto, {
      ...validPayload,
      contentType: ' IMAGE/JPEG ',
    });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.contentType).toBe(AllowedMimeType.JPEG);
  });

  it('keeps unsupported MIME types invalid', async () => {
    const dto = plainToInstance(RequestUploadDto, {
      ...validPayload,
      contentType: 'image/gif',
    });

    const errors = await validate(dto);

    expect(errors).toHaveLength(1);
  });

  it('accepts supported video MIME types', async () => {
    for (const contentType of ['video/mp4', 'video/quicktime', 'video/webm']) {
      const dto = plainToInstance(RequestUploadDto, {
        ...validPayload,
        filename: 'video.mp4',
        contentType,
        fileSize: 1024 * 1024,
      });

      const errors = await validate(dto);

      expect(errors).toHaveLength(0);
    }
  });

  it('normalizes MIME values directly', () => {
    expect(normalizeAllowedMimeType('image/jpg')).toBe('image/jpeg');
    expect(normalizeAllowedMimeType(' IMAGE/PNG ')).toBe('image/png');
    expect(normalizeAllowedMimeType('video/mov')).toBe('video/quicktime');
  });
});
