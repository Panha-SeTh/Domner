import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const isConfigured = Boolean(
  process.env.CLOUDINARY_URL ||
    (process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET)
);

if (!isConfigured) {
  console.error('❌ Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET (or CLOUDINARY_URL) in backend/.env.');
  process.exit(1);
}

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

async function uploadAwards() {
  const sourceDir = path.join(__dirname, '../../frontend/public/images/awards');
  if (!fs.existsSync(sourceDir)) {
    console.error(`❌ Source directory not found: ${sourceDir}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(sourceDir)
    .filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f))
    .sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

  console.log(`\n☁️ Uploading ${files.length} award images to Cloudinary (folder: mypath/awards)...\n`);

  for (const file of files) {
    const filePath = path.join(sourceDir, file);
    const originalSize = fs.statSync(filePath).size;
    const publicId = file.replace(/\.[^/.]+$/, '');

    // Optimize image before upload to reduce network payload and memory
    const webpBuffer = await sharp(filePath)
      .rotate()
      .webp({ quality: 85 })
      .toBuffer();

    await new Promise<void>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'mypath/awards',
          public_id: publicId,
          resource_type: 'image',
          overwrite: true,
          invalidate: true,
        },
        (error, result) => {
          if (error) {
            console.error(`❌ Failed ${file}:`, error.message);
            reject(error);
          } else {
            console.log(`✅ Uploaded: ${file} → mypath/awards/${publicId} (${(webpBuffer.length / 1024).toFixed(0)} KB)`);
            resolve();
          }
        }
      );
      stream.end(webpBuffer);
    });
  }

  console.log('\n🎉 All award images successfully uploaded to Cloudinary!\n');
}

uploadAwards().catch(err => {
  console.error('Fatal error during award upload:', err);
  process.exit(1);
});

