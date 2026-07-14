import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../common/queue.service';
import { ClipVisionService } from './clip-vision.service';
import { PhotoVectorMatch, PhotoVectorService } from './photo-vector.service';

interface PhotoAnalysisJob {
  photoId: string;
  familyId: string;
  childId?: string | null;
  uploadedAt: Date;
  imageBuffer: Buffer;
  mimeType: string;
}

@Injectable()
export class PhotoAnalysisService {
  private readonly logger = new Logger(PhotoAnalysisService.name);
  private readonly queueName = 'photo-analysis';

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly clip: ClipVisionService,
    private readonly vectors: PhotoVectorService,
    private readonly config: ConfigService,
  ) {
    this.queue.registerQueue(this.queueName);
  }

  isEnabled(): boolean {
    return this.clip.isAnalysisEnabled();
  }

  async queuePhotoAnalysis(job: PhotoAnalysisJob): Promise<void> {
    if (!this.isEnabled()) {
      return;
    }

    await this.queue.add(this.queueName, job, (data) => this.analyzePhoto(data));
  }

  async searchPhotos(
    familyId: string,
    query: string,
    limit: number,
    childId?: string,
  ): Promise<PhotoVectorMatch[]> {
    if (!this.clip.isEmbeddingEnabled() || !this.vectors.isEnabled()) {
      return [];
    }

    try {
      const embedding = await this.clip.embedText(query);
      return this.vectors.searchPhotos(familyId, embedding, limit, childId);
    } catch (error) {
      this.logger.warn(
        `Semantic photo search failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  private async analyzePhoto(job: PhotoAnalysisJob): Promise<void> {
    try {
      const description = await this.clip.describeImage(
        job.imageBuffer,
        job.mimeType,
      );

      await this.prisma.photo.update({
        where: { id: job.photoId },
        data: {
          description,
          analysisStatus: 'COMPLETED',
          analyzedAt: new Date(),
        },
      });

      await this.tryIndexDescription(job, description);
    } catch (error) {
      this.logger.warn(
        `Photo analysis failed for ${job.photoId}: ${error instanceof Error ? error.message : String(error)}`,
      );

      await this.prisma.photo.update({
        where: { id: job.photoId },
        data: {
          analysisStatus: 'FAILED',
          analyzedAt: new Date(),
        },
      });
    }
  }

  private async tryIndexDescription(
    job: PhotoAnalysisJob,
    description: string,
  ): Promise<void> {
    if (!this.clip.isEmbeddingEnabled() || !this.vectors.isEnabled()) {
      return;
    }

    try {
      const embedding = await this.clip.embedText(description);
      await this.vectors.upsertPhotoVector({
        photoId: job.photoId,
        familyId: job.familyId,
        childId: job.childId,
        uploadedAt: job.uploadedAt,
        description,
        embedding,
      });
    } catch (error) {
      this.logger.warn(
        `Photo vector indexing failed for ${job.photoId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  getSearchLimit(): number {
    return Math.max(
      1,
      Number(this.config.get<string>('PHOTO_SEARCH_MAX_RESULTS', '200')) || 200,
    );
  }
}
