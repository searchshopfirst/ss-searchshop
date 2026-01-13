import ImageKit from 'imagekit';
import { readFileSync } from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function uploadImage() {
  try {
    const fileBuffer = readFileSync('/tmp/class-a-cloudfront.jpg');
    
    const response = await imagekit.upload({
      file: fileBuffer,
      fileName: 'class-a-motorhome-hd.jpg',
      folder: '/rv-types',
      useUniqueFileName: false,
      overwriteFile: true,
    });
    
    console.log('✅ Uploaded successfully!');
    console.log('URL:', response.url);
  } catch (error) {
    console.error('❌ Upload failed:', error);
  }
}

uploadImage();
