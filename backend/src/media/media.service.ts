import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { S3Config } from './s3.config';
import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';
import {
  AllowedMimeType,
  RequestUploadDto,
  normalizeAllowedMimeType,
} from './dto/request-upload.dto';
import { CompleteUploadDto } from './dto/complete-upload.dto';
import { QueryMediaDto } from './dto/query-media.dto';
import { QueueService } from '../common/queue.service';
import { FileValidationService } from '../common/file-validation.service';
import { PhotoAnalysisService } from '../ai/photo-analysis.service';
import { PhotoVectorService } from '../ai/photo-vector.service';

@Injectable()
export class MediaService {
  private readonly IMAGE_PROCESSING_QUEUE = 'image-processing';

  constructor(
    private prisma: PrismaService,
    private s3Config: S3Config,
    private queue: QueueService,
    private fileValidator: FileValidationService,
    private photoAnalysis: PhotoAnalysisService,
    private photoVectors: PhotoVectorService,
  ) {
    this.queue.registerQueue(this.IMAGE_PROCESSING_QUEUE);
  }

  private isVideoMimeType(mimeType: string): boolean {
    return mimeType.startsWith('video/');
  }

  private isImageMimeType(mimeType: string): boolean {
    return mimeType.startsWith('image/');
  }

  /**
   * Request a presigned URL for direct upload to S3
   */
  async requestUpload(
    userId: string,
    familyId: string,
    dto: RequestUploadDto,
  ) {
    // Verify user belongs to the family
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });

    if (!user || user.familyId !== familyId) {
      throw new ForbiddenException('您不是该家庭的成员');
    }

    // Check for duplicate by checksum
    const existingPhoto = await this.prisma.photo.findFirst({
      where: {
        familyId,
        checksum: dto.checksum,
      },
    });

    if (existingPhoto) {
      return {
        duplicate: true,
        photoId: existingPhoto.id,
        message: '该照片已存在',
      };
    }

    const contentType = normalizeAllowedMimeType(dto.contentType) as AllowedMimeType;

    // Generate unique key for S3
    const photoId = uuidv4();
    const extension = dto.filename.split('.').pop()?.toLowerCase();
    const key = `photos/${familyId}/${photoId}/original${extension ? '.' + extension : ''}`;

    // Generate presigned URL for PUT operation (valid for 15 minutes)
    const command = new PutObjectCommand({
      Bucket: this.s3Config.getBucketName(),
      Key: key,
      ContentType: contentType,
      Metadata: {
        originalFilename: dto.filename,
        uploaderId: userId,
        familyId: familyId,
      },
    });

    const uploadUrl = await getSignedUrl(this.s3Config.getClient(), command, {
      expiresIn: 900, // 15 minutes
    });

    return {
      uploadUrl,
      key,
      photoId,
      expiresIn: 900,
    };
  }

  /**
   * Process image in background queue
   */
  private async processImage(key: string, checksum: string, childId: string | undefined) {
    try {
      // Download the original image from S3
      const getObjectCommand = new GetObjectCommand({
        Bucket: this.s3Config.getBucketName(),
        Key: key,
      });

      const response = await this.s3Config.getClient().send(getObjectCommand);
      const originalBuffer = await this.streamToBuffer(response.Body);

      // Parallel image processing with Sharp
      const image = sharp(originalBuffer);
      const [metadata, resizedBuffer, thumbnailBuffer] = await Promise.all([
        image.metadata(),
        image
          .clone()
          .resize(1920, 1920, {
            fit: 'inside',
            withoutEnlargement: true,
          })
          .jpeg({ quality: 85 })
          .toBuffer(),
        image
          .clone()
          .resize(400, 400, {
            fit: 'inside',
            withoutEnlargement: false,
          })
          .jpeg({ quality: 80 })
          .toBuffer(),
      ]);

      // Parallel upload to S3
      const resizedKey = key.replace('/original', '/resized');
      const thumbKey = key.replace('/original', '/thumb');
      await Promise.all([
        this.s3Config.getClient().send(
          new PutObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: resizedKey,
            Body: resizedBuffer,
            ContentType: 'image/jpeg',
          }),
        ),
        this.s3Config.getClient().send(
          new PutObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: thumbKey,
            Body: thumbnailBuffer,
            ContentType: 'image/jpeg',
          }),
        ),
      ]);

      // Find photo by originalKey and update with processed keys
      const photo = await this.prisma.photo.findFirst({
        where: { originalKey: key },
      });

      if (photo) {
        await this.prisma.photo.update({
          where: { id: photo.id },
          data: {
            resizedKey,
            thumbKey,
            fileSize: originalBuffer.length,
            mimeType: metadata.format || 'image/jpeg',
            childId: childId || null,
          },
        });
      }
    } catch (error) {
      throw new BadRequestException('文件处理失败: ' + error.message);
    }
  }

  /**
   * Complete upload and queue photo processing
   */
  async completeUpload(
    userId: string,
    familyId: string,
    dto: CompleteUploadDto,
  ) {
    // Verify user belongs to the family
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });

    if (!user || user.familyId !== familyId) {
      throw new ForbiddenException('您不是该家庭的成员');
    }

    // Get the uploaded file from S3 to verify and process
    const originalKey = dto.key;
    const contentType = normalizeAllowedMimeType(dto.contentType) as AllowedMimeType;

    try {
      // Download the original image
      const getObjectCommand = new GetObjectCommand({
        Bucket: this.s3Config.getBucketName(),
        Key: originalKey,
      });

      const response = await this.s3Config.getClient().send(getObjectCommand);
      const originalBuffer = await this.streamToBuffer(response.Body);

      // 🔒 SECURITY: Validate file type using magic numbers
      // This prevents malicious file uploads with fake MIME types
      try {
        this.fileValidator.validateFileByMagicNumber(
          originalBuffer,
          contentType,
        );
      } catch (error) {
        // Delete invalid file from S3
        await this.s3Config.getClient().send(
          new DeleteObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: originalKey,
          }),
        );
        throw error;
      }

      if (this.isVideoMimeType(contentType)) {
        const photo = await this.prisma.photo.create({
          data: {
            id: uuidv4(),
            familyId,
            childId: dto.childId || null,
            uploaderId: userId,
            originalKey,
            resizedKey: null,
            thumbKey: null,
            checksum: dto.checksum,
            fileSize: originalBuffer.length,
            mimeType: contentType,
            takenAt: dto.takenAt ? new Date(dto.takenAt) : null,
            description: dto.description || null,
            analysisStatus: null,
          },
        });

        if (dto.tags && dto.tags.length > 0) {
          await this.prisma.photoTag.createMany({
            data: dto.tags.map((tag) => ({
              photoId: photo.id,
              tag,
            })),
          });
        }

        return {
          id: photo.id,
          originalKey: photo.originalKey,
          resizedKey: photo.resizedKey,
          thumbKey: photo.thumbKey,
          description: photo.description,
          analysisStatus: photo.analysisStatus,
          analyzedAt: photo.analyzedAt,
        };
      }

      if (!this.isImageMimeType(contentType)) {
        throw new BadRequestException(`Unsupported MIME type: ${contentType}`);
      }

      // 🔒 SECURITY: Verify it's a valid image using Sharp
      const image = sharp(originalBuffer);
      const metadata = await image.metadata();

      // Verify format matches declared content type
      const formatToMimeType: Record<string, string> = {
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
        heif: 'image/heic',
        heic: 'image/heic',
      };

      const detectedMimeType = formatToMimeType[metadata.format || ''];

      if (!detectedMimeType || detectedMimeType !== contentType) {
        // Delete invalid file from S3
        await this.s3Config.getClient().send(
          new DeleteObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: originalKey,
          }),
        );

        throw new BadRequestException(
          `Image format mismatch: declared ${contentType}, detected ${detectedMimeType || 'unknown'}`,
        );
      }

      // Parallel image processing with Sharp
      const processImage = sharp(originalBuffer);
      const [processMetadata, resizedBuffer, thumbnailBuffer] = await Promise.all([
        processImage.metadata(),
        processImage
          .clone()
          .resize(1920, 1920, {
            fit: 'inside',
            withoutEnlargement: true,
          })
          .jpeg({ quality: 85 })
          .toBuffer(),
        processImage
          .clone()
          .resize(400, 400, {
            fit: 'inside',
            withoutEnlargement: false,
          })
          .jpeg({ quality: 80 })
          .toBuffer(),
      ]);

      // Parallel upload to S3
      const resizedKey = originalKey.replace('/original', '/resized');
      const thumbKey = originalKey.replace('/original', '/thumb');
      await Promise.all([
        this.s3Config.getClient().send(
          new PutObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: resizedKey,
            Body: resizedBuffer,
            ContentType: 'image/jpeg',
          }),
        ),
        this.s3Config.getClient().send(
          new PutObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: thumbKey,
            Body: thumbnailBuffer,
            ContentType: 'image/jpeg',
          }),
        ),
      ]);

      // Save photo metadata to database
      const photo = await this.prisma.photo.create({
        data: {
          id: uuidv4(),
          familyId,
          childId: dto.childId || null,  // 支持关联到孩子
          uploaderId: userId,
          originalKey,
          resizedKey,
          thumbKey,
          checksum: dto.checksum,
          fileSize: originalBuffer.length,
          mimeType: metadata.format || 'image/jpeg',
          takenAt: dto.takenAt ? new Date(dto.takenAt) : null,
          description: dto.description || null,
          analysisStatus: this.photoAnalysis.isEnabled() ? 'PENDING' : null,
        },
      });

      // Add tags if provided
      if (dto.tags && dto.tags.length > 0) {
        await this.prisma.photoTag.createMany({
          data: dto.tags.map((tag) => ({
            photoId: photo.id,
            tag,
          })),
        });
      }

      await this.photoAnalysis.queuePhotoAnalysis({
        photoId: photo.id,
        familyId: photo.familyId,
        childId: photo.childId,
        uploadedAt: photo.uploadedAt,
        imageBuffer: originalBuffer,
        mimeType: contentType,
      });

      return {
        id: photo.id,
        originalKey: photo.originalKey,
        resizedKey: photo.resizedKey,
        thumbKey: photo.thumbKey,
        description: photo.description,
        analysisStatus: photo.analysisStatus,
        analyzedAt: photo.analyzedAt,
      };
    } catch (error) {
      throw new BadRequestException('文件处理失败: ' + error.message);
    }
  }

  /**
   * Get photos with pagination and filtering
   */
  async getPhotos(familyId: string, query: QueryMediaDto) {
    const where: any = {
      familyId,
    };

    // Filter by child if specified
    if (query.childId) {
      where.childId = query.childId;
    }

    // Date range filter
    if (query.startDate || query.endDate) {
      where.takenAt = {};
      if (query.startDate) {
        where.takenAt.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        where.takenAt.lte = new Date(query.endDate);
      }
    }

    if (query.q?.trim()) {
      return this.searchPhotos(familyId, query, where);
    }

    const orderBy: any = {};
    if (query.sortBy === 'takenAt') {
      orderBy.takenAt = query.sortOrder;
    } else {
      orderBy.uploadedAt = query.sortOrder;
    }

    const [total, photos] = await this.prisma.$transaction([
      this.prisma.photo.count({ where }),
      this.prisma.photo.findMany({
        where,
        orderBy,
        skip: ((query.page || 1) - 1) * (query.limit || 50),
        take: query.limit || 50,
        select: {
          id: true,
          familyId: true,
          childId: true,
          uploaderId: true,
          originalKey: true,
          resizedKey: true,
          thumbKey: true,
          takenAt: true,
          uploadedAt: true,
          fileSize: true,
          mimeType: true,
          checksum: true,
          description: true,
          analysisStatus: true,
          analyzedAt: true,
          tags: { select: { tag: true } },
        },
      }),
    ]);

    return {
      data: photos.map((photo) => ({
        id: photo.id,
        familyId: photo.familyId,
        childId: photo.childId,
        uploaderId: photo.uploaderId,
        originalKey: photo.originalKey,
        resizedKey: photo.resizedKey,
        thumbKey: photo.thumbKey,
        takenAt: photo.takenAt,
        uploadedAt: photo.uploadedAt,
        checksum: photo.checksum,
        fileSize: photo.fileSize,
        mimeType: photo.mimeType,
        description: photo.description,
        analysisStatus: photo.analysisStatus,
        analyzedAt: photo.analyzedAt,
        tags: photo.tags.map((t) => t.tag),
      })),
      meta: {
        total,
        page: query.page || 1,
        limit: query.limit || 50,
        totalPages: Math.ceil(total / (query.limit || 50)),
      },
    };
  }

  /**
   * Get a single photo by ID
   */
  async getPhoto(userId: string, photoId: string) {
    const photo = await this.prisma.photo.findUnique({
      where: { id: photoId },
      select: {
        id: true,
        familyId: true,
        childId: true,
        uploaderId: true,
        originalKey: true,
        resizedKey: true,
        thumbKey: true,
        takenAt: true,
        uploadedAt: true,
        fileSize: true,
        mimeType: true,
        checksum: true,
        description: true,
        analysisStatus: true,
        analyzedAt: true,
        tags: { select: { tag: true } },
      },
    });

    if (!photo) {
      throw new NotFoundException('照片不存在');
    }

    // Verify user belongs to the family
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });

    if (!user || user.familyId !== photo.familyId) {
      throw new ForbiddenException('您无权查看此照片');
    }

    return {
      id: photo.id,
      familyId: photo.familyId,
      childId: photo.childId,
      uploaderId: photo.uploaderId,
      originalKey: photo.originalKey,
      resizedKey: photo.resizedKey,
      thumbKey: photo.thumbKey,
      takenAt: photo.takenAt,
      uploadedAt: photo.uploadedAt,
      checksum: photo.checksum,
      fileSize: photo.fileSize,
      mimeType: photo.mimeType,
      description: photo.description,
      analysisStatus: photo.analysisStatus,
      analyzedAt: photo.analyzedAt,
      tags: photo.tags.map((t) => t.tag),
    };
  }

  /**
   * Get a presigned URL for viewing a photo
   */
  async getPhotoUrl(userId: string, photoId: string, size: 'original' | 'resized' | 'thumb' = 'resized') {
    const photo = await this.getPhoto(userId, photoId);

    const key =
      size === 'original'
        ? photo.originalKey
        : size === 'thumb'
          ? photo.thumbKey || photo.originalKey
          : photo.resizedKey || photo.originalKey;

    if (!key) {
      throw new BadRequestException('照片文件不存在');
    }

    const command = new GetObjectCommand({
      Bucket: this.s3Config.getBucketName(),
      Key: key,
    });

    const url = await getSignedUrl(this.s3Config.getClient(), command, {
      expiresIn: 3600, // 1 hour
    });

    return { url };
  }

  /**
   * Delete a photo
   */
  async deletePhoto(userId: string, photoId: string) {
    const photo = await this.prisma.photo.findUnique({
      where: { id: photoId },
    });

    if (!photo) {
      throw new NotFoundException('照片不存在');
    }

    // Verify user belongs to the family
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });

    if (!user || user.familyId !== photo.familyId) {
      throw new ForbiddenException('您无权删除此照片');
    }

    // Only uploader can delete
    if (photo.uploaderId !== userId) {
      throw new ForbiddenException('您无权删除此照片');
    }

    // Delete from S3
    try {
      await Promise.all([
        this.s3Config.getClient().send(
          new DeleteObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: photo.originalKey,
          }),
        ),
        this.s3Config.getClient().send(
          new DeleteObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: photo.resizedKey || '',
          }),
        ),
        this.s3Config.getClient().send(
          new DeleteObjectCommand({
            Bucket: this.s3Config.getBucketName(),
            Key: photo.thumbKey || '',
          }),
        ),
      ]);
    } catch (error) {
      // Log error but continue with database deletion
      console.error('Failed to delete from S3:', error);
    }

    // Delete from database (cascade will delete tags)
    await this.prisma.photo.delete({
      where: { id: photoId },
    });

    try {
      await this.photoVectors.deletePhotoVector(photoId);
    } catch (error) {
      console.error('Failed to delete photo vector:', error);
    }

    return { message: '照片已删除' };
  }

  private async searchPhotos(
    familyId: string,
    query: QueryMediaDto,
    baseWhere: any,
  ) {
    const searchText = query.q?.trim() || '';
    const searchLimit = this.photoAnalysis.getSearchLimit();
    const page = query.page || 1;
    const limit = query.limit || 50;

    const semanticMatches = await this.photoAnalysis.searchPhotos(
      familyId,
      searchText,
      searchLimit,
      query.childId,
    );
    const semanticIds = semanticMatches.map((match) => match.photoId);

    const select = {
      id: true,
      familyId: true,
      childId: true,
      uploaderId: true,
      originalKey: true,
      resizedKey: true,
      thumbKey: true,
      takenAt: true,
      uploadedAt: true,
      fileSize: true,
      mimeType: true,
      checksum: true,
      description: true,
      analysisStatus: true,
      analyzedAt: true,
      tags: { select: { tag: true } },
    };

    const [semanticPhotos, textPhotos] = await Promise.all([
      semanticIds.length > 0
        ? this.prisma.photo.findMany({
            where: {
              ...baseWhere,
              id: { in: semanticIds },
            },
            select,
          })
        : Promise.resolve([] as any[]),
      this.prisma.photo.findMany({
        where: {
          ...baseWhere,
          description: {
            contains: searchText,
            mode: 'insensitive',
          },
        },
        take: searchLimit,
        select,
      }),
    ]);

    const byId = new Map(semanticPhotos.map((photo) => [photo.id, photo]));
    const seen = new Set<string>();
    const merged: any[] = [];

    for (const photoId of semanticIds) {
      const photo = byId.get(photoId);
      if (photo && !seen.has(photo.id)) {
        seen.add(photo.id);
        merged.push(photo);
      }
    }

    for (const photo of textPhotos) {
      if (!seen.has(photo.id)) {
        seen.add(photo.id);
        merged.push(photo);
      }
    }

    const offset = (page - 1) * limit;
    const pagedPhotos = merged.slice(offset, offset + limit);

    return {
      data: pagedPhotos.map((photo) => this.toPhotoResponse(photo)),
      meta: {
        total: merged.length,
        page,
        limit,
        totalPages: Math.ceil(merged.length / limit),
      },
    };
  }

  private toPhotoResponse(photo: any) {
    return {
      id: photo.id,
      familyId: photo.familyId,
      childId: photo.childId,
      uploaderId: photo.uploaderId,
      originalKey: photo.originalKey,
      resizedKey: photo.resizedKey,
      thumbKey: photo.thumbKey,
      takenAt: photo.takenAt,
      uploadedAt: photo.uploadedAt,
      checksum: photo.checksum,
      fileSize: photo.fileSize,
      mimeType: photo.mimeType,
      description: photo.description,
      analysisStatus: photo.analysisStatus,
      analyzedAt: photo.analyzedAt,
      tags: photo.tags.map((t: { tag: string }) => t.tag),
    };
  }

  /**
   * Helper: Convert stream to buffer
   */
  private async streamToBuffer(stream: any): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('error', reject);
      stream.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }
}
