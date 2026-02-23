import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import { CreateCommentDto } from './dto/comment.dto';

@Injectable()
export class CommentsService {
  constructor(private prisma: PrismaService) {}

  async findByAudit(auditId: string, userId: string, userRole: Role) {
    const audit = await this.prisma.audit.findUnique({ where: { id: auditId } });
    if (!audit) throw new NotFoundException('Audit not found');
    if (userRole !== Role.ADMIN && audit.createdById !== userId) {
      throw new ForbiddenException('Access denied');
    }
    return this.prisma.comment.findMany({
      where: { auditId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(auditId: string, userId: string, dto: CreateCommentDto) {
    const audit = await this.prisma.audit.findUnique({ where: { id: auditId } });
    if (!audit) throw new NotFoundException('Audit not found');
    if (audit.createdById !== userId) {
      const isAdmin = await this.prisma.user.findFirst({ where: { id: userId, role: Role.ADMIN } });
      if (!isAdmin) throw new ForbiddenException('Access denied');
    }
    return this.prisma.comment.create({
      data: { auditId, userId, body: dto.body },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
  }
}
