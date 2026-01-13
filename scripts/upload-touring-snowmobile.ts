import ImageKit from 'imagekit';
import fs from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function upload() {
  console.log("Uploading touring snowmobile image...");
  const buffer = fs.readFileSync('/tmp/touring-snowmobile.jpg');
  const result = await imagekit.upload({
    file: buffer.toString('base64'),
    fileName: "snowmobile-touring-v2.png",
    folder: "/snowmobile-types",
    useUniqueFileName: false
  });
  console.log(`✅ Uploaded: ${result.url}`);
}

upload();
