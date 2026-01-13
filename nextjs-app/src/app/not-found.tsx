"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Home, Search, ArrowLeft, BookOpen, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { VERTICAL_LIST, VerticalIcon } from "@/components/VerticalIcons";

const helpfulLinks = [
  { href: "/buyers-guide", label: "Buyer's Guides", icon: BookOpen },
  { href: "/categories", label: "Browse All Categories", icon: Search },
  { href: "/vehiscore", label: "Vehiscore", icon: HelpCircle },
];

export default function NotFound() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col pt-20">
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-2xl w-full text-center">
          <div className="mb-8">
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-primary/10 mb-6">
              <Search className="w-12 h-12 text-primary" />
            </div>
            <h1 className="text-5xl sm:text-6xl font-bold text-foreground mb-3">404</h1>
            <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-2">
              Looks like you took a wrong turn
            </h2>
            <p className="text-muted-foreground text-lg max-w-md mx-auto">
              The page you're looking for doesn't exist or may have been moved. 
              Let's get you back on track.
            </p>
          </div>

          <form onSubmit={handleSearch} className="mb-8 max-w-md mx-auto">
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="Search for vehicles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1"
                data-testid="input-404-search"
              />
              <Button type="submit" data-testid="button-404-search">
                <Search className="w-4 h-4 mr-2" />
                Search
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap justify-center gap-3 mb-8">
            <Button 
              variant="outline" 
              onClick={() => router.back()}
              data-testid="button-404-back"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
            <Button asChild data-testid="button-404-home">
              <Link href="/">
                <Home className="w-4 h-4 mr-2" />
                Go Home
              </Link>
            </Button>
          </div>

          <div className="border-t pt-8">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Browse Vehicles
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-8">
              {VERTICAL_LIST.map((v) => (
                <Link
                  key={v.slug}
                  href={`/${v.slug}`}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
                  data-testid={`link-404-${v.shortLabel.toLowerCase()}`}
                >
                  <VerticalIcon vertical={v.slug} size="lg" />
                  <span className="text-xs font-medium">{v.shortLabel}</span>
                </Link>
              ))}
            </div>

            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Helpful Resources
            </h3>
            <div className="flex flex-wrap justify-center gap-3">
              {helpfulLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    data-testid={`link-404-${link.label.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <Icon className="w-4 h-4" />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <footer className="py-6 text-center text-sm text-muted-foreground border-t">
        <p>
          Think this is an error?{" "}
          <Link href="/contact" className="text-primary hover:underline">
            Let us know
          </Link>
        </p>
      </footer>
    </div>
  );
}
