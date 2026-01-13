import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  
  const imagePath = path.join(process.cwd(), '..', 'attached_assets', 'stock_images', filename);
  
  if (!fs.existsSync(imagePath)) {
    return new NextResponse('Image not found', { status: 404 });
  }
  
  const imageBuffer = fs.readFileSync(imagePath);
  const ext = path.extname(filename).toLowerCase();
  
  let contentType = 'image/jpeg';
  if (ext === '.png') contentType = 'image/png';
  else if (ext === '.gif') contentType = 'image/gif';
  else if (ext === '.webp') contentType = 'image/webp';
  
  return new NextResponse(imageBuffer, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
