import ImageKit from 'imagekit';
import fs from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function upload() {
  console.log("Uploading to snowmobile-types folder as test...");
  const buffer = fs.readFileSync('/tmp/adventure-motorcycle.png');
  const result = await imagekit.upload({
    file: buffer.toString('base64'),
    fileName: "adventure-test.png",
    folder: "/snowmobile-types",
    useUniqueFileName: false
  });
  console.log(`✅ Uploaded: ${result.url}`);
}

upload();
