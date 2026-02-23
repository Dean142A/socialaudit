import { Injectable } from '@nestjs/common';
import type { AuditReportResult } from '../ai/ai.service';
import type { Audit, Metric } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { Document, Packer, Paragraph, TextRun } from 'docx';

type AuditWithMetrics = Audit & { metrics: Metric | null };

export interface GenerateResult {
  auditReport: AuditReportResult;
  contentPlan?: {
    planDays: number;
    items: { day: number; caption: string; hashtags: string[]; format: string }[];
    keywords: string[];
    targetAudience: string;
  };
}

@Injectable()
export class ReportGeneratorService {
  async generateAll(
    result: GenerateResult,
    audit: AuditWithMetrics,
    reportDir: string,
  ): Promise<{ pdfPath?: string; excelPath?: string; docxPath?: string }> {
    if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

    const pdfPath = await this.generatePdf(result, audit, reportDir);
    const excelPath = await this.generateExcel(result, audit, reportDir);
    const docxPath = await this.generateDocx(result, audit, reportDir);

    return {
      pdfPath: pdfPath || undefined,
      excelPath: excelPath || undefined,
      docxPath: docxPath || undefined,
    };
  }

  private async generatePdf(result: GenerateResult, audit: AuditWithMetrics, reportDir: string): Promise<string | null> {
    const filePath = path.join(reportDir, `audit-${audit.id}.pdf`);
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(filePath);
      doc.pipe(stream);

      doc.fontSize(20).text('Social Media Audit Report', { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text(`Platform: ${audit.platform} | ${audit.profileUrl}`);
      doc.moveDown();
      doc.text(result.auditReport.summary);
      doc.moveDown();
      doc.fontSize(14).text('Strengths');
      result.auditReport.strengths.forEach((s) => doc.fontSize(11).text(`• ${s}`));
      doc.moveDown();
      doc.fontSize(14).text('Weaknesses');
      result.auditReport.weaknesses.forEach((w) => doc.fontSize(11).text(`• ${w}`));
      doc.moveDown();
      doc.fontSize(14).text('Recommendations');
      result.auditReport.recommendations.forEach((r) => doc.fontSize(11).text(`• ${r}`));
      doc.moveDown();
      doc.fontSize(14).text('Keywords: ' + result.auditReport.keywords.join(', '));
      doc.text('Target audience: ' + result.auditReport.targetAudience);

      doc.end();
      stream.on('finish', () => resolve(filePath));
      stream.on('error', reject);
    });
  }

  private async generateExcel(result: GenerateResult, audit: AuditWithMetrics, reportDir: string): Promise<string | null> {
    const filePath = path.join(reportDir, `audit-${audit.id}.xlsx`);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Audit');
    ws.columns = [
      { header: 'Section', width: 20 },
      { header: 'Content', width: 60 },
    ];
    ws.addRow(['Platform', audit.platform]);
    ws.addRow(['Profile URL', audit.profileUrl]);
    ws.addRow(['Summary', result.auditReport.summary]);
    ws.addRow([]);
    ws.addRow(['Strengths', '']);
    result.auditReport.strengths.forEach((s) => ws.addRow(['', s]));
    ws.addRow(['Weaknesses', '']);
    result.auditReport.weaknesses.forEach((w) => ws.addRow(['', w]));
    ws.addRow(['Recommendations', '']);
    result.auditReport.recommendations.forEach((r) => ws.addRow(['', r]));
    ws.addRow(['Keywords', result.auditReport.keywords.join(', ')]);
    ws.addRow(['Target audience', result.auditReport.targetAudience]);

    if (result.contentPlan?.items?.length) {
      const planSheet = wb.addWorksheet('Content Plan');
      planSheet.columns = [
        { header: 'Day', width: 8 },
        { header: 'Format', width: 15 },
        { header: 'Caption', width: 50 },
        { header: 'Hashtags', width: 30 },
      ];
      result.contentPlan.items.forEach((i) => planSheet.addRow([i.day, i.format, i.caption, (i.hashtags || []).join(' ')]));
    }

    await wb.xlsx.writeFile(filePath);
    return filePath;
  }

  private async generateDocx(result: GenerateResult, audit: AuditWithMetrics, reportDir: string): Promise<string | null> {
    const filePath = path.join(reportDir, `audit-${audit.id}.docx`);
    const children: Paragraph[] = [
      new Paragraph({
        children: [new TextRun({ text: 'Social Media Audit Report', bold: true, size: 32 })],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({ text: `Platform: ${audit.platform} | ${audit.profileUrl}` }),
      new Paragraph({ text: result.auditReport.summary }),
      new Paragraph({ text: '' }),
      new Paragraph({ children: [new TextRun({ text: 'Strengths', bold: true })] }),
      ...result.auditReport.strengths.map((s) => new Paragraph({ text: `• ${s}` })),
      new Paragraph({ children: [new TextRun({ text: 'Weaknesses', bold: true })] }),
      ...result.auditReport.weaknesses.map((w) => new Paragraph({ text: `• ${w}` })),
      new Paragraph({ children: [new TextRun({ text: 'Recommendations', bold: true })] }),
      ...result.auditReport.recommendations.map((r) => new Paragraph({ text: `• ${r}` })),
      new Paragraph({ text: `Keywords: ${result.auditReport.keywords.join(', ')}` }),
      new Paragraph({ text: `Target audience: ${result.auditReport.targetAudience}` }),
    ];
    const doc = new Document({ sections: [{ properties: {}, children }] });
    await Packer.toBuffer(doc).then((buf) => fs.promises.writeFile(filePath, buf));
    return filePath;
  }
}
