import ImageKit from 'imagekit';
import fs from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function upload() {
  const files = [
    { local: '/tmp/atv-card.png', name: 'atv-card-v3.png' },
    { local: '/tmp/auto-card.png', name: 'auto-card-v5.png' },
    { local: '/tmp/rv-card.png', name: 'rv-card-v2.png' }
  ];
  
  for (const file of files) {
    console.log(`Uploading ${file.name}...`);
    const buffer = fs.readFileSync(file.local);
    const result = await imagekit.upload({
      file: buffer.toString('base64'),
      fileName: file.name,
      folder: "/home-page/vehicle-cards",
      useUniqueFileName: false
    });
    console.log(`✅ ${file.name}: ${result.url}`);
  }
}

upload();
