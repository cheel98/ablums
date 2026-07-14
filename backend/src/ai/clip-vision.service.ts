import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ text?: string }>;
    };
  }>;
}

interface EmbeddingResponse {
  data?: Array<{
    embedding?: number[];
  }>;
}

@Injectable()
export class ClipVisionService {
  private readonly logger = new Logger(ClipVisionService.name);

  constructor(private readonly config: ConfigService) {}

  isAnalysisEnabled(): boolean {
    return (
      this.config.get<string>('CLIP_ANALYSIS_ENABLED', 'true') !== 'false' &&
      Boolean(this.baseUrl) &&
      Boolean(this.visionModel)
    );
  }

  isEmbeddingEnabled(): boolean {
    return (
      this.config.get<string>('CLIP_ANALYSIS_ENABLED', 'true') !== 'false' &&
      Boolean(this.baseUrl) &&
      Boolean(this.embeddingModel)
    );
  }

  async describeImage(imageBuffer: Buffer, mimeType: string): Promise<string> {
    if (!this.isAnalysisEnabled()) {
      throw new Error('CLIP image analysis is not configured');
    }

    const imageDataUrl = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
    const response = await this.postJson<ChatCompletionResponse>(
      'chat/completions',
      {
        model: this.visionModel,
        messages: [
          {
            role: 'system',
            content:
              '你是家庭相册图片理解助手。请用简洁中文描述图片中的人物、场景、动作和重要物体，方便之后用中文搜索。',
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: '请生成一句自然的中文图片介绍，尽量包含可搜索关键词。',
              },
              {
                type: 'image_url',
                image_url: {
                  url: imageDataUrl,
                },
              },
            ],
          },
        ],
        temperature: 0.2,
        max_tokens: 160,
      },
    );

    const content = response.choices?.[0]?.message?.content;
    const description = Array.isArray(content)
      ? content.map((item) => item.text || '').join('').trim()
      : content?.trim();

    if (!description) {
      throw new Error('CLIP image analysis returned an empty description');
    }

    return description.slice(0, 2000);
  }

  async embedText(text: string): Promise<number[]> {
    if (!this.isEmbeddingEnabled()) {
      throw new Error('CLIP embedding API is not configured');
    }

    const response = await this.postJson<EmbeddingResponse>('embeddings', {
      model: this.embeddingModel,
      input: text,
    });

    const embedding = response.data?.[0]?.embedding;
    if (!embedding || embedding.length === 0) {
      throw new Error('CLIP embedding API returned an empty vector');
    }

    return embedding;
  }

  private async postJson<T>(endpoint: string, body: unknown): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.config.get<number>('CLIP_REQUEST_TIMEOUT_MS', 30000),
    );

    try {
      const response = await fetch(this.url(endpoint), {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(
          `CLIP API request failed with ${response.status}: ${message.slice(0, 500)}`,
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      this.logger.warn(
        `CLIP API request failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private url(endpoint: string): string {
    return `${this.baseUrl.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;
  }

  private get baseUrl(): string {
    return this.config.get<string>('CLIP_API_BASE_URL', '').trim();
  }

  private get visionModel(): string {
    return this.config.get<string>('CLIP_VISION_MODEL', '').trim();
  }

  private get embeddingModel(): string {
    return this.config.get<string>('CLIP_EMBEDDING_MODEL', '').trim();
  }

  private get headers(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const apiKey = this.config.get<string>('CLIP_API_KEY', '').trim();

    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    return headers;
  }
}
