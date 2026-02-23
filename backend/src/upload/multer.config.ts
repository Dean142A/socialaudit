import { memoryStorage } from 'multer';

const maxSize = 10 * 1024 * 1024; // 10MB

export const multerMemory = {
  storage: memoryStorage(),
  limits: { fileSize: maxSize },
};
