import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async getReport(reportId: string, userId: string, userRole: Role) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { audit: true },
    });
    if (!report) throw new NotFoundException('Report not found');
    if (userRole !== Role.ADMIN && report.audit.createdById !== userId) {
      throw new ForbiddenException('Access denied');
    }
    return report;
  }

  async getDownloadPath(reportId: string, format: 'pdf' | 'excel' | 'docx', userId: string, userRole: Role) {
    const report = await this.getReport(reportId, userId, userRole);
    const filePath = format === 'pdf' ? report.pdfPath : format === 'excel' ? report.excelPath : report.docxPath;
    if (!filePath) throw new NotFoundException(`No ${format} file available for this report`);
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) throw new NotFoundException('File not found on disk');
    return { path: fullPath, filename: `report-${report.audit.platform}-${report.type}.${format === 'excel' ? 'xlsx' : format}` };
  }

  async updateReportContent(reportId: string, userId: string, userRole: Role, contentJson: Record<string, unknown>) {
    const report = await this.getReport(reportId, userId, userRole);
    if (userRole !== Role.ADMIN) throw new ForbiddenException('Only admins can override report content');
    const merged = { ...(report.contentJson as Record<string, unknown>), ...contentJson };
    return this.prisma.report.update({
      where: { id: reportId },
      data: { contentJson: merged as object },
    });
  }
}
