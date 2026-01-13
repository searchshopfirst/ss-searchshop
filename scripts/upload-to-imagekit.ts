import ImageKit from 'imagekit';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import https from 'https';

// Initialize ImageKit with environment variables
const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

interface UploadResult {
  fileName: string;
  url: string;
  success: boolean;
  error?: string;
}

/**
 * Upload a local file to ImageKit
 */
async function uploadLocalFile(
  localPath: string,
  folder: string,
  fileName: string
): Promise<UploadResult> {
  try {
    const fileBuffer = readFileSync(localPath);
    
    const response = await imagekit.upload({
      file: fileBuffer,
      fileName: fileName,
      folder: folder,
      useUniqueFileName: false,
      overwriteFile: true,
    });

    console.log(`✅ Uploaded: ${fileName} -> ${response.url}`);
    return {
      fileName,
      url: response.url,
      success: true
    };
  } catch (error: any) {
    console.error(`❌ Failed to upload ${fileName}:`, error.message);
    return {
      fileName,
      url: '',
      success: false,
      error: error.message
    };
  }
}

/**
 * Upload from external URL to ImageKit
 */
async function uploadFromUrl(
  externalUrl: string,
  folder: string,
  fileName: string
): Promise<UploadResult> {
  try {
    // Download the image first
    const imageBuffer = await new Promise<Buffer>((resolve, reject) => {
      https.get(externalUrl, (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => resolve(Buffer.concat(chunks)));
        response.on('error', reject);
      });
    });

    const response = await imagekit.upload({
      file: imageBuffer,
      fileName: fileName,
      folder: folder,
      useUniqueFileName: false,
      overwriteFile: true,
    });

    console.log(`✅ Uploaded from URL: ${fileName} -> ${response.url}`);
    return {
      fileName,
      url: response.url,
      success: true
    };
  } catch (error: any) {
    console.error(`❌ Failed to upload ${fileName} from URL:`, error.message);
    return {
      fileName,
      url: '',
      success: false,
      error: error.message
    };
  }
}

/**
 * Upload all RV type images
 */
async function uploadRVTypeImages(): Promise<UploadResult[]> {
  console.log('\n📦 Uploading RV Type Images...\n');
  
  const rvTypeDir = 'client/public/images/rv-types';
  const results: UploadResult[] = [];
  
  try {
    const files = readdirSync(rvTypeDir);
    
    for (const file of files) {
      const filePath = join(rvTypeDir, file);
      if (statSync(filePath).isFile() && /\.(jpg|jpeg|png|webp)$/i.test(file)) {
        const result = await uploadLocalFile(filePath, '/rv-types', file);
        results.push(result);
      }
    }
  } catch (error: any) {
    console.error('Error reading RV type images directory:', error.message);
  }
  
  return results;
}

/**
 * Upload external URLs that are currently being used
 */
async function uploadExternalImages(): Promise<UploadResult[]> {
  console.log('\n🌐 Uploading External Images...\n');
  
  const externalImages = [
    {
      url: 'https://www.generalrv.com/images/motorhomes/motorhome-class-a.webp',
      fileName: 'class-a-motorhome.webp',
      folder: '/rv-types'
    },
    {
      url: 'https://www.winnebago.com/Admin/Public/GetImage.ashx?Width=1920&Height=1080&Crop=1&Compression=75&Format=WebP&DoNotUpscale=True&FillCanvas=False&Image=/Images/Winnebago/Products/2025/Travato/Insider-and-PDP/Hero-Thumb-Matterport/Travato-Mega-Menu.png&altFmImage_path=/Files/Images/placeholder.gif',
      fileName: 'class-b-winnebago.webp',
      folder: '/rv-types'
    },
    {
      url: 'https://rvluckyorwhat.com/wp-content/uploads/2016/03/2015-four-winds-28z-hd-max-golden-nugget.png?w=540',
      fileName: 'class-c-four-winds.webp',
      folder: '/rv-types'
    }
  ];
  
  const results: UploadResult[] = [];
  
  for (const img of externalImages) {
    const result = await uploadFromUrl(img.url, img.folder, img.fileName);
    results.push(result);
  }
  
  return results;
}

/**
 * Upload all vertical hero images
 */
async function uploadVerticalImages(): Promise<UploadResult[]> {
  console.log('\n🎨 Uploading Vertical Hero Images...\n');
  
  const verticalDir = 'client/public/images/verticals';
  const results: UploadResult[] = [];
  
  try {
    const files = readdirSync(verticalDir);
    
    for (const file of files) {
      const filePath = join(verticalDir, file);
      if (statSync(filePath).isFile() && /\.(jpg|jpeg|png|webp)$/i.test(file)) {
        const result = await uploadLocalFile(filePath, '/verticals', file);
        results.push(result);
      }
    }
  } catch (error: any) {
    console.error('Error reading vertical images directory:', error.message);
  }
  
  return results;
}

/**
 * Main execution
 */
async function main() {
  console.log('🚀 ImageKit Upload Script Starting...\n');
  console.log(`📍 Endpoint: ${process.env.IMAGEKIT_URL_ENDPOINT}\n`);
  
  // Check if credentials are set
  if (!process.env.IMAGEKIT_PUBLIC_KEY || !process.env.IMAGEKIT_PRIVATE_KEY || !process.env.IMAGEKIT_URL_ENDPOINT) {
    console.error('❌ Error: ImageKit credentials not found in environment variables');
    console.error('Please set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT');
    process.exit(1);
  }
  
  const allResults: UploadResult[] = [];
  
  // Upload all image categories
  allResults.push(...await uploadRVTypeImages());
  allResults.push(...await uploadExternalImages());
  allResults.push(...await uploadVerticalImages());
  
  // Print summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 UPLOAD SUMMARY');
  console.log('='.repeat(60) + '\n');
  
  const successful = allResults.filter(r => r.success);
  const failed = allResults.filter(r => !r.success);
  
  console.log(`✅ Successful: ${successful.length}`);
  console.log(`❌ Failed: ${failed.length}`);
  console.log(`📦 Total: ${allResults.length}\n`);
  
  if (successful.length > 0) {
    console.log('Successfully uploaded files:');
    successful.forEach(r => {
      console.log(`  - ${r.fileName}: ${r.url}`);
    });
    console.log('');
  }
  
  if (failed.length > 0) {
    console.log('Failed uploads:');
    failed.forEach(r => {
      console.log(`  - ${r.fileName}: ${r.error}`);
    });
  }
  
  console.log('\n✨ Upload complete!\n');
}

main().catch(console.error);
