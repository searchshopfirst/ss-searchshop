"use client";

import dynamic from 'next/dynamic';
import type { DealerMapClientProps } from './DealerMapClient';

const DealerMapClient = dynamic(() => import('./DealerMapClient'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-muted rounded-lg flex items-center justify-center" style={{ minHeight: '500px' }}>
      <p className="text-muted-foreground">Loading map...</p>
    </div>
  ),
});

export default function DealerMap(props: DealerMapClientProps) {
  return (
    <div 
      className="w-full h-full rounded-lg overflow-hidden"
      style={{ minHeight: '500px' }}
      data-testid="map-dealer-directory"
    >
      <DealerMapClient {...props} />
    </div>
  );
}
