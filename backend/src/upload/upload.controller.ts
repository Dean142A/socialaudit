import { Controller, Post, Param, UseGuards, UseInterceptors, UploadedFile, Body } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UploadService } from './upload.service';
import { multerMemory } from './multer.config';

@Controller('upload')
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private uploadService: UploadService) {}

  @Post('screenshot')
  @UseInterceptors(FileInterceptor('file', multerMemory))
  async uploadScreenshot(
    @UploadedFile() file: Express.Multer.File,
    @Body('auditId') auditId: string,
    @Body('orderIdx') orderIdx: string | number | undefined,
    @CurrentUser() user: { id: string; role: string },
  ) {
    if (!auditId) throw new Error('auditId required');
    const idx = orderIdx !== undefined ? Number(orderIdx) : undefined;
    return this.uploadService.uploadScreenshot(
      auditId,
      user.id,
      user.role as any,
      file,
      idx,
    );
  }
}
