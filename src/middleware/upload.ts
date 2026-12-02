import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { Request } from 'express';
import { ENV } from '../config/env';

const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Allowed MIME types and extensions
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime'
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.mov']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate secure cryptographically random filename
    const ext = path.extname(file.originalname).toLowerCase();
    const randomName = crypto.randomBytes(16).toString('hex');
    cb(null, `media-${Date.now()}-${randomName}${ext}`);
  }
});

function fileFilter(req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(new Error(`File extension '${ext}' is not permitted. Allowed: .jpg, .jpeg, .png, .webp, .mp4, .mov`));
  }

  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(new Error(`MIME type '${file.mimetype}' is not permitted.`));
  }

  cb(null, true);
}

export const secureUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB
  }
});

/**
 * Storage service interface abstraction (supports local disk or cloud S3/R2)
 */
export interface StorageService {
  uploadFile(file: Express.Multer.File): Promise<{ url: string; filename: string; type: 'photo' | 'video' }>;
  deleteFile(fileUrl: string): Promise<boolean>;
}

export class LocalStorageService implements StorageService {
  async uploadFile(file: Express.Multer.File) {
    const isVideo = file.mimetype.startsWith('video');
    return {
      url: `/uploads/${file.filename}`,
      filename: file.filename,
      type: (isVideo ? 'video' : 'photo') as 'photo' | 'video'
    };
  }

  async deleteFile(fileUrl: string) {
    try {
      const filename = path.basename(fileUrl);
      const filePath = path.join(uploadsDir, filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

export class SupabaseStorageService implements StorageService {
  private readonly baseUrl: string;
  private readonly serviceKey: string;
  private readonly bucket: string;

  constructor(baseUrl: string, serviceKey: string, bucket: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.serviceKey = serviceKey;
    this.bucket = bucket;
  }

  async uploadFile(file: Express.Multer.File) {
    const isVideo = file.mimetype.startsWith('video');
    const filePath = path.join(uploadsDir, file.filename);
    const fileBuffer = fs.readFileSync(filePath);
    const uploadEndpoint = `${this.baseUrl}/storage/v1/object/${this.bucket}/${encodeURIComponent(file.filename)}`;

    const res = await fetch(uploadEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
        'Content-Type': file.mimetype,
        'x-upsert': 'true',
      },
      body: fileBuffer,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Supabase Storage upload failed (${res.status}): ${errText}`);
    }

    // Remove temporary local file after successful remote upload
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup error
    }

    return {
      url: `${this.baseUrl}/storage/v1/object/public/${this.bucket}/${encodeURIComponent(file.filename)}`,
      filename: file.filename,
      type: (isVideo ? 'video' : 'photo') as 'photo' | 'video',
    };
  }

  async deleteFile(fileUrl: string) {
    try {
      const filename = path.basename(fileUrl.split('?')[0]);
      const deleteEndpoint = `${this.baseUrl}/storage/v1/object/${this.bucket}/${encodeURIComponent(filename)}`;
      const res = await fetch(deleteEndpoint, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${this.serviceKey}`,
          apikey: this.serviceKey,
        },
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export const defaultStorage: StorageService =
  ENV.STORAGE_DRIVER === 'supabase' && ENV.SUPABASE_URL && ENV.SUPABASE_SERVICE_ROLE_KEY
    ? new SupabaseStorageService(ENV.SUPABASE_URL, ENV.SUPABASE_SERVICE_ROLE_KEY, ENV.SUPABASE_STORAGE_BUCKET)
    : new LocalStorageService();

