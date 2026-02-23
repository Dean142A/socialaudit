import { IsString, IsOptional, IsUrl, IsIn } from 'class-validator';

export class CreateAuditDto {
  @IsString()
  @IsIn(['instagram', 'facebook', 'twitter', 'linkedin', 'tiktok'])
  platform: string;

  @IsString()
  @IsUrl()
  profileUrl: string;

  @IsOptional()
  @IsString()
  accountType?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateAuditDto {
  @IsOptional()
  @IsString()
  platform?: string;

  @IsOptional()
  @IsString()
  @IsUrl()
  profileUrl?: string;

  @IsOptional()
  @IsString()
  accountType?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
