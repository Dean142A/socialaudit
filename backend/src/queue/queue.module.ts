import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueService } from './queue.service';
import { QueueProcessor } from './queue.processor';
import { AiModule } from '../ai/ai.module';
import { EmailModule } from '../email/email.module';
import { ReportGeneratorModule } from '../report-generator/report-generator.module';
import { OcrModule } from '../ocr/ocr.module';
import { REPORT_QUEUE_NAME } from './queue.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: REPORT_QUEUE_NAME }),
    AiModule,
    EmailModule,
    ReportGeneratorModule,
    OcrModule,
  ],
  providers: [QueueService, QueueProcessor],
  exports: [QueueService],
})
export class QueueModule {}
