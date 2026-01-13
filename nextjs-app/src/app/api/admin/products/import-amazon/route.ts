import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { fetchAmazonProduct, isRainforestConfigured } from '@/lib/services/rainforest-api';
import { amazonAffiliateConfig } from '@/lib/config/amazon-affiliate';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isRainforestConfigured()) {
      return NextResponse.json(
        { error: 'Rainforest API not configured. Please add RAINFOREST_API_KEY to your environment.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { amazonUrl } = body;

    if (!amazonUrl) {
      return NextResponse.json({ error: 'Amazon URL is required' }, { status: 400 });
    }

    const result = await fetchAmazonProduct(amazonUrl);

    if (!result.success || !result.data) {
      return NextResponse.json(
        { error: result.error || 'Failed to fetch product data' },
        { status: 400 }
      );
    }

    const { data } = result;

    const affiliateUrl = amazonAffiliateConfig.getProductUrl(data.asin);

    const productData = {
      name: data.title,
      description: data.description,
      brand: data.brand,
      price: data.price ? data.price.toString() : '',
      imageUrl: data.imageUrl,
      additionalImages: data.images.slice(1, 5),
      affiliateUrl: affiliateUrl,
      asin: data.asin,
      rating: data.rating,
      reviewCount: data.reviewCount,
      features: data.features,
      amazonCategory: data.category,
      availability: data.availability,
    };

    return NextResponse.json({
      success: true,
      product: productData,
    });
  } catch (error) {
    console.error('Amazon import error:', error);
    return NextResponse.json(
      { error: 'Failed to import product data' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const configured = isRainforestConfigured();
    return NextResponse.json({ configured });
  } catch {
    return NextResponse.json({ configured: false });
  }
}
