import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/comment.dto';

@Controller('comments')
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private commentsService: CommentsService) {}

  @Get(':auditId')
  findByAudit(
    @Param('auditId') auditId: string,
    @CurrentUser() user: { id: string; role: string },
  ) {
    return this.commentsService.findByAudit(auditId, user.id, user.role as any);
  }

  @Post()
  create(@Body() dto: CreateCommentDto, @CurrentUser() user: { id: string }) {
    return this.commentsService.create(dto.auditId, user.id, { body: dto.body });
  }
}
