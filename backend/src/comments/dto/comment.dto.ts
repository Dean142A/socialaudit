import { IsString, MinLength, IsUUID } from 'class-validator';

export class CreateCommentDto {
  @IsUUID()
  auditId: string;

  @IsString()
  @MinLength(1)
  body: string;
}
