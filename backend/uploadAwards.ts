import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const s3Client = new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: process.env.S3_ENDPOINT || undefined,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
});

async function run() {
  const sourceDir = path.join(__dirname, '../frontend/public/images/awards');
  const files = fs.readdirSync(sourceDir).filter(f => f.endsWith('.jpg') || f.endsWith('.png'));

  const bucket = process.env.S3_BUCKET_NAME!;

  console.log(`Uploading ${files.length} files to UpCloud bucket: ${bucket}...`);

  for (const file of files) {
    const filePath = path.join(sourceDir, file);
    const buffer = fs.readFileSync(filePath);
    
    const key = `awards/${file}`;
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: 'image/jpeg',
      ACL: 'public-read',
    });

    try {
      await s3Client.send(command);
      console.log(`✅ Uploaded ${file} to ${key}`);
    } catch (e) {
      console.error(`❌ Failed to upload ${file}:`, e);
    }
  }
  console.log("Done!");
}

run();
