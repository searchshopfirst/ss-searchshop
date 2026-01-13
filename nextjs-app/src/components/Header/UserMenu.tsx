"use client";

import { User, Menu, Heart, Bell, Settings, LogOut, Sparkles, FileText, History as HistoryIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserMenuProps {
  user: any;
  isLoading: boolean;
  hasSavedVehicles: boolean;
  onOpenAuth: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
  compact?: boolean;
}

export function UserMenu({
  user,
  isLoading,
  hasSavedVehicles,
  onOpenAuth,
  onLogout,
  isLoggingOut,
  compact = false,
}: UserMenuProps) {
  // If we're on the client and loading, but we don't have a user, 
  // assume we're a guest to prevent flicker.
  // The actual user status will hydrate shortly.
  const showSignIn = !user || isLoading;

  if (showSignIn) {
    return compact ? (
      <button
        onClick={onOpenAuth}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-utility-sign-in"
      >
        <User className="w-3.5 h-3.5" />
        <span>{user ? "..." : "Sign In"}</span>
      </button>
    ) : (
      <Button 
        variant="outline" 
        size="sm"
        className="flex items-center gap-2 rounded-full px-3 py-2 h-auto"
        onClick={onOpenAuth}
        data-testid="button-open-auth"
      >
        <User className="w-4 h-4" />
        <Menu className="w-4 h-4" />
      </Button>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <button
            className="flex items-center gap-1.5 text-xs font-medium hover:text-foreground transition-colors"
            data-testid="button-utility-account"
          >
            <User className="w-3.5 h-3.5" />
            <span>{user.username}</span>
          </button>
        ) : (
          <Button 
            variant="outline" 
            size="sm"
            className="flex items-center gap-2 rounded-full px-3 py-2 h-auto"
            data-testid="button-account"
          >
            <User className="w-4 h-4" />
            <Menu className="w-4 h-4" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <div className="px-2 py-1.5 text-sm font-medium">
          {user.username}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/account" className="cursor-pointer" data-testid="link-my-account">
            <User className="w-4 h-4 mr-2" />
            My Account
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href="/saved" className="cursor-pointer" data-testid="link-saved-vehicles">
            <Heart className={`w-4 h-4 mr-2 ${hasSavedVehicles ? 'fill-red-500 text-red-500' : ''}`} />
            Saved Vehicles
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href="/saved-searches" className="cursor-pointer" data-testid="link-saved-searches">
            <Bell className="w-4 h-4 mr-2" />
            Saved Searches
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href="/recent-searches" className="cursor-pointer" data-testid="link-recent-searches">
            <HistoryIcon className="w-4 h-4 mr-2" />
            Recent Searches
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href="/vehiscore/saved" className="cursor-pointer" data-testid="link-saved-vehiscores">
            <Sparkles className="w-4 h-4 mr-2" />
            Saved Vehiscores
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href="/my-deals" className="cursor-pointer" data-testid="link-my-deals">
            <FileText className="w-4 h-4 mr-2" />
            My Deals
          </a>
        </DropdownMenuItem>
        {user.role === "admin" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href="/admin" className="cursor-pointer" data-testid="link-admin">
                <Settings className="w-4 h-4 mr-2" />
                Admin Dashboard
              </a>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={onLogout}
          disabled={isLoggingOut}
          className="cursor-pointer"
          data-testid="button-logout"
        >
          <LogOut className="w-4 h-4 mr-2" />
          {isLoggingOut ? "Logging out..." : "Logout"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
