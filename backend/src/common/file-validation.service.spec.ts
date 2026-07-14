import { BadRequestException } from '@nestjs/common';
import { FileValidationService } from './file-validation.service';
import { AllowedMimeType } from '../media/dto/request-upload.dto';

describe('FileValidationService', () => {
  let service: FileValidationService;

  beforeEach(() => {
    service = new FileValidationService();
  });

  it('accepts MP4-family video files by ftyp signature', () => {
    const buffer = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from('ftypmp42'),
      Buffer.alloc(16),
    ]);

    expect(service.validateFileByMagicNumber(buffer, AllowedMimeType.MP4)).toBe(true);
    expect(service.validateFileByMagicNumber(buffer, AllowedMimeType.QUICKTIME)).toBe(true);
  });

  it('accepts WebM files by EBML signature', () => {
    const buffer = Buffer.concat([
      Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
      Buffer.alloc(16),
    ]);

    expect(service.validateFileByMagicNumber(buffer, AllowedMimeType.WEBM)).toBe(true);
  });

  it('rejects video files with mismatched signatures', () => {
    const buffer = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x00, 0x00, 0x00, 0x00]);

    expect(() =>
      service.validateFileByMagicNumber(buffer, AllowedMimeType.MP4),
    ).toThrow(BadRequestException);
  });
});
