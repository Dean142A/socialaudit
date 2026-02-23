import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

export const REPORT_QUEUE_NAME = 'report-generation';

@Injectable()
export class QueueService {
  constructor(
    @InjectQueue(REPORT_QUEUE_NAME)
    private queue: Queue,
  ) {}

  async addReportJob(auditId: string, userId: string, contentPlanDays: 7 | 14 | 30 | 90 = 7) {
    return this.queue.add('generate', { auditId, userId, contentPlanDays }, {
      attempts: 2,
      backoff: { type: 'exponential', delay: 5000 },
    });
  }
}
