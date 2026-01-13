export const amazonAffiliateConfig = {
  associateTag: process.env.AMAZON_ASSOCIATE_TAG || 'searchshop-20',
  
  marketplace: 'amazon.com',
  
  getSearchUrl: (query: string, tag?: string) => {
    const affiliateTag = tag || amazonAffiliateConfig.associateTag;
    const encodedQuery = encodeURIComponent(query);
    return `https://www.amazon.com/s?k=${encodedQuery}&tag=${affiliateTag}`;
  },
  
  getProductUrl: (asin: string, tag?: string) => {
    const affiliateTag = tag || amazonAffiliateConfig.associateTag;
    return `https://www.amazon.com/dp/${asin}?tag=${affiliateTag}`;
  },
  
  disclosure: "As an Amazon Associate, SearchShop earns from qualifying purchases. Product prices and availability are accurate as of the date/time indicated and are subject to change.",
  
  shortDisclosure: "We earn from qualifying Amazon purchases.",
};

export type AmazonProduct = {
  asin?: string;
  title: string;
  searchQuery: string;
  category?: string;
};

export const generateAffiliateLink = (product: AmazonProduct): string => {
  if (product.asin) {
    return amazonAffiliateConfig.getProductUrl(product.asin);
  }
  return amazonAffiliateConfig.getSearchUrl(product.searchQuery);
};
