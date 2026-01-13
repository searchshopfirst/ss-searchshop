"use client";

import dynamic from "next/dynamic";

const VerticalHomeClient = dynamic(() => import("./vertical-home-client"), { 
  ssr: false,
  loading: () => <VerticalHomeSkeleton />
});

function VerticalHomeSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4">
        <div className="animate-pulse space-y-6">
          <div className="h-12 bg-muted rounded w-1/3 mx-auto"></div>
          <div className="h-64 bg-muted rounded"></div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-48 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerticalHomeWrapper() {
  return <VerticalHomeClient />;
}
