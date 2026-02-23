import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: false,
        auth: { user, pass },
      });
    }
  }

  async sendReportReady(
    to: string,
    name: string,
    platform: string,
    dashboardUrl: string,
    downloadUrl: string | null,
  ): Promise<void> {
    if (!this.transporter) {
      console.log('[Email] No SMTP configured. Would send report ready to', to);
      return;
    }
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Deao Studios – Social Media Audit Ready</h2>
        <p>Hi ${name},</p>
        <p>Your audit report for <strong>${platform}</strong> is ready.</p>
        <p><a href="${dashboardUrl}" style="background: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px;">View in Dashboard</a></p>
        ${downloadUrl ? `<p><a href="${downloadUrl}" style="color: #2563eb;">Download PDF report</a></p>` : ''}
        <p style="color: #666; font-size: 12px;">Deao Studios Social Audit System</p>
      </div>
    `;
    await this.transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@deaostudios.com',
      to,
      subject: `Audit report ready – ${platform}`,
      html,
    });
  }
}
