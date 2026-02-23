import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

const MAX_SCREENSHOTS = 10;
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
// Optional: integrate ClamAV or similar for virus scanning (see docs)

@Injectable()
export class UploadService {
  private uploadDir: string;

  constructor(private prisma: PrismaService) {
    this.uploadDir = process.env.UPLOAD_PATH || path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(this.uploadDir)) fs.mkdirSync(this.uploadDir, { recursive: true });
  }

  async uploadScreenshot(
    auditId: string,
    userId: string,
    userRole: Role,
    file: Express.Multer.File,
    orderIdx?: number,
  ) {
    const audit = await this.prisma.audit.findUnique({ where: { id: auditId }, include: { screenshots: true } });
    if (!audit) throw new NotFoundException('Audit not found');
    if (userRole !== Role.ADMIN && audit.createdById !== userId) throw new ForbiddenException('Access denied');
    if (audit.screenshots.length >= MAX_SCREENSHOTS) throw new BadRequestException(`Max ${MAX_SCREENSHOTS} screenshots per audit`);
    if (!file || !ALLOWED_MIMES.includes(file.mimetype)) throw new BadRequestException('Invalid file type');
    const ext = path.extname(file.originalname)?.toLowerCase() || '.jpg';
    if (!ALLOWED_EXT.includes(ext)) throw new BadRequestException('Invalid file extension');
    const filename = `screenshot-${uuidv4()}${ext}`;
    const relPath = path.join('screenshots', auditId, filename);
    const fullPath = path.join(this.uploadDir, relPath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, file.buffer);

    const screenshot = await this.prisma.screenshot.create({
      data: {
        auditId,
        filename: file.originalname,
        path: path.join(this.uploadDir, relPath),
        orderIdx: orderIdx ?? audit.screenshots.length,
      },
    });
    return screenshot;
  }

  getUploadDir() {
    return this.uploadDir;
  }
}
