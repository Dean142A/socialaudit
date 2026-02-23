import { IsNumber, IsOptional, IsObject } from 'class-validator';

export class UpsertMetricDto {
  @IsOptional()
  @IsNumber()
  followers?: number;

  @IsOptional()
  @IsNumber()
  engagementRate?: number;

  @IsOptional()
  @IsNumber()
  impressions?: number;

  @IsOptional()
  @IsNumber()
  reach?: number;

  @IsOptional()
  @IsNumber()
  postFrequency?: number;

  @IsOptional()
  @IsObject()
  rawJson?: Record<string, unknown>;
}
