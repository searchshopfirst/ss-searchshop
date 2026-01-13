import ImageKit from 'imagekit';
import fs from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function upload() {
  // First try to delete the old file
  try {
    const files = await imagekit.listFiles({ path: "/cycle-types", name: "cycle-adventure-v2.png" });
    if (files.length > 0) {
      console.log("Deleting old file:", files[0].fileId);
      await imagekit.deleteFile(files[0].fileId);
    }
  } catch (e) {
    console.log("No existing file to delete");
  }

  // Upload new file
  console.log("Uploading adventure motorcycle image...");
  const buffer = fs.readFileSync('/tmp/adventure-motorcycle.png');
  const result = await imagekit.upload({
    file: buffer.toString('base64'),
    fileName: "cycle-adventure-v2.png",
    folder: "/cycle-types",
    useUniqueFileName: false
  });
  console.log(`✅ Uploaded: ${result.url}`);
}

upload();
