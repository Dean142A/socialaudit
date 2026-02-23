import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queue/queue.service';
import { CacheService } from '../cache/cache.service';
import { CreateAuditDto, UpdateAuditDto } from './dto/audit.dto';
import { UpsertMetricDto } from './dto/metric.dto';
import { Role } from '@prisma/client';

const CACHE_TTL_LIST_MS = 30_000;
const CACHE_TTL_ONE_MS = 60_000;

@Injectable()
export class AuditsService {
  constructor(
    private prisma: PrismaService,
    private queue: QueueService,
    private cache: CacheService,
  ) {}

  async create(userId: string, dto: CreateAuditDto) {
    this.cache.deleteByPrefix('audits:');
    return this.prisma.audit.create({
      data: { ...dto, createdById: userId },
      include: { creator: { select: { id: true, name: true, email: true } } },
    });
  }

  async findAll(userId: string, userRole: Role) {
    const cacheKey = `audits:list:${userId}:${userRole}`;
    const cached = this.cache.get<Awaited<ReturnType<typeof this.findAll>>>(cacheKey);
    if (cached) return cached;
    const where = userRole === Role.ADMIN ? {} : { createdById: userId };
    const data = await this.prisma.audit.findMany({
      where,
      include: {
        creator: { select: { id: true, name: true, email: true } },
        metrics: true,
        _count: { select: { screenshots: true, reports: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    this.cache.set(cacheKey, data, CACHE_TTL_LIST_MS);
    return data;
  }

  async findOne(id: string, userId: string, userRole: Role) {
    const cacheKey = `audits:one:${id}`;
    const cached = this.cache.get<Awaited<ReturnType<typeof this.findOne>>>(cacheKey);
    if (cached) {
      if (userRole !== Role.ADMIN && cached.createdById !== userId) throw new ForbiddenException('Access denied');
      return cached;
    }
    const audit = await this.prisma.audit.findUnique({
      where: { id },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        metrics: true,
        screenshots: true,
        reports: true,
        comments: { include: { user: { select: { id: true, name: true, email: true } } } },
      },
    });
    if (!audit) throw new NotFoundException('Audit not found');
    if (userRole !== Role.ADMIN && audit.createdById !== userId) {
      throw new ForbiddenException('Access denied');
    }
    this.cache.set(cacheKey, audit, CACHE_TTL_ONE_MS);
    return audit;
  }

  async update(id: string, userId: string, userRole: Role, dto: UpdateAuditDto) {
    await this.findOne(id, userId, userRole);
    this.cache.delete(`audits:one:${id}`);
    this.cache.deleteByPrefix('audits:list:');
    return this.prisma.audit.update({
      where: { id },
      data: dto,
      include: { creator: { select: { id: true, name: true, email: true } } },
    });
  }

  async remove(id: string, userId: string, userRole: Role) {
    await this.findOne(id, userId, userRole);
    this.cache.delete(`audits:one:${id}`);
    this.cache.deleteByPrefix('audits:list:');
    await this.prisma.audit.delete({ where: { id } });
    return { success: true };
  }

  async upsertMetrics(auditId: string, userId: string, userRole: Role, dto: UpsertMetricDto) {
    await this.findOne(auditId, userId, userRole);
    return this.prisma.metric.upsert({
      where: { auditId },
      create: { auditId, ...dto },
      update: dto,
    });
  }

  async triggerGenerate(
    auditId: string,
    userId: string,
    userRole: Role,
    contentPlanDays?: 7 | 14 | 30 | 90,
  ) {
    const audit = await this.findOne(auditId, userId, userRole);
    if (audit.status === 'processing') {
      throw new ForbiddenException('Report generation already in progress');
    }
    this.cache.delete(`audits:one:${auditId}`);
    this.cache.deleteByPrefix('audits:list:');
    await this.prisma.audit.update({
      where: { id: auditId },
      data: { status: 'processing' },
    });
    await this.queue.addReportJob(auditId, userId, contentPlanDays ?? 7);
    return { message: 'Report generation started', auditId };
  }
}
