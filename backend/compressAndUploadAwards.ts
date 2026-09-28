import sharp from 'sharp';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const s3Client = new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: process.env.S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
});

async function run() {
  const sourceDir = path.join(__dirname, '../frontend/public/images/awards');
  const files = fs.readdirSync(sourceDir)
    .filter(f => /\.(jpg|jpeg|png)$/i.test(f))
    .sort();

  const bucket = process.env.S3_BUCKET_NAME!;
  console.log(`\n🔄 Compressing and uploading ${files.length} images as WebP to ${bucket}...\n`);

  let totalOriginal = 0;
  let totalCompressed = 0;

  for (const file of files) {
    const filePath = path.join(sourceDir, file);
    const originalSize = fs.statSync(filePath).size;
    totalOriginal += originalSize;

    // .rotate() with no args auto-corrects EXIF orientation before converting
    const webpBuffer = await sharp(filePath)
      .rotate()
      .webp({ quality: 80 })
      .toBuffer();

    totalCompressed += webpBuffer.length;

    // Keep same name but change extension to .webp
    const webpName = file.replace(/\.(jpg|jpeg|png)$/i, '.webp');
    const key = `awards/${webpName}`;

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: webpBuffer,
      ContentType: 'image/webp',
      ACL: 'public-read',
    });

    await s3Client.send(command);

    const saving = (((originalSize - webpBuffer.length) / originalSize) * 100).toFixed(0);
    console.log(`✅ ${file} → ${webpName}  |  ${(originalSize / 1024 / 1024).toFixed(1)}MB → ${(webpBuffer.length / 1024).toFixed(0)}KB  (-${saving}%)`);
  }

  const totalSaving = (((totalOriginal - totalCompressed) / totalOriginal) * 100).toFixed(1);
  console.log(`\n🎉 Done!`);
  console.log(`   Original total : ${(totalOriginal / 1024 / 1024).toFixed(1)} MB`);
  console.log(`   Compressed total: ${(totalCompressed / 1024 / 1024).toFixed(1)} MB`);
  console.log(`   Total saving    : ${totalSaving}% smaller\n`);
}

run().catch(console.error);
