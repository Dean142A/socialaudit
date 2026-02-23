import { Controller, Get, Patch, Param, Query, Body, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import { ReportsService } from './reports.service';
import * as fs from 'fs';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  async overrideContent(
    @Param('id') id: string,
    @Body() body: { contentJson: Record<string, unknown> },
    @CurrentUser() user: { id: string; role: string },
  ) {
    if (!body?.contentJson || typeof body.contentJson !== 'object') {
      return { message: 'contentJson object required' };
    }
    return this.reportsService.updateReportContent(id, user.id, user.role as Role, body.contentJson);
  }

  @Get(':id/download')
  async download(
    @Param('id') id: string,
    @Query('format') format: 'pdf' | 'excel' | 'docx',
    @CurrentUser() user: { id: string; role: string },
    @Res() res: Response,
  ) {
    if (!format || !['pdf', 'excel', 'docx'].includes(format)) {
      return res.status(400).json({ message: 'Invalid format. Use pdf, excel, or docx' });
    }
    const { path: filePath, filename } = await this.reportsService.getDownloadPath(
      id,
      format,
      user.id,
      user.role as any,
    );
    const ext = format === 'excel' ? 'xlsx' : format;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', format === 'pdf' ? 'application/pdf' : format === 'excel' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }
}
