"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminSidebar } from "./AdminSidebar";
import { getAllModules } from "@/lib/admin-modules";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import logoImage from "@assets/2024newlogo@2x_1761498247150.png";

interface UserData {
  user?: {
    id: string;
    username: string;
    email: string;
    role: string;
  };
}

interface UserRoleData {
  permissions?: Record<string, boolean>;
}

interface AdminLayoutProps {
  children: React.ReactNode;
  currentModule: string;
  currentSubpage?: string;
  onModuleChange: (moduleId: string, subpageId?: string) => void;
  alerts?: Record<string, number>;
}

export function AdminLayout({ 
  children, 
  currentModule, 
  currentSubpage, 
  onModuleChange,
  alerts = {}
}: AdminLayoutProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const { data: currentUser } = useQuery<UserData>({
    queryKey: ["/api/user"],
  });

  const { data: userRole } = useQuery<UserRoleData>({
    queryKey: ["/api/admin/user-role"],
    enabled: !!currentUser?.user,
  });

  const logoutMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/logout"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      router.push("/");
      toast({
        title: "Logged Out",
        description: "You have been logged out successfully.",
      });
    },
  });

  const canAccessPermission = (permission: string): boolean => {
    if (!currentUser?.user) return false;
    
    if (currentUser.user.role === "admin") return true;
    
    if (userRole?.permissions) {
      const permissions = userRole.permissions;
      if (permissions[permission] === true) return true;
    }
    
    return false;
  };

  const enabledModules = new Set(
    getAllModules()
      .filter(m => canAccessPermission(m.requiredPermission))
      .map(m => m.id)
  );

  return (
    <TooltipProvider>
      <div className="min-h-screen h-screen bg-background flex overflow-hidden">
        <AdminSidebar
          currentModule={currentModule}
          currentSubpage={currentSubpage}
          onModuleChange={onModuleChange}
          enabledModules={enabledModules}
          canAccessModule={canAccessPermission}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed(!sidebarCollapsed)}
          alerts={alerts}
        />
        
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b bg-card flex items-center justify-between px-4 flex-shrink-0">
            <div className="flex items-center gap-4">
              <img 
                src={logoImage.src} 
                alt="SearchShop" 
                className="h-6 w-auto cursor-pointer" 
                onClick={() => router.push("/")}
                data-testid="img-admin-logo"
              />
              <div className="hidden sm:block">
                <h1 className="text-lg font-semibold">Admin Dashboard</h1>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {currentUser?.user && (
                <span className="text-sm text-muted-foreground hidden sm:block">
                  {currentUser.user.username}
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push("/")}
                data-testid="button-back-home"
              >
                Back to Site
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                data-testid="button-logout"
              >
                <LogOut className="w-4 h-4 mr-2" />
                {logoutMutation.isPending ? "..." : "Logout"}
              </Button>
            </div>
          </header>
          
          <main className="flex-1 overflow-auto p-4 md:p-6">
            {children}
          </main>
          
          <footer className="h-12 border-t bg-card flex items-center justify-between px-4 flex-shrink-0">
            <div className="flex items-center gap-2">
              <img 
                src={logoImage.src} 
                alt="SearchShop" 
                className="h-5 w-auto opacity-60" 
              />
              <span className="text-xs text-muted-foreground">
                Admin Panel
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              &copy; {new Date().getFullYear()} SearchShop. All rights reserved.
            </div>
          </footer>
        </div>
      </div>
    </TooltipProvider>
  );
}
