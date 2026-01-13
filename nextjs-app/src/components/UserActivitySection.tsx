import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { getRecentlyViewed } from "@/lib/userActivity";
import { useEffect, useState } from "react";
import { RecentlyViewedCarousel } from "@/components/RecentlyViewedCarousel";

export function UserActivitySection() {
  const { user } = useUser();
  const [anonymousVehicleIds, setAnonymousVehicleIds] = useState<string[]>([]);

  useEffect(() => {
    if (!user) {
      const recent = getRecentlyViewed();
      setAnonymousVehicleIds(recent.map(v => v.id).slice(0, 12));
    }
  }, [user]);

  // Check if user has recently viewed vehicles
  const { data: vehicles } = useQuery<any[]>({
    queryKey: user
      ? ["/api/user-activity/recently-viewed"]
      : ["/api/user-activity/recently-viewed-anonymous", anonymousVehicleIds.join(",")],
    enabled: user ? true : anonymousVehicleIds.length > 0,
  });

  const hasRecentlyViewed = vehicles && vehicles.length > 0;

  // Don't render the section if there are no recently viewed vehicles
  if (!hasRecentlyViewed) {
    return null;
  }

  return (
    <section className="py-6" style={{ backgroundColor: '#F4F8FA' }}>
      <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
        <RecentlyViewedCarousel />
      </div>
    </section>
  );
}
