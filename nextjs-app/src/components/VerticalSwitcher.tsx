"use client";

import { usePathname, useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { VERTICAL_LIST, VerticalIcon } from "@/components/VerticalIcons";

export function VerticalSwitcher() {
  const pathname = usePathname();
  const router = useRouter();

  const getCurrentVertical = (): string | null => {
    const path = pathname || '';
    for (const v of VERTICAL_LIST) {
      if (path.includes(`/${v.slug}/`) || path.startsWith(`/${v.slug}`)) {
        return v.slug;
      }
    }
    return null;
  };

  const currentVertical = getCurrentVertical();

  const handleVerticalClick = (slug: string) => {
    router.push(`/${slug}/`);
  };

  return (
    <div className="fixed right-4 top-1/2 -translate-y-1/2 z-40 hidden lg:block">
      <Card className="shadow-lg border-2">
        <div className="p-2 space-y-1">
          <div className="text-xs font-semibold text-muted-foreground text-center mb-2 px-2">
            Shops
          </div>
          {VERTICAL_LIST.map((v) => {
            const isActive = currentVertical === v.slug;
            
            return (
              <Tooltip key={v.slug}>
                <TooltipTrigger asChild>
                  <Button
                    variant={isActive ? "default" : "ghost"}
                    size="sm"
                    onClick={() => handleVerticalClick(v.slug)}
                    className={cn(
                      "w-full justify-start text-left font-medium transition-all",
                      isActive && "shadow-md"
                    )}
                    data-testid={`vertical-switcher-${v.slug}`}
                  >
                    <VerticalIcon vertical={v.slug} size="sm" className="mr-2" />
                    <span className="text-xs truncate">{v.shortLabel}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">
                  <p>{v.label}</p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
