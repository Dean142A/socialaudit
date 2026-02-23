import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import type { Audit, Metric, Screenshot } from '@prisma/client';

export interface AuditReportResult {
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  keywords: string[];
  targetAudience: string;
  summary: string;
  charts?: { label: string; value: number }[];
}

export interface ContentPlanItem {
  day: number;
  caption: string;
  hashtags: string[];
  format: string;
}

export interface ContentPlanResult {
  planDays: 7 | 14 | 30 | 90;
  items: ContentPlanItem[];
  keywords: string[];
  targetAudience: string;
}

export interface GenerateResult {
  auditReport: AuditReportResult;
  contentPlan: ContentPlanResult;
}

type AuditWithRelations = Audit & { metrics: Metric | null; screenshots: Screenshot[]; creator: { name: string; email: string } };

@Injectable()
export class AiService {
  private anthropic: Anthropic | null = null;
  private openai: OpenAI | null = null;
  private gemini: import('@google/generative-ai').GenerativeAI | null = null;

  constructor(private prisma: PrismaService) {
    if (process.env.ANTHROPIC_API_KEY) this.anthropic = new Anthropic();
    if (process.env.OPENAI_API_KEY) this.openai = new OpenAI();
    if (process.env.GOOGLE_AI_API_KEY) {
      try {
        const { GoogleGenerativeAI } = require('@google/generative-ai');
        this.gemini = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
      } catch {
        // optional
      }
    }
  }

  async generateAuditAndContentPlan(
    audit: AuditWithRelations,
    contentPlanDays: 7 | 14 | 30 | 90 = 7,
  ): Promise<GenerateResult> {
    const prompt = this.buildPrompt(audit, contentPlanDays);
    const results: { result: GenerateResult; score: number }[] = [];

    if (process.env.ANTHROPIC_API_KEY && this.anthropic) {
      try {
        const r = await this.callClaude(prompt, audit, contentPlanDays);
        results.push({ result: r, score: this.scoreResult(r, contentPlanDays) });
      } catch (e) {
        console.warn('Claude failed:', e);
      }
    }
    if (process.env.OPENAI_API_KEY && this.openai) {
      try {
        const r = await this.callOpenAI(prompt, audit, contentPlanDays);
        results.push({ result: r, score: this.scoreResult(r, contentPlanDays) });
      } catch (e) {
        console.warn('OpenAI failed:', e);
      }
    }
    if (process.env.GOOGLE_AI_API_KEY && this.gemini) {
      try {
        const r = await this.callGemini(prompt, audit, contentPlanDays);
        results.push({ result: r, score: this.scoreResult(r, contentPlanDays) });
      } catch (e) {
        console.warn('Gemini failed:', e);
      }
    }

    if (results.length > 0) {
      results.sort((a, b) => b.score - a.score);
      return results[0].result;
    }
    return this.mockResult(audit, contentPlanDays);
  }

  private scoreResult(r: GenerateResult, planDays: number): number {
    let score = 0;
    const ar = r.auditReport;
    if (ar.strengths?.length) score += ar.strengths.length * 2;
    if (ar.weaknesses?.length) score += ar.weaknesses.length * 2;
    if (ar.recommendations?.length) score += ar.recommendations.length * 2;
    if (ar.keywords?.length) score += ar.keywords.length;
    if (ar.summary) score += 5;
    const cp = r.contentPlan;
    if (cp?.items?.length) score += Math.min(cp.items.length, planDays) * 3;
    return score;
  }

  private buildPrompt(audit: AuditWithRelations, contentPlanDays: 7 | 14 | 30 | 90): string {
    const m = audit.metrics;
    const metricsText = m
      ? `Followers: ${m.followers ?? 'N/A'}, Engagement: ${m.engagementRate ?? 'N/A'}%, Impressions: ${m.impressions ?? 'N/A'}, Reach: ${m.reach ?? 'N/A'}, Post frequency: ${m.postFrequency ?? 'N/A'} per week`
      : 'No metrics provided';
    const screenshotTexts = audit.screenshots
      .filter((s) => s.ocrText)
      .map((s, i) => `Screenshot ${i + 1} (OCR):\n${s.ocrText}`)
      .join('\n\n');
    const screenshotInfo = audit.screenshots.length
      ? screenshotTexts
        ? `Extracted text from screenshots:\n${screenshotTexts}`
        : `${audit.screenshots.length} screenshot(s) uploaded (no OCR text yet).`
      : 'No screenshots.';
    return `You are a social media auditor. Analyze this account and return a JSON object only, no markdown.

Platform: ${audit.platform}
Profile URL: ${audit.profileUrl}
Account type: ${audit.accountType || 'N/A'}
Notes: ${audit.notes || 'None'}

Metrics: ${metricsText}

${screenshotInfo}

Return exactly one JSON object with this structure (no other text):
{
  "auditReport": {
    "strengths": ["string"],
    "weaknesses": ["string"],
    "recommendations": ["string"],
    "keywords": ["string"],
    "targetAudience": "string",
    "summary": "string",
    "charts": [{"label": "string", "value": number}]
  },
  "contentPlan": {
    "planDays": ${contentPlanDays},
    "items": [{"day": 1, "caption": "string", "hashtags": ["string"], "format": "string"}],
    "keywords": ["string"],
    "targetAudience": "string"
  }
}

For contentPlan, include exactly ${contentPlanDays} days of sample posts (one item per day). Use planDays: ${contentPlanDays}.`;
  }

  private async callClaude(
    prompt: string,
    audit: AuditWithRelations,
    contentPlanDays: 7 | 14 | 30 | 90,
  ): Promise<GenerateResult> {
    const response = await this.anthropic!.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    });
    const text = response.content.find((c) => c.type === 'text')?.type === 'text' ? (response.content.find((c) => c.type === 'text') as { type: 'text'; text: string }).text : '';
    return this.parseJsonResponse(text, contentPlanDays) || this.mockResult(audit, contentPlanDays);
  }

  private async callOpenAI(
    prompt: string,
    audit: AuditWithRelations,
    contentPlanDays: 7 | 14 | 30 | 90,
  ): Promise<GenerateResult> {
    const completion = await this.openai!.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
    });
    const text = completion.choices[0]?.message?.content || '';
    return this.parseJsonResponse(text, contentPlanDays) || this.mockResult(audit, contentPlanDays);
  }

  private async callGemini(
    prompt: string,
    audit: AuditWithRelations,
    contentPlanDays: 7 | 14 | 30 | 90,
  ): Promise<GenerateResult> {
    if (!this.gemini) throw new Error('Gemini not configured');
    const model = this.gemini.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return this.parseJsonResponse(text, contentPlanDays) || this.mockResult(audit, contentPlanDays);
  }

  private parseJsonResponse(text: string, planDays: 7 | 14 | 30 | 90): GenerateResult | null {
    try {
      const cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
      const parsed = JSON.parse(cleaned) as GenerateResult;
      if (parsed.contentPlan?.items && parsed.contentPlan.items.length !== planDays) {
        const items = parsed.contentPlan.items;
        if (items.length > planDays) parsed.contentPlan.items = items.slice(0, planDays);
        else
          for (let i = items.length; i < planDays; i++)
            items.push({
              day: i + 1,
              caption: `Sample caption for day ${i + 1}.`,
              hashtags: ['#brand', '#growth'],
              format: 'Post',
            });
        parsed.contentPlan.planDays = planDays;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  private mockResult(audit: AuditWithRelations, contentPlanDays: 7 | 14 | 30 | 90): GenerateResult {
    const m = audit.metrics;
    return {
      auditReport: {
        strengths: ['Clear brand presence', 'Consistent visual style', 'Good engagement on key posts'],
        weaknesses: ['Posting frequency could be higher', 'Limited use of stories/reels'],
        recommendations: ['Increase post frequency to 4–5/week', 'Add more video content', 'Use hashtags strategically'],
        keywords: ['brand', 'engagement', 'content', 'audience', 'growth'],
        targetAudience: 'Young professionals and creatives interested in design and branding',
        summary: `Audit summary for ${audit.platform} account. Metrics: followers ${m?.followers ?? 'N/A'}, engagement ${m?.engagementRate ?? 'N/A'}%.`,
        charts: [
          { label: 'Engagement', value: m?.engagementRate ?? 3.2 },
          { label: 'Reach', value: m?.reach ?? 1000 },
          { label: 'Impressions', value: m?.impressions ?? 5000 },
        ],
      },
      contentPlan: {
        planDays: contentPlanDays,
        items: Array.from({ length: contentPlanDays }, (_, i) => ({
          day: i + 1,
          caption: `Sample caption for day ${i + 1} - highlight your best work and engage your audience.`,
          hashtags: ['#brand', '#design', '#socialmedia', '#growth'],
          format: i % 2 === 0 ? 'Image post' : 'Carousel',
        })),
        keywords: ['brand', 'design', 'social', 'audience'],
        targetAudience: 'Professionals and creatives',
      },
    };
  }
}
