import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { REPORT_QUEUE_NAME } from './queue.service';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { ReportGeneratorService } from '../report-generator/report-generator.service';
import { EmailService } from '../email/email.service';
import { OcrService } from '../ocr/ocr.service';
import { CacheService } from '../cache/cache.service';
import * as path from 'path';

@Processor(REPORT_QUEUE_NAME)
export class QueueProcessor extends WorkerHost {
  constructor(
    private prisma: PrismaService,
    private ai: AiService,
    private reportGenerator: ReportGeneratorService,
    private email: EmailService,
    private ocr: OcrService,
    private cache: CacheService,
  ) {
    super();
  }

  async process(job: Job<{ auditId: string; userId: string; contentPlanDays?: 7 | 14 | 30 | 90 }, void, string>): Promise<void> {
    const { auditId, userId, contentPlanDays = 7 } = job.data;
    try {
      let audit = await this.prisma.audit.findUnique({
        where: { id: auditId },
        include: { metrics: true, screenshots: true, creator: true },
      });
      if (!audit) {
        await this.prisma.audit.update({ where: { id: auditId }, data: { status: 'failed' } });
        return;
      }

      for (const screenshot of audit.screenshots) {
        if (screenshot.ocrText) continue;
        const text = await this.ocr.extractText(screenshot.path);
        if (text) await this.prisma.screenshot.update({ where: { id: screenshot.id }, data: { ocrText: text } });
      }
      audit = await this.prisma.audit.findUnique({
        where: { id: auditId },
        include: { metrics: true, screenshots: true, creator: true },
      }) as typeof audit;

      const result = await this.ai.generateAuditAndContentPlan(audit!, contentPlanDays);

      const uploadDir = globalThis.process.env.UPLOAD_PATH || path.join(globalThis.process.cwd(), 'uploads');
      const reportDir = path.join(uploadDir, 'reports', auditId);
      const { pdfPath, excelPath, docxPath } = await this.reportGenerator.generateAll(
        result,
        audit,
        reportDir,
      );

      const contentPlan = result.contentPlan || {};
      await this.prisma.report.createMany({
        data: [
          {
            auditId,
            type: 'audit',
            contentJson: result.auditReport as object,
            pdfPath: pdfPath || undefined,
            excelPath: excelPath || undefined,
            docxPath: docxPath || undefined,
          },
          {
            auditId,
            type: 'content_plan',
            contentJson: contentPlan as object,
          },
        ],
      });

      await this.prisma.audit.update({
        where: { id: auditId },
        data: { status: 'completed' },
      });
      this.cache.delete(`audits:one:${auditId}`);
      this.cache.deleteByPrefix('audits:list:');

      const baseUrl = globalThis.process.env.FRONTEND_URL || 'http://localhost:3000';
      const reportId = (await this.prisma.report.findFirst({ where: { auditId, type: 'audit' } }))?.id;
      const downloadUrl = reportId ? `${globalThis.process.env.API_URL || 'http://localhost:3001'}/api/reports/${reportId}/download?format=pdf` : null;
      await this.email.sendReportReady(audit.creator.email, audit.creator.name, audit.platform, baseUrl, downloadUrl);
    } catch (err) {
      console.error('Report generation failed:', err);
      await this.prisma.audit.update({ where: { id: auditId }, data: { status: 'failed' } });
      throw err;
    }
  }
}
