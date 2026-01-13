import { NextRequest, NextResponse } from 'next/server';
import { getProxiedImageUrl, isImageKitConfigured, type TransformOptions } from '@/lib/imagekit';
import { validateImageUrl, generateImageKey, generateVersionString, parseProxyParams } from '@/lib/imagePolicy';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  
  const proxyRequest = parseProxyParams(searchParams);
  
  if (!proxyRequest) {
    return NextResponse.json(
      { error: 'Missing required "url" parameter' },
      { status: 400 }
    );
  }

  const validation = validateImageUrl(proxyRequest.url);
  
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400 }
    );
  }

  if (!isImageKitConfigured()) {
    return NextResponse.redirect(proxyRequest.url);
  }

  const normalizedUrl = validation.parsed!.normalized;
  const imageKey = generateImageKey(normalizedUrl);
  const version = searchParams.get('v') || generateVersionString();

  const transformOptions: TransformOptions = {};
  if (proxyRequest.width) transformOptions.width = proxyRequest.width;
  if (proxyRequest.height) transformOptions.height = proxyRequest.height;
  if (proxyRequest.quality) transformOptions.quality = proxyRequest.quality;
  if (proxyRequest.format) transformOptions.format = proxyRequest.format;

  try {
    const proxiedUrl = getProxiedImageUrl(normalizedUrl, transformOptions, version);

    return NextResponse.json({
      success: true,
      originalUrl: proxyRequest.url,
      proxiedUrl,
      imageKey,
      version,
      transforms: transformOptions,
    });
  } catch (error) {
    console.error('[ImageProxy] Error generating proxied URL:', error);
    return NextResponse.json(
      { error: 'Failed to generate proxied URL' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (!body.urls || !Array.isArray(body.urls)) {
      return NextResponse.json(
        { error: 'Request body must contain "urls" array' },
        { status: 400 }
      );
    }

    if (body.urls.length > 100) {
      return NextResponse.json(
        { error: 'Maximum 100 URLs per request' },
        { status: 400 }
      );
    }

    const transforms: TransformOptions = body.transforms || {};
    const results: Array<{
      original: string;
      proxied: string | null;
      imageKey: string | null;
      error?: string;
    }> = [];

    for (const url of body.urls) {
      const validation = validateImageUrl(url);
      
      if (!validation.valid) {
        results.push({
          original: url,
          proxied: null,
          imageKey: null,
          error: validation.error,
        });
        continue;
      }

      if (!isImageKitConfigured()) {
        results.push({
          original: url,
          proxied: url,
          imageKey: generateImageKey(validation.parsed!.normalized),
        });
        continue;
      }

      const normalizedUrl = validation.parsed!.normalized;
      const imageKey = generateImageKey(normalizedUrl);
      const version = body.version || generateVersionString();

      try {
        const proxiedUrl = getProxiedImageUrl(normalizedUrl, transforms, version);
        results.push({
          original: url,
          proxied: proxiedUrl,
          imageKey,
        });
      } catch {
        results.push({
          original: url,
          proxied: null,
          imageKey,
          error: 'Failed to generate proxied URL',
        });
      }
    }

    return NextResponse.json({
      success: true,
      count: results.length,
      results,
    });
  } catch (error) {
    console.error('[ImageProxy] Error processing batch request:', error);
    return NextResponse.json(
      { error: 'Failed to process batch request' },
      { status: 500 }
    );
  }
}
