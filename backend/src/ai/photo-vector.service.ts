import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DataType,
  IndexType,
  MetricType,
  MilvusClient,
  ResStatus,
} from '@zilliz/milvus2-sdk-node';

export interface PhotoVectorMatch {
  photoId: string;
  score: number;
}

interface UpsertPhotoVectorInput {
  photoId: string;
  familyId: string;
  childId?: string | null;
  uploadedAt: Date;
  description: string;
  embedding: number[];
}

@Injectable()
export class PhotoVectorService implements OnModuleInit {
  private readonly logger = new Logger(PhotoVectorService.name);
  private client?: MilvusClient;
  private ready = false;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    if (!this.isEnabled()) {
      this.logger.warn('Milvus vector search is not configured');
      return;
    }

    try {
      await this.ensureReady();
    } catch (error) {
      this.logger.warn(
        `Milvus initialization failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  isEnabled(): boolean {
    return Boolean(this.address) && this.dimension > 0;
  }

  async upsertPhotoVector(input: UpsertPhotoVectorInput): Promise<void> {
    if (!this.isEnabled()) return;
    if (input.embedding.length !== this.dimension) {
      throw new Error(
        `Embedding dimension mismatch: expected ${this.dimension}, got ${input.embedding.length}`,
      );
    }

    await this.ensureReady();
    const result = await this.getClient().upsert({
      collection_name: this.collectionName,
      data: [
        {
          photoId: input.photoId,
          familyId: input.familyId,
          childId: input.childId || '',
          uploadedAt: input.uploadedAt.getTime(),
          description: input.description.slice(0, 2000),
          embedding: input.embedding,
        },
      ],
    });

    this.assertStatus(result.status, 'upsert photo vector');
  }

  async searchPhotos(
    familyId: string,
    embedding: number[],
    limit: number,
    childId?: string,
  ): Promise<PhotoVectorMatch[]> {
    if (!this.isEnabled()) return [];
    if (embedding.length !== this.dimension) {
      throw new Error(
        `Search embedding dimension mismatch: expected ${this.dimension}, got ${embedding.length}`,
      );
    }

    await this.ensureReady();

    const result = await this.getClient().search({
      collection_name: this.collectionName,
      anns_field: 'embedding',
      data: embedding,
      limit,
      output_fields: ['photoId', 'familyId', 'childId'],
      filter: this.buildFilter(familyId, childId),
      metric_type: MetricType.COSINE,
      params: { ef: 64 },
    });

    this.assertStatus(result.status, 'search photo vectors');

    const rows = Array.isArray(result.results) ? result.results : [];
    return rows
      .map((row) => ({
        photoId: String(row.photoId || row.id || ''),
        score: Number(row.score || 0),
      }))
      .filter((row) => row.photoId);
  }

  async deletePhotoVector(photoId: string): Promise<void> {
    if (!this.isEnabled()) return;

    await this.ensureReady();
    const result = await this.getClient().delete({
      collection_name: this.collectionName,
      ids: [photoId],
    });

    this.assertStatus(result.status, 'delete photo vector');
  }

  private async ensureReady(): Promise<void> {
    if (this.ready) return;

    const client = this.getClient();
    const exists = await client.hasCollection({
      collection_name: this.collectionName,
    });

    this.assertStatus(exists.status, 'check Milvus collection');

    if (!exists.value) {
      const createStatus = await client.createCollection({
        collection_name: this.collectionName,
        description: 'Baby album photo description embeddings',
        fields: [
          {
            name: 'photoId',
            data_type: DataType.VarChar,
            is_primary_key: true,
            max_length: 64,
          },
          {
            name: 'familyId',
            data_type: DataType.VarChar,
            max_length: 64,
          },
          {
            name: 'childId',
            data_type: DataType.VarChar,
            max_length: 64,
          },
          {
            name: 'uploadedAt',
            data_type: DataType.Int64,
          },
          {
            name: 'description',
            data_type: DataType.VarChar,
            max_length: 2048,
          },
          {
            name: 'embedding',
            data_type: DataType.FloatVector,
            dim: this.dimension,
          },
        ],
      });
      this.assertStatus(createStatus, 'create Milvus collection');

      const indexStatus = await client.createIndex({
        collection_name: this.collectionName,
        field_name: 'embedding',
        index_type: IndexType.HNSW,
        metric_type: MetricType.COSINE,
        params: { M: 16, efConstruction: 200 },
      });
      this.assertStatus(indexStatus, 'create Milvus index');
    }

    const loadStatus = await client.loadCollection({
      collection_name: this.collectionName,
    });
    this.assertStatus(loadStatus, 'load Milvus collection');

    this.ready = true;
  }

  private getClient(): MilvusClient {
    if (!this.client) {
      this.client = new MilvusClient({
        address: this.address,
        token: this.token || undefined,
        ssl: this.config.get<string>('MILVUS_SSL', 'false') === 'true',
        database: this.config.get<string>('MILVUS_DATABASE') || undefined,
        timeout: this.timeout,
      });
    }

    return this.client;
  }

  private buildFilter(familyId: string, childId?: string): string {
    const filters = [`familyId == "${this.escapeFilterValue(familyId)}"`];
    if (childId) {
      filters.push(`childId == "${this.escapeFilterValue(childId)}"`);
    }
    return filters.join(' && ');
  }

  private escapeFilterValue(value: string): string {
    return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  private assertStatus(status: ResStatus | undefined, action: string): void {
    const errorCode = status?.error_code;
    const ok =
      errorCode === undefined ||
      errorCode === 0 ||
      errorCode === '0' ||
      errorCode === 'Success';

    if (!ok) {
      throw new Error(
        `Failed to ${action}: ${status?.reason || status?.detail || errorCode}`,
      );
    }
  }

  private get address(): string {
    return this.config.get<string>('MILVUS_ADDRESS', '').trim();
  }

  private get token(): string {
    return this.config.get<string>('MILVUS_TOKEN', '').trim();
  }

  private get collectionName(): string {
    return this.config.get<string>('MILVUS_COLLECTION', 'photo_descriptions');
  }

  private get dimension(): number {
    return Number(this.config.get<string>('CLIP_EMBEDDING_DIM', '0'));
  }

  private get timeout(): number {
    const timeout = Number(
      this.config.get<string>('MILVUS_TIMEOUT_MS', '10000'),
    );
    return Number.isFinite(timeout) && timeout > 0 ? timeout : 10000;
  }
}
