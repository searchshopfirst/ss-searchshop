import ImageKit from 'imagekit';
import https from 'https';
import http from 'http';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

const images = [
  {
    url: "https://www.loweboats.com/content/dam/brunswick/brunswick_boat_group/lowe/product-assets/fishing-boats/mod-v/stinger-5-series-bass-multispecies/stinger-195b/lb-stinger195b-profile-model_default.png",
    fileName: "boat-bass-boat-new.png",
    folder: "/boat-types"
  },
  {
    url: "https://www.cdaboatclub.com/wp-content/uploads/2025/07/hmg-boat-club-surf-boat-cobalt-rsz.png",
    fileName: "boat-bowrider-new.png",
    folder: "/boat-types"
  },
  {
    url: "https://brunswick.scene7.com/is/image/brunswick/bayliner-d22-blue-hull-profile?$BC-900-400-D$&fmt=png-alpha",
    fileName: "boat-deck-boat-new.png",
    folder: "/boat-types"
  },
  {
    url: "https://www.edgeperformancesports.com/wp-content/uploads/2025/01/Yamaha-Waverunners-Luxury.webp",
    fileName: "boat-pwc-new.webp",
    folder: "/boat-types"
  },
  {
    url: "https://a-us.storyblok.com/f/1023214/1400x934/14441d0671/2026-z5-reflection.png",
    fileName: "boat-ski-wakeboard-new.png",
    folder: "/boat-types"
  }
];

async function fetchImageBuffer(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    protocol.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        fetchImageBuffer(response.headers.location!).then(resolve).catch(reject);
        return;
      }
      const chunks: Buffer[] = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
    }).on('error', reject);
  });
}

async function uploadImages() {
  for (const img of images) {
    try {
      console.log(`Uploading ${img.fileName}...`);
      const buffer = await fetchImageBuffer(img.url);
      const result = await imagekit.upload({
        file: buffer.toString('base64'),
        fileName: img.fileName,
        folder: img.folder,
        useUniqueFileName: false
      });
      console.log(`✅ ${img.fileName}: ${result.url}`);
    } catch (error) {
      console.error(`❌ Failed to upload ${img.fileName}:`, error);
    }
  }
}

uploadImages();
