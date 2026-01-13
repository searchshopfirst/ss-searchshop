import ImageKit from 'imagekit';
import fs from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function upload() {
  console.log("Uploading naked bike image...");
  const buffer = fs.readFileSync('/tmp/naked-bike.png');
  const result = await imagekit.upload({
    file: buffer.toString('base64'),
    fileName: "cycle-naked-bike-v2.png",
    folder: "/cycle-types",
    useUniqueFileName: false
  });
  console.log(`✅ Uploaded: ${result.url}`);
}

upload();
