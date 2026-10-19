import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { v2 as cloudinary } from 'cloudinary';
import path from 'path';
import fs from 'fs';

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_URL ||
      (process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET)
  );

if (isCloudinaryConfigured()) {
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config();
  } else {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }
}

const isS3Configured = Boolean(
  process.env.S3_ACCESS_KEY_ID &&
  process.env.S3_SECRET_ACCESS_KEY &&
  process.env.S3_BUCKET_NAME
);

export const s3Client = isS3Configured
  ? new S3Client({
      region: process.env.S3_REGION || 'auto',
      endpoint: process.env.S3_ENDPOINT || undefined,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    })
  : null;

export interface UploadResult {
  url: string;
  filename: string;
  storage: 'cloudinary' | 's3' | 'local';
}

/**
 * Uploads a buffer to Cloudinary, S3-compatible Cloud Storage (UpCloud/R2),
 * or falls back to local server disk storage if cloud credentials are not set.
 */
export async function uploadMediaFile(
  buffer: Buffer,
  filename: string,
  mimetype: string,
  reqBaseUrl: string
): Promise<UploadResult> {
  // 1. Cloudinary (Preferred)
  if (isCloudinaryConfigured()) {
    const publicId = filename.replace(/\.[^/.]+$/, '');
    const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'mypath/campaigns',
          public_id: publicId,
          resource_type: 'auto',
          overwrite: true,
          invalidate: true,
        },
        (err, res) => {
          if (err || !res) reject(err || new Error('Cloudinary upload failed'));
          else resolve(res);
        }
      );
      stream.end(buffer);
    });

    return {
      url: result.secure_url,
      filename,
      storage: 'cloudinary',
    };
  }

  // 2. S3 fallback
  if (s3Client && process.env.S3_BUCKET_NAME) {
    const key = `campaigns/${filename}`;
    const command = new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: mimetype,
      ACL: 'public-read',
    });

    await s3Client.send(command);

    let publicUrl: string;
    if (process.env.S3_PUBLIC_URL) {
      const publicBase = process.env.S3_PUBLIC_URL.replace(/\/+$/, '');
      publicUrl = `${publicBase}/${key}`;
    } else if (process.env.S3_ENDPOINT) {
      const endpoint = process.env.S3_ENDPOINT.replace(/\/+$/, '');
      publicUrl = `${endpoint}/${process.env.S3_BUCKET_NAME}/${key}`;
    } else {
      publicUrl = `https://${process.env.S3_BUCKET_NAME}.s3.amazonaws.com/${key}`;
    }

    return {
      url: publicUrl,
      filename,
      storage: 's3',
    };
  }

  // 3. Fallback to local server disk if no cloud storage is configured
  const uploadsDir = path.join(__dirname, '../../uploads/campaigns');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const filePath = path.join(uploadsDir, filename);
  await fs.promises.writeFile(filePath, buffer);

  const publicUrl = `${reqBaseUrl}/uploads/campaigns/${filename}`;
  return {
    url: publicUrl,
    filename,
    storage: 'local',
  };
}

/**
 * Deletes an uploaded media file from Cloudinary, S3, or local server disk when a campaign is deleted.
 * Safely ignores external media links like YouTube, TikTok, or Google Drive.
 */
export async function deleteMediaFile(mediaUrl: string): Promise<void> {
  if (!mediaUrl) return;

  // 1. Delete from Cloudinary if it is a Cloudinary resource
  if (isCloudinaryConfigured() && mediaUrl.includes('res.cloudinary.com')) {
    const match = mediaUrl.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/);
    if (match) {
      const publicId = match[1];
      try {
        await cloudinary.uploader.destroy(publicId, { invalidate: true });
      } catch (err) {
        console.warn(`Could not delete Cloudinary asset ${publicId}:`, err);
      }
    }
    return;
  }

  // 2. Delete from S3 if it matches our S3 bucket campaigns key
  if (s3Client && process.env.S3_BUCKET_NAME) {
    const match = mediaUrl.match(/campaigns\/([^/?#]+)/);
    if (match) {
      const key = `campaigns/${match[1]}`;
      try {
        await s3Client.send(
          new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
          })
        );
      } catch (err) {
        console.warn(`Could not delete S3 object ${key}:`, err);
      }
    }
    return;
  }

  // 3. Delete from local server disk if it's a local /uploads/campaigns/ file
  const localMatch = mediaUrl.match(/\/uploads\/campaigns\/([^/?#]+)/);
  if (localMatch) {
    const filePath = path.join(__dirname, '../../uploads/campaigns', localMatch[1]);
    if (fs.existsSync(filePath)) {
      try {
        await fs.promises.unlink(filePath);
      } catch (err) {
        console.warn(`Could not delete local file ${filePath}:`, err);
      }
    }
  }
}
