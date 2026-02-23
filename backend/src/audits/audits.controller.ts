import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuditsService } from './audits.service';
import { CreateAuditDto, UpdateAuditDto } from './dto/audit.dto';
import { UpsertMetricDto } from './dto/metric.dto';

@Controller('audits')
@UseGuards(JwtAuthGuard)
export class AuditsController {
  constructor(private auditsService: AuditsService) {}

  @Post()
  create(@CurrentUser() user: { id: string }, @Body() dto: CreateAuditDto) {
    return this.auditsService.create(user.id, dto);
  }

  @Get()
  findAll(@CurrentUser() user: { id: string; role: string }) {
    return this.auditsService.findAll(user.id, user.role as any);
  }

  @Get('metrics/:auditId')
  getMetrics(
    @Param('auditId') auditId: string,
    @CurrentUser() user: { id: string; role: string },
  ) {
    return this.auditsService.findOne(auditId, user.id, user.role as any).then((a) => a.metrics);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: string },
  ) {
    return this.auditsService.findOne(id, user.id, user.role as any);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: string },
    @Body() dto: UpdateAuditDto,
  ) {
    return this.auditsService.update(id, user.id, user.role as any, dto);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: string },
  ) {
    return this.auditsService.remove(id, user.id, user.role as any);
  }

  @Post(':id/metrics')
  upsertMetrics(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: string },
    @Body() dto: UpsertMetricDto,
  ) {
    return this.auditsService.upsertMetrics(id, user.id, user.role as any, dto);
  }

  @Post(':id/generate')
  triggerGenerate(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: string },
    @Body() body: { contentPlanDays?: 7 | 14 | 30 | 90 },
  ) {
    return this.auditsService.triggerGenerate(id, user.id, user.role as any, body?.contentPlanDays);
  }
}
