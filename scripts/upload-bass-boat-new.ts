import ImageKit from 'imagekit';
import fs from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function upload() {
  console.log("Uploading new bass boat image...");
  const buffer = fs.readFileSync('/tmp/bass-boat-new.png');
  const result = await imagekit.upload({
    file: buffer.toString('base64'),
    fileName: "boat-bass-boat-v5.png",
    folder: "/boat-types",
    useUniqueFileName: false
  });
  console.log(`✅ Uploaded: ${result.url}`);
}

upload();
