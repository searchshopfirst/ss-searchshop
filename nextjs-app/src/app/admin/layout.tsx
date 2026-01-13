"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { QueryClientProvider, useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { LogOut, PanelLeft, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { ADMIN_MODULE_GROUPS, getAllModules, SUBPAGES, type AdminModuleGroup } from "@/lib/admin-modules";
import { cn } from "@/lib/utils";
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

function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(["content", "inventory", "system"]));
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());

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

  const getCurrentModuleFromPath = () => {
    const pathParts = pathname?.split('/').filter(Boolean) || [];
    if (pathParts.length >= 2 && pathParts[0] === 'admin') {
      return pathParts[1];
    }
    return 'dashboard';
  };

  const currentModule = getCurrentModuleFromPath();

  useEffect(() => {
    const groupWithCurrentModule = ADMIN_MODULE_GROUPS.find(group => 
      group.modules.some(m => m.id === currentModule)
    );
    if (groupWithCurrentModule) {
      setExpandedGroups(prev => new Set([...Array.from(prev), groupWithCurrentModule.id]));
    }
  }, [currentModule]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => {
      const next = new Set(Array.from(prev));
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const toggleModule = (moduleId: string) => {
    setExpandedModules(prev => {
      const next = new Set(Array.from(prev));
      if (next.has(moduleId)) {
        next.delete(moduleId);
      } else {
        next.add(moduleId);
      }
      return next;
    });
  };

  const hasSubpages = (moduleId: string): boolean => {
    return !!SUBPAGES[moduleId] && SUBPAGES[moduleId].length > 0;
  };

  const getVisibleModules = (group: AdminModuleGroup) => {
    return group.modules.filter(module => 
      enabledModules.has(module.id) && canAccessPermission(module.requiredPermission)
    );
  };

  const handleModuleClick = (moduleId: string, subpageId?: string) => {
    // Map module IDs to routes - all modules must go through query params to Admin.tsx legacy page
    const moduleRoutes: Record<string, string> = {
      'dashboard': '/admin',
      'alerts': '/admin?tab=overview',
      'system': '/admin?tab=system',
      'vehicles': '/admin?tab=data',
      'dealers': '/admin?tab=dealers',
      'feeds': '/admin?tab=feeds',
      'scraper': '/admin?tab=scraper',
      'field-visibility': '/admin/field-visibility',
      'normalization': '/admin?tab=normalization',
      'image-analysis': '/admin?tab=data&subpage=image-analysis',
      'model-review': '/admin?tab=model-review',
      'deals': '/admin?tab=deals',
      'products': '/admin?tab=products',
      'product-categories': '/admin/product-categories',
      'articles': '/admin?tab=articles',
      'popular-searches': '/admin/popular-searches',
      'collection-boxes': '/admin/collection-boxes',
      'banners': '/admin?tab=banners',
      'ad-zones': '/admin?tab=ads',
      'campaigns': '/admin/campaigns',
      'users': '/admin?tab=users',
      'security': '/admin?tab=security',
      'settings': '/admin/settings',
      'seo': '/admin/seo',
      'vehiscore': '/admin/vehiscore',
      'manufacturers': '/admin?tab=manufacturers',
      'market-data': '/admin/market-data',
      'search-analytics': '/admin/search-analytics',
      'facebook': '/admin/facebook',
      'leads': '/admin?tab=leads',
      'email-marketing': '/admin?tab=marketing',
      'monitoring': '/admin?tab=system',
    };
    
    let route = moduleRoutes[moduleId] || `/admin?tab=${moduleId}`;
    
    // Handle subpages - append subpage to route
    if (subpageId) {
      // For tab-based routes, add subpage param
      if (route.includes('?tab=')) {
        route += `&subpage=${subpageId}`;
      } else {
        // For path-based routes, check if it already has query params
        route += route.includes('?') ? `&subpage=${subpageId}` : `?subpage=${subpageId}`;
      }
    }
    
    router.push(route);
  };

  if (sidebarCollapsed) {
    return (
      <TooltipProvider>
        <div className="min-h-screen h-screen bg-background flex overflow-hidden">
          <div className="w-14 border-r bg-sidebar flex flex-col min-h-full h-full">
            <div className="p-2 border-b flex justify-center">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setSidebarCollapsed(false)}
                data-testid="button-expand-sidebar"
              >
                <PanelLeft className="h-4 w-4" />
              </Button>
            </div>
            <ScrollArea className="flex-1">
              <div className="py-2">
                {ADMIN_MODULE_GROUPS.map(group => {
                  const visibleModules = getVisibleModules(group);
                  if (visibleModules.length === 0) return null;
                  
                  const GroupIcon = group.icon;
                  const isActive = group.modules.some(m => m.id === currentModule);
                  
                  return (
                    <div key={group.id} className="px-2 py-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant={isActive ? "secondary" : "ghost"}
                            size="icon"
                            className="w-full relative"
                            onClick={() => {
                              const firstModule = visibleModules[0];
                              if (firstModule) {
                                handleModuleClick(firstModule.id);
                              }
                            }}
                            data-testid={`button-group-${group.id}-collapsed`}
                          >
                            <GroupIcon className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          <p>{group.label}</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>
          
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
            
            <main className="flex-1 overflow-auto">
              {children}
            </main>
          </div>
        </div>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen h-screen bg-background flex overflow-hidden">
        <div className="w-64 border-r bg-sidebar flex flex-col min-h-full h-full">
          <div className="p-3 border-b flex items-center justify-between">
            <span className="font-semibold text-sm">Admin Panel</span>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setSidebarCollapsed(true)}
              data-testid="button-collapse-sidebar"
              className="h-8 w-8"
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
          </div>
          
          <ScrollArea className="flex-1">
            <div className="py-2">
              {ADMIN_MODULE_GROUPS.map(group => {
                const visibleModules = getVisibleModules(group);
                if (visibleModules.length === 0) return null;
                
                const GroupIcon = group.icon;
                const isExpanded = expandedGroups.has(group.id);
                
                return (
                  <div key={group.id} className="mb-1">
                    <Collapsible open={isExpanded} onOpenChange={() => toggleGroup(group.id)}>
                      <CollapsibleTrigger asChild>
                        <Button
                          variant="ghost"
                          className="w-full justify-between px-3 h-9 hover-elevate"
                          data-testid={`button-group-${group.id}`}
                        >
                          <div className="flex items-center gap-2">
                            <GroupIcon className="h-4 w-4" />
                            <span className="text-sm">{group.label}</span>
                          </div>
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="ml-4 pl-2 border-l">
                          {visibleModules.map(module => {
                            const ModuleIcon = module.icon;
                            const isActive = currentModule === module.id;
                            const moduleHasSubpages = hasSubpages(module.id);
                            const isModuleExpanded = expandedModules.has(module.id);
                            const subpages = SUBPAGES[module.id] || [];
                            
                            if (moduleHasSubpages) {
                              return (
                                <div key={module.id}>
                                  <Button
                                    variant={isActive ? "secondary" : "ghost"}
                                    className={cn(
                                      "w-full justify-between px-3 h-8 text-sm",
                                      isActive && "bg-accent"
                                    )}
                                    onClick={() => {
                                      toggleModule(module.id);
                                      if (!isModuleExpanded) {
                                        handleModuleClick(module.id);
                                      }
                                    }}
                                    data-testid={`button-module-${module.id}`}
                                  >
                                    <div className="flex items-center">
                                      <ModuleIcon className="h-4 w-4 mr-2" />
                                      {module.label}
                                    </div>
                                    {isModuleExpanded ? (
                                      <ChevronDown className="h-3 w-3" />
                                    ) : (
                                      <ChevronRight className="h-3 w-3" />
                                    )}
                                  </Button>
                                  {isModuleExpanded && (
                                    <div className="ml-4 pl-2 border-l">
                                      {subpages.map(subpage => {
                                        const SubpageIcon = subpage.icon;
                                        return (
                                          <Button
                                            key={subpage.id}
                                            variant="ghost"
                                            className="w-full justify-start px-3 h-7 text-xs"
                                            onClick={() => handleModuleClick(module.id, subpage.id)}
                                            data-testid={`button-subpage-${module.id}-${subpage.id}`}
                                          >
                                            <SubpageIcon className="h-3 w-3 mr-2" />
                                            {subpage.label}
                                          </Button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            }
                            
                            return (
                              <Button
                                key={module.id}
                                variant={isActive ? "secondary" : "ghost"}
                                className={cn(
                                  "w-full justify-start px-3 h-8 text-sm",
                                  isActive && "bg-accent"
                                )}
                                onClick={() => handleModuleClick(module.id)}
                                data-testid={`button-module-${module.id}`}
                              >
                                <ModuleIcon className="h-4 w-4 mr-2" />
                                {module.label}
                              </Button>
                            );
                          })}
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </div>
        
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
          
          <main className="flex-1 overflow-auto">
            {children}
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </QueryClientProvider>
  );
}
