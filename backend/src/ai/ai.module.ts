import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { QueueService } from '../common/queue.service';
import { ClipVisionService } from './clip-vision.service';
import { PhotoAnalysisService } from './photo-analysis.service';
import { PhotoVectorService } from './photo-vector.service';

@Module({
  imports: [ConfigModule, PrismaModule],
  providers: [
    QueueService,
    ClipVisionService,
    PhotoAnalysisService,
    PhotoVectorService,
  ],
  exports: [ClipVisionService, PhotoAnalysisService, PhotoVectorService],
})
export class AiModule {}
