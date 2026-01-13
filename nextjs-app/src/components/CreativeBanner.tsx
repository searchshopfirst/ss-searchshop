"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Tent, Ship, Mountain, Sun, Snowflake, Bike } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

interface ThemeBanner {
  id: string;
  title: string;
  subtitle: string;
  gradient: string;
  icon: typeof Tent;
  href: string;
  image: string;
  position?: string;
}

const themeBanners: ThemeBanner[] = [
  {
    id: "summer-adventure",
    title: "Summer Adventure",
    subtitle: "RVs & Boats ready for the season",
    gradient: "bg-[#1565C0]",
    icon: Sun,
    href: "/rv/search?featured=true",
    image: "/images/themes/summer-adventure.jpg",
    position: "center 25%",
  },
  {
    id: "outdoor-explorer",
    title: "Trail Ready",
    subtitle: "ATVs & Motorcycles for every terrain",
    gradient: "bg-[#2E7D32]",
    icon: Mountain,
    href: "/atv/search",
    image: "/images/themes/trail-ready.jpg",
    position: "center 30%",
  },
  {
    id: "water-sports",
    title: "On The Water",
    subtitle: "Pontoons, fishing boats & more",
    gradient: "bg-[#0097A7]",
    icon: Ship,
    href: "/boat/search",
    image: "/images/themes/water-sports.jpg",
    position: "center 20%",
  },
  {
    id: "winter-ready",
    title: "Winter Ready",
    subtitle: "Snowmobiles for the slopes",
    gradient: "bg-[#0288D1]",
    icon: Snowflake,
    href: "/snowmobile/search",
    image: "/images/themes/winter-ready.jpg",
    position: "center 25%",
  },
];

export function CreativeBanner() {
  return (
    <section className="py-4 md:py-8" data-testid="creative-banner-section">
      <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {themeBanners.map((banner) => {
            const Icon = banner.icon;
            return (
              <Link 
                key={banner.id} 
                href={banner.href}
                className="block"
              >
                <Card 
                  className="overflow-hidden hover-elevate active-elevate-2 cursor-pointer border-0 shadow-lg h-full"
                  data-testid={`banner-${banner.id}`}
                >
                  <CardContent className="p-0 flex flex-col h-[260px] sm:h-[220px]">
                    <div className="relative flex-1">
                      <Image 
                        src={banner.image} 
                        alt={banner.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-cover"
                        style={{ objectPosition: banner.position || "center" }}
                        quality={90}
                      />
                    </div>
                    <div className={`${banner.gradient} p-3 text-white`}>
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className="w-4 h-4" />
                        <h3 className="font-bold text-sm">{banner.title}</h3>
                      </div>
                      <p className="text-xs opacity-90">{banner.subtitle}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card 
            className="overflow-hidden hover-elevate active-elevate-2 cursor-pointer border-0 shadow-lg"
            data-testid="banner-family-camping"
          >
            <Link href="/rv/search?sleepingCapacity=6">
              <CardContent className="p-0 flex flex-col h-[280px] sm:h-[240px]">
                <div className="relative flex-1">
                  <Image 
                    src="/images/themes/family-camping.jpg"
                    alt="Family Camping"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover"
                    style={{ objectPosition: "center 35%" }}
                    quality={90}
                  />
                </div>
                <div className="bg-[#E65100] p-3 text-white">
                  <div className="flex items-center gap-2 mb-1">
                    <Tent className="w-4 h-4" />
                    <h3 className="font-bold text-sm">Family Camping</h3>
                  </div>
                  <p className="text-xs opacity-90">RVs with room for the whole family</p>
                </div>
              </CardContent>
            </Link>
          </Card>

          <Card 
            className="overflow-hidden hover-elevate active-elevate-2 cursor-pointer border-0 shadow-lg"
            data-testid="banner-weekend-rider"
          >
            <Link href="/cycle/search">
              <CardContent className="p-0 flex flex-col h-[280px] sm:h-[240px]">
                <div className="relative flex-1">
                  <Image 
                    src="/images/themes/weekend-rider.jpg"
                    alt="Weekend Rider"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover"
                    style={{ objectPosition: "center 30%" }}
                    quality={90}
                  />
                </div>
                <div className="bg-[#E65100] p-3 text-white">
                  <div className="flex items-center gap-2 mb-1">
                    <Bike className="w-4 h-4" />
                    <h3 className="font-bold text-sm">Weekend Rider</h3>
                  </div>
                  <p className="text-xs opacity-90">Motorcycles for the open road</p>
                </div>
              </CardContent>
            </Link>
          </Card>
        </div>
      </div>
    </section>
  );
}

export default CreativeBanner;
