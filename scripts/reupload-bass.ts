import ImageKit from 'imagekit';
import https from 'https';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function fetchImageBuffer(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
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

async function upload() {
  const url = "https://www.loweboats.com/content/dam/brunswick/brunswick_boat_group/lowe/product-assets/fishing-boats/mod-v/stinger-5-series-bass-multispecies/stinger-195b/lb-stinger195b-profile-model_default.png";
  console.log("Fetching image...");
  const buffer = await fetchImageBuffer(url);
  console.log(`Buffer size: ${buffer.length} bytes`);
  const result = await imagekit.upload({
    file: buffer.toString('base64'),
    fileName: "boat-bass-boat-v3.png",
    folder: "/boat-types",
    useUniqueFileName: false
  });
  console.log(`✅ Uploaded: ${result.url}`);
}

upload();
