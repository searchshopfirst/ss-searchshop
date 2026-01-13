"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { SeoPageAnalyzer } from "@/components/admin/SeoPageAnalyzer";

export default function SeoPageAnalyzerPage() {
  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/seo">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">SEO Page Analyzer</h1>
          <p className="text-muted-foreground">
            Analyze and optimize SEO metadata for all website pages
          </p>
        </div>
      </div>

      <SeoPageAnalyzer />
    </div>
  );
}
