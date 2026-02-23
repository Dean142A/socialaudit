import { Injectable } from '@nestjs/common';
import * as fs from 'fs';

@Injectable()
export class OcrService {
  async extractText(imagePath: string): Promise<string | null> {
    try {
      if (!fs.existsSync(imagePath)) return null;
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, { logger: () => {} });
      const {
        data: { text },
      } = await worker.recognize(imagePath);
      await worker.terminate();
      return text?.trim() || null;
    } catch {
      return null;
    }
  }
}
