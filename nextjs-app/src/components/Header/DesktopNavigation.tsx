"use client";

import { Search, ChevronDown, Sparkles, ShoppingBag } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getNavItemStyle } from "./types";

interface DesktopNavigationProps {
  isHomePage: boolean;
  currentVertical: string;
  pathname: string;
}

export function DesktopNavigation({ isHomePage, currentVertical, pathname }: DesktopNavigationProps) {
  const isSellActive = () => {
    return (pathname || '').includes('/sell');
  };

  const isDealersActive = () => {
    return (pathname || '').includes('/dealers') || (pathname || '').includes('/for-dealers');
  };

  const isFinancingActive = () => {
    return (pathname || '').includes('/financing');
  };

  const isAccessoriesActive = () => {
    return (pathname || '').includes('/accessories');
  };

  const isDiscoverActive = () => {
    return (pathname || '').includes('/discover');
  };

  const isResearchActive = () => {
    return (pathname || '').includes('/buyers-guide') || 
           (pathname || '').includes('/pricing-tools') || 
           (pathname || '').includes('/reviews') ||
           (pathname || '').includes('/vehiscore') ||
           (pathname || '').includes('/articles') ||
           (pathname || '').includes('/resources');
  };

  const isShopActive = () => {
    return (pathname || '').includes('/categories') || 
           (pathname || '').includes('/search') ||
           (pathname || '').includes('/explore');
  };

  return (
    <nav className="hidden xl:flex items-center gap-6" style={{ contain: 'layout', minWidth: '400px' }}>
      <a 
        href="/categories" 
        className="text-sm font-medium px-3 py-2 rounded-md flex items-center gap-1.5 bg-[#EBF5FE] text-[#3F6EAF]" 
        style={isShopActive() ? { backgroundColor: '#d4e8fc' } : undefined}
        data-testid="link-all-types"
      >
        <Search className="w-4 h-4" />
        Shop
      </a>
      <a 
        href="/sell" 
        className={isSellActive() ? "text-sm font-medium px-3 py-2 rounded-md" : "text-sm font-medium hover-elevate px-3 py-2 rounded-md"}
        style={getNavItemStyle(isSellActive())}
        data-testid="link-sell"
      >
        Sell/Trade
      </a>
      <a 
        href="/dealers" 
        className={isDealersActive() ? "text-sm font-medium px-3 py-2 rounded-md" : "text-sm font-medium hover-elevate px-3 py-2 rounded-md"}
        style={getNavItemStyle(isDealersActive())}
        data-testid="link-find-dealer"
      >
        Find a Dealer
      </a>
      <a 
        href="/financing" 
        className={isFinancingActive() ? "text-sm font-medium px-3 py-2 rounded-md" : "text-sm font-medium hover-elevate px-3 py-2 rounded-md"}
        style={getNavItemStyle(isFinancingActive())}
        data-testid="link-financing"
      >
        Financing
      </a>
      <a 
        href="/accessories" 
        className={isAccessoriesActive() ? "text-sm font-medium px-3 py-2 rounded-md flex items-center gap-1.5" : "text-sm font-medium hover-elevate px-3 py-2 rounded-md flex items-center gap-1.5"}
        style={getNavItemStyle(isAccessoriesActive())}
        data-testid="link-accessories"
      >
        <ShoppingBag className="w-4 h-4" />
        Accessories
      </a>
      <a 
        href="/discover" 
        className={isDiscoverActive() ? "text-sm font-medium px-3 py-2 rounded-md flex items-center gap-1.5" : "text-sm font-medium hover-elevate px-3 py-2 rounded-md flex items-center gap-1.5"}
        style={isDiscoverActive() ? getNavItemStyle(true) : { color: 'hsl(206, 80%, 39%)' }}
        data-testid="link-discover"
      >
        <Sparkles className="w-4 h-4" style={{ color: 'hsl(206, 80%, 39%)' }} />
        Discover
      </a>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button 
            className={isResearchActive() ? "text-sm font-medium px-3 py-2 rounded-md flex items-center gap-1" : "text-sm font-medium hover-elevate px-3 py-2 rounded-md flex items-center gap-1"}
            style={getNavItemStyle(isResearchActive())}
            data-testid="button-research"
          >
            Research
            <ChevronDown className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          <DropdownMenuItem asChild>
            <a href="/buyers-guide" className="cursor-pointer" data-testid="link-buyers-guide">
              Buyer's Guides
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href="/pricing-tools" className="cursor-pointer" data-testid="link-pricing-tools">
              Pricing Tools
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href="/vehiscore" className="cursor-pointer" data-testid="link-vehiscore">
              Vehiscore
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href="/articles" className="cursor-pointer" data-testid="link-articles">
              Articles
            </a>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <a href="/resources" className="cursor-pointer" data-testid="link-all-resources">
              View All Resources
            </a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
