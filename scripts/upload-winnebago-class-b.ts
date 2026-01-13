import ImageKit from 'imagekit';
import { readFileSync } from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function uploadImage() {
  try {
    const fileBuffer = readFileSync('/tmp/class-b-winnebago-hd.webp');
    
    const response = await imagekit.upload({
      file: fileBuffer,
      fileName: 'class-b-winnebago-hd.webp',
      folder: '/rv-types',
      useUniqueFileName: false,
      overwriteFile: true,
    });
    
    console.log('✅ Uploaded successfully!');
    console.log('URL:', response.url);
    console.log('File ID:', response.fileId);
    console.log('Size:', Math.round(fileBuffer.length / 1024) + 'KB');
  } catch (error) {
    console.error('❌ Upload failed:', error);
  }
}

uploadImage();
