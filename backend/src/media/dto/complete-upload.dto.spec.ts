import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AllowedMimeType } from './request-upload.dto';
import { CompleteUploadDto } from './complete-upload.dto';

describe('CompleteUploadDto', () => {
  const validPayload = {
    key: 'photos/family/photo/original.JPG',
    contentType: 'image/jpeg',
    checksum: 'checksum-123',
  };

  it('normalizes image/jpg to image/jpeg', async () => {
    const dto = plainToInstance(CompleteUploadDto, {
      ...validPayload,
      contentType: 'image/jpg',
    });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.contentType).toBe(AllowedMimeType.JPEG);
  });

  it('normalizes MIME type casing before validation', async () => {
    const dto = plainToInstance(CompleteUploadDto, {
      ...validPayload,
      contentType: 'IMAGE/JPEG',
    });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.contentType).toBe(AllowedMimeType.JPEG);
  });

  it('accepts supported video MIME types', async () => {
    for (const contentType of ['video/mp4', 'video/quicktime', 'video/webm']) {
      const dto = plainToInstance(CompleteUploadDto, {
        ...validPayload,
        key: 'photos/family/photo/original.mp4',
        contentType,
      });

      const errors = await validate(dto);

      expect(errors).toHaveLength(0);
    }
  });
});
