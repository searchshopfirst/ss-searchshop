import { useState, useEffect } from "react";
import { ChevronDown, ChevronRight, PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { ADMIN_MODULE_GROUPS, SUBPAGES, type AdminModule, type AdminModuleGroup } from "@/lib/admin-modules";

interface AdminSidebarProps {
  currentModule: string;
  currentSubpage?: string;
  onModuleChange: (moduleId: string, subpageId?: string) => void;
  enabledModules: Set<string>;
  canAccessModule: (permission: string) => boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  alerts?: Record<string, number>;
}

export function AdminSidebar({
  currentModule,
  currentSubpage,
  onModuleChange,
  enabledModules,
  canAccessModule,
  collapsed,
  onToggleCollapsed,
  alerts = {},
}: AdminSidebarProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => {
    const defaultExpanded = new Set<string>();
    ADMIN_MODULE_GROUPS.forEach(group => {
      if (group.defaultExpanded) {
        defaultExpanded.add(group.id);
      }
      if (group.modules.some(m => m.id === currentModule)) {
        defaultExpanded.add(group.id);
      }
    });
    return defaultExpanded;
  });

  useEffect(() => {
    const groupWithCurrentModule = ADMIN_MODULE_GROUPS.find(group => 
      group.modules.some(m => m.id === currentModule)
    );
    if (groupWithCurrentModule) {
      setExpandedGroups(prev => {
        if (prev.has(groupWithCurrentModule.id)) {
          return prev;
        }
        return new Set([...Array.from(prev), groupWithCurrentModule.id]);
      });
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

  const getVisibleModules = (group: AdminModuleGroup) => {
    return group.modules.filter(module => 
      enabledModules.has(module.id) && canAccessModule(module.requiredPermission)
    );
  };

  const getGroupAlertCount = (group: AdminModuleGroup) => {
    return group.modules.reduce((sum, module) => sum + (alerts[module.id] || 0), 0);
  };

  if (collapsed) {
    return (
      <div className="w-14 border-r bg-sidebar flex flex-col min-h-full h-full">
        <div className="p-2 border-b flex justify-center">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onToggleCollapsed}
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
              const alertCount = getGroupAlertCount(group);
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
                            onModuleChange(firstModule.id);
                          }
                        }}
                        data-testid={`button-group-${group.id}-collapsed`}
                      >
                        <GroupIcon className="h-4 w-4" />
                        {alertCount > 0 && (
                          <Badge 
                            variant="destructive" 
                            className="absolute -top-1 -right-1 h-4 w-4 p-0 flex items-center justify-center text-[10px]"
                          >
                            {alertCount > 9 ? "9+" : alertCount}
                          </Badge>
                        )}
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
    );
  }

  return (
    <div className="w-64 border-r bg-sidebar flex flex-col min-h-full h-full">
      <div className="p-3 border-b flex items-center justify-between">
        <span className="font-semibold text-sm">Admin Panel</span>
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={onToggleCollapsed}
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
            const alertCount = getGroupAlertCount(group);
            
            return (
              <div key={group.id} className="mb-1">
                <Collapsible open={isExpanded} onOpenChange={() => toggleGroup(group.id)}>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-between px-3 h-9 hover-elevate"
                      data-testid={`button-group-${group.id}`}
                    >
                      <span className="flex items-center gap-2">
                        <GroupIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{group.label}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        {alertCount > 0 && (
                          <Badge variant="destructive" className="h-5 text-[10px] px-1.5">
                            {alertCount}
                          </Badge>
                        )}
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </span>
                    </Button>
                  </CollapsibleTrigger>
                  
                  <CollapsibleContent>
                    <div className="pl-4 space-y-0.5 mt-0.5">
                      {visibleModules.map(module => {
                        const ModuleIcon = module.icon;
                        const isActive = currentModule === module.id;
                        const moduleAlerts = alerts[module.id] || 0;
                        const subpages = SUBPAGES[module.id];
                        const hasSubpages = subpages && subpages.length > 0;
                        
                        return (
                          <div key={module.id}>
                            {hasSubpages ? (
                              <Collapsible open={isActive}>
                                <CollapsibleTrigger asChild>
                                  <Button
                                    variant={isActive ? "secondary" : "ghost"}
                                    size="sm"
                                    className={cn(
                                      "w-full justify-between gap-2 h-8 px-2",
                                      isActive && "font-medium"
                                    )}
                                    onClick={() => {
                                      if (!isActive) {
                                        const firstSubpage = subpages[0];
                                        onModuleChange(module.id, firstSubpage?.id);
                                      }
                                    }}
                                    data-testid={`button-module-${module.id}`}
                                  >
                                    <span className="flex items-center gap-2">
                                      <ModuleIcon className="h-3.5 w-3.5" />
                                      <span className="text-left truncate text-sm">{module.label}</span>
                                    </span>
                                    <span className="flex items-center gap-1">
                                      {moduleAlerts > 0 && (
                                        <Badge variant="destructive" className="h-4 text-[9px] px-1">
                                          {moduleAlerts}
                                        </Badge>
                                      )}
                                      {isActive ? (
                                        <ChevronDown className="h-3 w-3 text-muted-foreground" />
                                      ) : (
                                        <ChevronRight className="h-3 w-3 text-muted-foreground" />
                                      )}
                                    </span>
                                  </Button>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <div className="pl-5 space-y-0.5 mt-0.5">
                                    {subpages.map(subpage => {
                                      const SubpageIcon = subpage.icon;
                                      const isSubpageActive = currentSubpage === subpage.id;
                                      
                                      return (
                                        <Button
                                          key={subpage.id}
                                          variant={isSubpageActive ? "secondary" : "ghost"}
                                          size="sm"
                                          className="w-full justify-start gap-2 h-7 px-2 text-xs"
                                          onClick={() => onModuleChange(module.id, subpage.id)}
                                          data-testid={`button-subpage-${subpage.id}`}
                                        >
                                          <SubpageIcon className="h-3 w-3" />
                                          <span className="truncate">{subpage.label}</span>
                                        </Button>
                                      );
                                    })}
                                  </div>
                                </CollapsibleContent>
                              </Collapsible>
                            ) : (
                              <Button
                                variant={isActive ? "secondary" : "ghost"}
                                size="sm"
                                className={cn(
                                  "w-full justify-start gap-2 h-8 px-2",
                                  isActive && "font-medium"
                                )}
                                onClick={() => onModuleChange(module.id)}
                                data-testid={`button-module-${module.id}`}
                              >
                                <ModuleIcon className="h-3.5 w-3.5" />
                                <span className="flex-1 text-left truncate text-sm">{module.label}</span>
                                {moduleAlerts > 0 && (
                                  <Badge variant="destructive" className="h-4 text-[9px] px-1">
                                    {moduleAlerts}
                                  </Badge>
                                )}
                              </Button>
                            )}
                          </div>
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
  );
}
