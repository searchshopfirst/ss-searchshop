import ImageKit from 'imagekit';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

console.log("URL Endpoint:", process.env.IMAGEKIT_URL_ENDPOINT);

// Get direct URL for one of the successfully uploaded images
const url = imagekit.url({
  path: "/cycle-types/cycle-adventure-v3.png"
});
console.log("Generated URL:", url);
