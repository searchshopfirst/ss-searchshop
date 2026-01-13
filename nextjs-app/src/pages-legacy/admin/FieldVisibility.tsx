import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Database, CheckCircle2, AlertCircle, RefreshCw, ArrowLeft, GripVertical, DollarSign, Hash, Calendar, FileText, ListFilter, Link2, Settings, Image, ChevronDown, ChevronRight } from "lucide-react";
import { VerticalIcon, type VerticalSlug } from "@/components/VerticalIcons";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useDroppable,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface FieldVisibility {
  id: string;
  fieldName: string;
  displayLabel: string;
  fieldCategory: string;
  fieldOrder: number;
  description: string | null;
  enabledForRv: boolean;
  enabledForBoat: boolean;
  enabledForCycle: boolean;
  enabledForAtv: boolean;
  enabledForAuto: boolean;
  enabledForSnowmobile: boolean;
  isCustomField: boolean;
  isCoreField: boolean;
  isNormalizedFilter: boolean;
}

const VERTICALS = [
  { key: 'enabledForRv' as const, label: 'RV', vertical: 'rv' as const },
  { key: 'enabledForBoat' as const, label: 'Boat', vertical: 'boat' as const },
  { key: 'enabledForCycle' as const, label: 'Cycle', vertical: 'cycle' as const },
  { key: 'enabledForAtv' as const, label: 'ATV', vertical: 'atv' as const },
  { key: 'enabledForAuto' as const, label: 'Auto', vertical: 'auto' as const },
  { key: 'enabledForSnowmobile' as const, label: 'Snowmobile', vertical: 'snowmobile' as const },
];

// Helper function to get icon for field type
function getFieldTypeIcon(fieldName: string) {
  const name = fieldName.toLowerCase();
  
  // Currency/Price fields
  if (name.includes('price') || name.includes('cost') || name === 'msrp' || name.includes('payment') || name.includes('fee')) {
    return { icon: DollarSign, label: 'Currency', color: 'text-green-600 dark:text-green-400' };
  }
  
  // Date fields
  if (name.includes('date') || name.includes('year')) {
    return { icon: Calendar, label: 'Date', color: 'text-blue-600 dark:text-blue-400' };
  }
  
  // Numeric fields
  if (name.includes('mileage') || name.includes('odometer') || name.includes('hours') || 
      name.includes('sleeps') || name.includes('slides') || name.includes('passengers') ||
      name.includes('weight') || name.includes('length') || name === 'horsepower' ||
      name.includes('_cc') || name.includes('capacity') || name.includes('gross')) {
    return { icon: Hash, label: 'Number', color: 'text-purple-600 dark:text-purple-400' };
  }
  
  // Select/Dropdown fields
  if (name.includes('condition') || name.includes('fuel_type') || name.includes('transmission') ||
      name === 'type' || name === 'make' || name === 'model' || name.includes('color') ||
      name.includes('drive') || name === 'vertical') {
    return { icon: ListFilter, label: 'Select', color: 'text-orange-600 dark:text-orange-400' };
  }
  
  // Reference/ID fields
  if (name.includes('_id') || name === 'stock_number' || name === 'vin') {
    return { icon: Link2, label: 'Reference', color: 'text-gray-600 dark:text-gray-400' };
  }
  
  // Image fields
  if (name.includes('photo') || name.includes('image') || name.includes('picture')) {
    return { icon: Image, label: 'Image', color: 'text-pink-600 dark:text-pink-400' };
  }
  
  // Text/Description fields (default)
  return { icon: FileText, label: 'Text', color: 'text-slate-600 dark:text-slate-400' };
}


// Universal categories (applicable to all verticals) - 11 categories
const UNIVERSAL_CATEGORIES = [
  'General Information',
  'Engine / Powertrain / Performance',
  'Drivetrain / Transmission / Chassis / Suspension',
  'Dimensions & Capacities / Weight',
  'Electrical & Lighting / Controls',
  'Comfort & Ergonomics / Convenience',
  'Safety & Security / Protection',
  'Technology & Infotainment / Instrumentation',
  'Packages & Options',
  'Warranty & Compliance / Maintenance',
  'Dealer / Marketing Data',
];

// Vertical-specific categories (organized by vertical) - 55 categories total
const VERTICAL_SPECIFIC_CATEGORIES: Record<string, string[]> = {
  rv: [
    'HVAC & Insulation',
    'Kitchen & Appliances',
    'Bathroom & Plumbing',
    'Bedroom & Comfort',
    'Interior Features',
    'Exterior & Construction',
    'Towing & Handling',
    'Dimensions & Capacities (Detailed)',
  ],
  auto: [
    'Exterior Features',
    'Interior Features',
    'Wheels & Tires',
    'Fuel Economy & Emissions',
    'Safety & Driver Assistance',
    'Infotainment & Connectivity',
  ],
  boat: [
    'Hull & Construction',
    'Deck & Cockpit Features',
    'Cabin & Interior',
    'Engine & Propulsion',
    'Fuel & Performance',
    'Electrical & Controls',
    'Navigation & Electronics',
    'Plumbing & Water Systems',
    'Trailer & Transport',
    'Safety & Equipment',
  ],
  cycle: [
    'Engine & Performance',
    'Transmission & Drivetrain',
    'Chassis & Suspension',
    'Brakes & Wheels',
    'Fuel & Efficiency',
    'Comfort & Ergonomics',
    'Electrical & Lighting',
    'Technology & Instrumentation',
    'Safety & Protection',
  ],
  atv: [
    'Engine & Powertrain',
    'Transmission & Driveline',
    'Chassis & Suspension',
    'Wheels & Tires',
    'Braking System',
    'Steering & Handling',
    'Cargo & Towing',
    'Electrical & Lighting',
    'Comfort & Ergonomics',
    'Technology & Displays',
    'Safety & Protection',
  ],
  snowmobile: [
    'Engine & Performance',
    'Drive System & Track',
    'Chassis & Suspension',
    'Dimensions & Weight',
    'Fuel & Range',
    'Steering & Handling',
    'Brakes',
    'Electrical & Lighting',
    'Comfort & Controls',
    'Technology & Instrumentation',
    'Safety & Protection',
  ],
};

interface FieldStats {
  verticalCounts: Record<string, number>;
  fieldStats: Record<string, Record<string, { count: number; percentage: number }>>;
}

// Droppable Category Header Component with Collapse/Expand
function DroppableCategoryHeader({ 
  category, 
  categoryFields,
  intendedVertical,
  isCollapsed,
  onToggle,
  onRename
}: { 
  category: string; 
  categoryFields: FieldVisibility[];
  intendedVertical?: { vertical: VerticalSlug; label: string };
  isCollapsed: boolean;
  onToggle: () => void;
  onRename: (oldName: string, newName: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `category-${category}`,
  });

  const [editingCategory, setEditingCategory] = useState(false);
  const [categoryName, setCategoryName] = useState(category);
  const categoryInputRef = useRef<HTMLInputElement>(null);

  // Update local state when category prop changes
  useEffect(() => {
    setCategoryName(category);
  }, [category]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (editingCategory && categoryInputRef.current) {
      categoryInputRef.current.focus();
      categoryInputRef.current.select();
    }
  }, [editingCategory]);

  const handleCategoryBlur = () => {
    setEditingCategory(false);
    const trimmedName = categoryName.trim();
    if (trimmedName && trimmedName !== category) {
      onRename(category, trimmedName);
    } else {
      // Reset to original if empty or unchanged
      setCategoryName(category);
    }
  };

  const handleCategoryKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleCategoryBlur();
    } else if (e.key === 'Escape') {
      setCategoryName(category);
      setEditingCategory(false);
    }
  };

  return (
    <CardHeader 
      ref={setNodeRef}
      className={`${isOver ? 'bg-primary/10 border-2 border-primary' : ''}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 flex-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggle}
            className="h-8 w-8 p-0"
            data-testid={`button-toggle-${category}`}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
          <div className="flex-1">
            {editingCategory ? (
              <Input
                ref={categoryInputRef}
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                onBlur={handleCategoryBlur}
                onKeyDown={handleCategoryKeyDown}
                className="h-8 text-xl font-semibold w-full max-w-md"
                data-testid={`input-category-${category}`}
              />
            ) : (
              <CardTitle 
                className="text-xl cursor-pointer hover:text-primary transition-colors"
                onClick={() => setEditingCategory(true)}
                title="Click to edit category name"
                data-testid={`title-category-${category}`}
              >
                {category}
              </CardTitle>
            )}
            <CardDescription>
              {intendedVertical && (
                <span className="text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1">
                  Intended for: <VerticalIcon vertical={intendedVertical.vertical} size="sm" /> {intendedVertical.label}
                </span>
              )}
              {intendedVertical && ' • '}
              {categoryFields.length} field{categoryFields.length !== 1 ? 's' : ''}
              {categoryFields.length > 0 && ' • Drag to reorder or move between categories'}
              {isOver && ' • Drop here to move field to this category'}
            </CardDescription>
          </div>
        </div>
      </div>
    </CardHeader>
  );
}

// Sortable Row Component
function SortableFieldRow({ 
  field, 
  savingFields, 
  stats,
  isStatsLoading,
  handleToggle,
  updateFieldMutation,
  onUpdate
}: { 
  field: FieldVisibility; 
  savingFields: Set<string>; 
  stats: FieldStats | undefined;
  isStatsLoading: boolean;
  handleToggle: (field: FieldVisibility, key: keyof FieldVisibility, value: boolean) => void;
  updateFieldMutation: any;
  onUpdate: (id: string, updates: Partial<FieldVisibility>) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isSaving = savingFields.has(field.id);
  
  // Local state for display label editing
  const [editedLabel, setEditedLabel] = useState(field.displayLabel);
  const labelUpdateTimeout = useRef<NodeJS.Timeout | null>(null);
  
  // Update local state when field changes (from reordering, etc.)
  useEffect(() => {
    setEditedLabel(field.displayLabel);
  }, [field.displayLabel]);
  
  // Debounced update for display label
  const handleLabelChange = (newLabel: string) => {
    setEditedLabel(newLabel);
    
    // Clear existing timeout
    if (labelUpdateTimeout.current) {
      clearTimeout(labelUpdateTimeout.current);
    }
    
    // Set new timeout for debounced save (500ms)
    labelUpdateTimeout.current = setTimeout(async () => {
      if (newLabel !== field.displayLabel && newLabel.trim().length > 0) {
        try {
          await updateFieldMutation.mutateAsync({
            id: field.id,
            updates: { displayLabel: newLabel.trim() },
          });
          
          // Update local state optimistically
          onUpdate(field.id, { displayLabel: newLabel.trim() });
        } catch (error) {
          // Revert on error
          setEditedLabel(field.displayLabel);
        }
      }
    }, 500);
  };

  return (
    <TableRow 
      ref={setNodeRef} 
      style={style}
      data-testid={`field-row-${field.id}`}
      className={isDragging ? "bg-muted" : ""}
    >
      <TableCell className="w-8">
        <div 
          {...attributes} 
          {...listeners}
          className="cursor-grab active:cursor-grabbing hover-elevate rounded p-1"
          data-testid={`drag-handle-${field.id}`}
        >
          <GripVertical className="w-4 h-4 text-muted-foreground" />
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1">
          <Input
            value={editedLabel}
            onChange={(e) => handleLabelChange(e.target.value)}
            className="font-medium h-8 px-2"
            placeholder="Display Label"
            data-testid={`input-display-label-${field.id}`}
          />
          <div className="text-xs text-muted-foreground font-mono">
            {field.fieldName}
          </div>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge 
              variant={field.isCoreField ? "default" : "secondary"}
              className="text-xs w-fit"
            >
              {field.isCoreField ? "Core" : "Custom"}
            </Badge>
            {field.isNormalizedFilter && (
              <Badge 
                variant="outline"
                className="text-xs w-fit bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700"
              >
                Filter
              </Badge>
            )}
          </div>
          {(() => {
            const fieldType = getFieldTypeIcon(field.fieldName);
            const IconComponent = fieldType.icon;
            return (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <IconComponent className={`w-3.5 h-3.5 ${fieldType.color}`} />
                <span>{fieldType.label}</span>
              </div>
            );
          })()}
        </div>
      </TableCell>
      {VERTICALS.map((vertical) => {
        // Calculate usage stats for color coding
        const fieldStat = stats?.fieldStats?.[field.id]?.[vertical.vertical];
        const count = fieldStat?.count || 0;
        const percentage = fieldStat?.percentage || 0;
        
        // Determine color based on usage stats
        const hasStats = stats && fieldStat !== undefined;
        const hasZeroRecords = hasStats && count === 0;
        const is100Percent = hasStats && percentage === 100;
        const needsReview = hasStats && percentage > 0 && percentage < 100;
        
        // Toggle state: Force OFF if 0% usage, otherwise use database value
        const toggleChecked = hasZeroRecords ? false : field[vertical.key];
        
        // Disable toggle if 0% usage (locked)
        const isToggleDisabled = isSaving || hasZeroRecords;
        
        let toggleColor: string;
        if (hasZeroRecords) {
          // RED: 0% usage - locked OFF
          toggleColor = "opacity-50 data-[state=unchecked]:bg-red-100 dark:data-[state=unchecked]:bg-red-950 data-[state=checked]:bg-red-500 dark:data-[state=checked]:bg-red-600";
        } else if (is100Percent) {
          // GREEN: 100% usage
          toggleColor = "opacity-90 data-[state=checked]:bg-green-500 dark:data-[state=checked]:bg-green-600 data-[state=unchecked]:bg-green-100 dark:data-[state=unchecked]:bg-green-950";
        } else if (needsReview) {
          // 1-99% usage: YELLOW when OFF, BLUE when ON
          toggleColor = "data-[state=checked]:bg-blue-500 dark:data-[state=checked]:bg-blue-600 data-[state=unchecked]:bg-yellow-100 dark:data-[state=unchecked]:bg-yellow-950";
        } else {
          // Stats loading or not available - show YELLOW as default/loading state
          toggleColor = "data-[state=checked]:bg-blue-500 dark:data-[state=checked]:bg-blue-600 data-[state=unchecked]:bg-yellow-100 dark:data-[state=unchecked]:bg-yellow-950";
        }
        
        return (
          <TableCell key={vertical.key} className="text-center">
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center justify-center gap-2">
                <Switch
                  checked={toggleChecked}
                  onCheckedChange={(checked) => handleToggle(field, vertical.key, checked)}
                  disabled={isToggleDisabled}
                  data-testid={`switch-${field.id}-${vertical.key}`}
                  className={toggleColor}
                />
                {isSaving && (
                  <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />
                )}
              </div>
              {fieldStat && (
                <div className={`text-[10px] ${hasZeroRecords ? 'text-red-500' : (is100Percent ? 'text-green-600 font-semibold' : 'text-muted-foreground')}`}>
                  {count.toLocaleString()} ({percentage}%)
                </div>
              )}
            </div>
          </TableCell>
        );
      })}
      {/* Filter toggle column */}
      <TableCell className="text-center">
        <div className="flex items-center justify-center">
          <Switch
            checked={field.isNormalizedFilter}
            onCheckedChange={(checked) => handleToggle(field, 'isNormalizedFilter', checked)}
            disabled={isSaving}
            data-testid={`switch-${field.id}-filter`}
            className="data-[state=checked]:bg-purple-500 dark:data-[state=checked]:bg-purple-600"
          />
        </div>
      </TableCell>
    </TableRow>
  );
}

export default function FieldVisibility() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [savingFields, setSavingFields] = useState<Set<string>>(new Set());
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [localFields, setLocalFields] = useState<FieldVisibility[]>([]);
  const [hideZeroUsageFields, setHideZeroUsageFields] = useState(() => {
    // Load from localStorage, default to false if not set
    const saved = localStorage.getItem('fieldVisibility_hideZeroUsage');
    return saved === 'true';
  });
  const [hideEmptyCategories, setHideEmptyCategories] = useState(() => {
    // Load from localStorage, default to false if not set
    const saved = localStorage.getItem('fieldVisibility_hideEmptyCategories');
    return saved === 'true';
  });
  const [showOnlyNormalizedFields, setShowOnlyNormalizedFields] = useState(() => {
    const saved = localStorage.getItem('fieldVisibility_showOnlyNormalized');
    return saved === 'true';
  });
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(() => {
    // Load from localStorage, default to empty set
    const saved = localStorage.getItem('fieldVisibility_collapsedCategories');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });
  const isSavingPositions = useRef(false);

  // Save hideZeroUsageFields preference to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('fieldVisibility_hideZeroUsage', String(hideZeroUsageFields));
  }, [hideZeroUsageFields]);

  // Save hideEmptyCategories preference to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('fieldVisibility_hideEmptyCategories', String(hideEmptyCategories));
  }, [hideEmptyCategories]);

  // Save showOnlyNormalizedFields preference to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('fieldVisibility_showOnlyNormalized', String(showOnlyNormalizedFields));
  }, [showOnlyNormalizedFields]);

  // Save collapsedCategories preference to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('fieldVisibility_collapsedCategories', JSON.stringify(Array.from(collapsedCategories)));
  }, [collapsedCategories]);

  // Toggle category collapse state
  const toggleCategoryCollapse = (category: string) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  // Collapse all categories
  const collapseAll = () => {
    const allCategories = [...UNIVERSAL_CATEGORIES, ...Object.values(VERTICAL_SPECIFIC_CATEGORIES).flat()];
    setCollapsedCategories(new Set(allCategories));
  };

  // Expand all categories
  const expandAll = () => {
    setCollapsedCategories(new Set());
  };

  // Drag sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Fetch all field visibility settings
  const { data, isLoading } = useQuery<{ fields: FieldVisibility[] }>({
    queryKey: ['/api/admin/field-visibility'],
    queryFn: async () => {
      const res = await fetch('/api/admin/field-visibility', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch field visibility');
      return res.json();
    },
  });

  // Fetch field visibility statistics (auto-loaded on page load)
  const { data: stats, isLoading: isStatsLoading, isError, error } = useQuery<FieldStats>({
    queryKey: ['/api/admin/field-visibility/stats'],
    queryFn: async () => {
      const res = await fetch('/api/admin/field-visibility/stats', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch field statistics');
      return res.json();
    },
    retry: 3,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    refetchOnMount: true,
  });

  // Fetch last sync timestamp
  const { data: lastSyncData } = useQuery<{ lastSyncedAt: string | null }>({
    queryKey: ['/api/admin/field-visibility/last-sync'],
    queryFn: async () => {
      const res = await fetch('/api/admin/field-visibility/last-sync', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch last sync');
      return res.json();
    },
    refetchOnMount: true,
  });

  // Sync fields mutation
  const syncFieldsMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', '/api/admin/field-visibility/sync', {});
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility/stats'] });
      toast({
        title: "Fields Synced",
        description: data.message || `Added ${data.addedCount} new fields. Total: ${data.totalFields} fields.`,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Sync Failed",
        description: error.message,
      });
    },
  });

  const handleSyncFields = async () => {
    setIsSyncing(true);
    toast({
      title: "Syncing Fields",
      description: "Synchronizing fields and calculating statistics...",
    });
    try {
      const result: any = await syncFieldsMutation.mutateAsync();
      // Invalidate queries to refresh UI with new data
      queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility/last-sync'] });
      
      toast({
        title: "Sync Complete",
        description: result.message || "Fields synchronized and statistics updated!",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Sync Failed",
        description: error.message,
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Update field visibility mutation - NO auto-invalidation for toggles
  const updateFieldMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<FieldVisibility> }) => {
      return await apiRequest('PUT', `/api/admin/field-visibility/${id}`, updates);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message,
      });
    },
  });

  // Rename category mutation
  const renameCategoryMutation = useMutation({
    mutationFn: async ({ oldName, newName }: { oldName: string; newName: string }) => {
      return await apiRequest('PATCH', '/api/admin/field-visibility/category/rename', { oldName, newName });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility'] });
      toast({
        title: "Category Renamed",
        description: data.message || `Updated ${data.updatedCount} fields`,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Rename Failed",
        description: error.message,
      });
    },
  });

  // Handle category rename
  const handleCategoryRename = async (oldName: string, newName: string) => {
    try {
      await renameCategoryMutation.mutateAsync({ oldName, newName });
    } catch (error) {
      console.error('Error renaming category:', error);
    }
  };

  const handleToggle = async (field: FieldVisibility, verticalKey: keyof FieldVisibility, newValue: boolean) => {
    setSavingFields(prev => new Set(prev).add(field.id));
    
    // Optimistically update local state immediately
    setLocalFields(prevFields => 
      prevFields.map(f => 
        f.id === field.id 
          ? { ...f, [verticalKey]: newValue }
          : f
      )
    );
    
    try {
      await updateFieldMutation.mutateAsync({
        id: field.id,
        updates: { [verticalKey]: newValue },
      });
      // Success - local state already updated, no need to refetch
    } catch (error) {
      // Revert on error
      setLocalFields(prevFields => 
        prevFields.map(f => 
          f.id === field.id 
            ? { ...f, [verticalKey]: !newValue }
            : f
        )
      );
    } finally {
      setSavingFields(prev => {
        const next = new Set(prev);
        next.delete(field.id);
        return next;
      });
    }
  };
  
  // Handle field updates (like displayLabel changes)
  const handleFieldUpdate = (id: string, updates: Partial<FieldVisibility>) => {
    setLocalFields(prevFields => 
      prevFields.map(f => 
        f.id === id 
          ? { ...f, ...updates }
          : f
      )
    );
  };

  // Update field position mutation - NO auto-invalidation to prevent race conditions
  const updatePositionMutation = useMutation({
    mutationFn: async ({ id, fieldCategory, fieldOrder }: { id: string; fieldCategory: string; fieldOrder: number }) => {
      return await apiRequest('PATCH', `/api/admin/field-visibility/${id}/position`, {
        fieldCategory,
        fieldOrder,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Reorder Failed",
        description: error.message,
      });
    },
  });

  // Sync local fields with server data, but NOT while we're actively saving positions
  useEffect(() => {
    if (data?.fields && !isSavingPositions.current) {
      setLocalFields(data.fields);
    }
  }, [data?.fields]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over || active.id === over.id) {
      return;
    }

    // Prevent multiple simultaneous drag operations
    if (isSavingPositions.current) {
      toast({
        title: "Please wait",
        description: "Previous operation still in progress...",
      });
      return;
    }

    const activeField = localFields.find(f => f.id === active.id);
    
    if (!activeField) {
      return;
    }

    const activeCategory = activeField.fieldCategory;
    
    // Check if dropped on a category header (category headers have id like "category-General Information")
    const isCategoryDrop = typeof over.id === 'string' && over.id.startsWith('category-');
    
    let overCategory: string;
    let overField: FieldVisibility | undefined;
    
    if (isCategoryDrop) {
      // Dropped on category header - extract category name
      overCategory = (over.id as string).replace('category-', '');
      
      // Don't do anything if dropping into same category
      if (activeCategory === overCategory) {
        return;
      }
    } else {
      // Dropped on a field
      overField = localFields.find(f => f.id === over.id);
      if (!overField) {
        return;
      }
      overCategory = overField.fieldCategory;
    }

    // Mark that we're saving positions - prevents useEffect from overwriting state
    isSavingPositions.current = true;

    try {
      // Same category - simple reorder (only if not dropped on category header)
      if (activeCategory === overCategory && !isCategoryDrop) {
        const categoryFields = localFields.filter(f => f.fieldCategory === activeCategory);
        const oldIndex = categoryFields.findIndex(f => f.id === active.id);
        const newIndex = categoryFields.findIndex(f => f.id === over.id);

        if (oldIndex === newIndex) {
          isSavingPositions.current = false;
          return;
        }

        const reorderedFields = arrayMove(categoryFields, oldIndex, newIndex);
        
        // Update local state immediately for smooth UI
        const updatedFields = localFields.map(field => {
          if (field.fieldCategory === activeCategory) {
            const newOrder = reorderedFields.findIndex(f => f.id === field.id);
            return { ...field, fieldOrder: newOrder };
          }
          return field;
        });

        setLocalFields(updatedFields);

        // Save all reordered fields to backend
        await Promise.all(reorderedFields.map((field, index) =>
          updatePositionMutation.mutateAsync({
            id: field.id,
            fieldCategory: activeCategory,
            fieldOrder: index,
          })
        ));

        // Force refetch from server (not cache) and wait for it
        await queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility'] });
        const freshData = await queryClient.fetchQuery<{ fields: FieldVisibility[] }>({ 
          queryKey: ['/api/admin/field-visibility'],
          staleTime: 0 // Force fresh fetch
        });
        
        // Update local state with fresh data
        if (freshData?.fields) {
          setLocalFields(freshData.fields);
        }
        
        // Re-enable sync after we have fresh data
        isSavingPositions.current = false;

        toast({
          title: "Field Reordered",
          description: `${activeField.displayLabel} moved within ${activeCategory}.`,
        });
      } else {
        // Different category - move to new category
        const sourceCategoryFields = localFields.filter(f => f.fieldCategory === activeCategory && f.id !== active.id);
        const destCategoryFields = localFields.filter(f => f.fieldCategory === overCategory);
        
        let insertIndex: number;
        if (isCategoryDrop) {
          // Dropped on category header - add to end of category
          insertIndex = destCategoryFields.length;
        } else {
          // Dropped on specific field - insert at that position
          insertIndex = destCategoryFields.findIndex(f => f.id === over.id);
        }

        // Insert active field at the calculated position
        destCategoryFields.splice(insertIndex, 0, { ...activeField, fieldCategory: overCategory });

        // Update local state immediately for smooth UI
        const updatedFields = localFields.map(field => {
          if (field.id === active.id) {
            return { ...field, fieldCategory: overCategory, fieldOrder: insertIndex };
          }
          if (field.fieldCategory === activeCategory && field.id !== active.id) {
            const newOrder = sourceCategoryFields.findIndex(f => f.id === field.id);
            return { ...field, fieldOrder: newOrder };
          }
          if (field.fieldCategory === overCategory) {
            const newOrder = destCategoryFields.findIndex(f => f.id === field.id);
            return { ...field, fieldOrder: newOrder };
          }
          return field;
        });

        setLocalFields(updatedFields);

        // Save moved field and reorder both categories
        await Promise.all([
          ...destCategoryFields.map((field, index) =>
            updatePositionMutation.mutateAsync({
              id: field.id,
              fieldCategory: overCategory,
              fieldOrder: index,
            })
          ),
          ...sourceCategoryFields.map((field, index) =>
            updatePositionMutation.mutateAsync({
              id: field.id,
              fieldCategory: activeCategory,
              fieldOrder: index,
            })
          ),
        ]);

        // Force refetch from server (not cache) and wait for it
        await queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility'] });
        const freshData = await queryClient.fetchQuery<{ fields: FieldVisibility[] }>({ 
          queryKey: ['/api/admin/field-visibility'],
          staleTime: 0 // Force fresh fetch
        });
        
        // Update local state with fresh data
        if (freshData?.fields) {
          setLocalFields(freshData.fields);
        }
        
        // Re-enable sync after we have fresh data
        isSavingPositions.current = false;

        toast({
          title: "Field Moved",
          description: `${activeField.displayLabel} moved from ${activeCategory} to ${overCategory}.`,
        });
      }
    } catch (error) {
      console.error("Drag-and-drop error:", error);
      toast({
        variant: "destructive",
        title: "Move Failed",
        description: "Failed to save field position. Reverting changes...",
      });
      // Refetch fresh data from server to ensure consistency
      await queryClient.invalidateQueries({ queryKey: ['/api/admin/field-visibility'] });
      const freshData = await queryClient.fetchQuery<{ fields: FieldVisibility[] }>({ 
        queryKey: ['/api/admin/field-visibility'],
        staleTime: 0
      });
      if (freshData?.fields) {
        setLocalFields(freshData.fields);
      }
    } finally {
      // Always reset the flag, even on error
      isSavingPositions.current = false;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const fields = localFields.length > 0 ? localFields : (data?.fields || []);
  
  // Apply all filters
  const filteredFields = fields.filter(field => {
    // Filter 1: Hide zero usage fields
    if (hideZeroUsageFields) {
      const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'] as const;
      
      // Check if at least one vertical has a toggle that's enabled AND has usage > 0%
      const hasVisibleEnabledToggle = verticals.some(vertical => {
        const enabledKey = `enabledFor${vertical.charAt(0).toUpperCase() + vertical.slice(1)}` as keyof FieldVisibility;
        const isEnabledInDb = field[enabledKey];
        
        // Check usage stats
        const fieldStat = stats?.fieldStats?.[field.id]?.[vertical];
        const hasUsage = fieldStat && fieldStat.count > 0;
        
        // Toggle is visible as ON if: enabled in DB AND has usage (not forced OFF)
        return isEnabledInDb && hasUsage;
      });
      
      // Hide field if no toggle is visibly enabled
      if (!hasVisibleEnabledToggle) return false;
    }
    
    // Filter 2: Show only normalized filter fields
    if (showOnlyNormalizedFields && !field.isNormalizedFilter) {
      return false;
    }
    
    return true;
  });
  
  // Group fields by category and sort by fieldOrder within each category
  const groupedFields = filteredFields.reduce((acc, field) => {
    if (!acc[field.fieldCategory]) {
      acc[field.fieldCategory] = [];
    }
    acc[field.fieldCategory].push(field);
    return acc;
  }, {} as Record<string, FieldVisibility[]>);

  // Sort fields within each category by fieldOrder
  Object.keys(groupedFields).forEach(category => {
    groupedFields[category].sort((a, b) => a.fieldOrder - b.fieldOrder);
  });

  // Get all vertical-specific category names (flatten the object and deduplicate)
  const allVerticalSpecificCategoryNames = Array.from(new Set(Object.values(VERTICAL_SPECIFIC_CATEGORIES).flat()));
  
  // Filter categories based on hideEmptyCategories toggle
  const universalCategories = hideEmptyCategories 
    ? UNIVERSAL_CATEGORIES.filter(cat => (groupedFields[cat]?.length || 0) > 0)
    : UNIVERSAL_CATEGORIES;
  
  const verticalSpecificCategories = hideEmptyCategories
    ? allVerticalSpecificCategoryNames.filter(cat => {
        const fieldCount = groupedFields[cat]?.length || 0;
        return fieldCount > 0;
      })
    : allVerticalSpecificCategoryNames;
  
  // Show "Other" category if it has fields
  const hasOtherFields = Object.keys(groupedFields).some(cat => 
    !UNIVERSAL_CATEGORIES.includes(cat) && !allVerticalSpecificCategoryNames.includes(cat)
  );

  // Calculate stats
  const totalFields = fields.length;
  const displayedFields = filteredFields.length;
  const coreFields = filteredFields.filter(f => f.isCoreField).length;
  const customFields = filteredFields.filter(f => f.isCustomField).length;
  
  // Calculate total and displayed categories
  const totalCategories = UNIVERSAL_CATEGORIES.length + allVerticalSpecificCategoryNames.length + (hasOtherFields ? 1 : 0);
  const displayedCategories = universalCategories.length + verticalSpecificCategories.length + (hasOtherFields && (!hideEmptyCategories || (groupedFields['Other']?.length || 0) > 0) ? 1 : 0);
  const hiddenCategoriesCount = totalCategories - displayedCategories;

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation('/admin')}
              data-testid="button-back-to-admin"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <h1 className="text-3xl font-bold">Field Visibility Management</h1>
          </div>
          <p className="text-muted-foreground ml-14">
            Control which inventory fields display on each vertical's vehicle detail pages
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSyncFields}
              disabled={isSyncing}
              data-testid="button-sync"
            >
              {isSyncing ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Sync Fields & Stats
            </Button>
            {lastSyncData?.lastSyncedAt && (
              <div className="text-xs text-muted-foreground">
                Last: {new Date(lastSyncData.lastSyncedAt).toLocaleDateString()} {new Date(lastSyncData.lastSyncedAt).toLocaleTimeString()}
              </div>
            )}
          </div>
          <Card className="px-4 py-2">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-primary" />
              <div className="text-sm">
                <div className="font-semibold">
                  {hideZeroUsageFields ? `${displayedFields} / ${totalFields}` : `${totalFields}`} Fields
                </div>
                <div className="text-xs text-muted-foreground">
                  {coreFields} Core • {customFields} Custom
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3">
                <Switch
                  checked={hideZeroUsageFields}
                  onCheckedChange={setHideZeroUsageFields}
                  data-testid="switch-hide-zero-usage"
                />
                <div>
                  <div className="font-medium">Hide Unused Fields</div>
                  <div className="text-sm text-muted-foreground">
                    Hide fields with 0% usage across all verticals or all toggles disabled
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={hideEmptyCategories}
                  onCheckedChange={setHideEmptyCategories}
                  data-testid="switch-hide-empty-categories"
                />
                <div>
                  <div className="font-medium">Hide Empty Categories</div>
                  <div className="text-sm text-muted-foreground">
                    Hide categories with zero fields
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={showOnlyNormalizedFields}
                  onCheckedChange={setShowOnlyNormalizedFields}
                  data-testid="switch-show-normalized"
                />
                <div>
                  <div className="font-medium flex items-center gap-2">
                    Normalized Only
                    <Badge variant="outline" className="text-[10px] bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700">
                      Normalized for Filter
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Show only normalized fields (auto-filters when toggle enabled)
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {hideZeroUsageFields && (
                <Badge variant="secondary">
                  Hiding {totalFields - displayedFields} field{totalFields - displayedFields !== 1 ? 's' : ''}
                </Badge>
              )}
              {hideEmptyCategories && hiddenCategoriesCount > 0 && (
                <Badge variant="secondary">
                  Hiding {hiddenCategoriesCount} categor{hiddenCategoriesCount !== 1 ? 'ies' : 'y'}
                </Badge>
              )}
              <div className="flex items-center gap-2 ml-4 border-l pl-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={collapseAll}
                  data-testid="button-collapse-all"
                >
                  <ChevronRight className="w-4 h-4 mr-1" />
                  Collapse All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={expandAll}
                  data-testid="button-expand-all"
                >
                  <ChevronDown className="w-4 h-4 mr-1" />
                  Expand All
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {isError && (
        <Card className="border-destructive">
          <CardContent className="py-4">
            <div className="text-destructive text-sm">
              Failed to load field statistics: {error?.message || 'Unknown error'}
            </div>
          </CardContent>
        </Card>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={filteredFields.map(f => f.id)}
          strategy={verticalListSortingStrategy}
        >
          {/* Universal Categories Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="h-px bg-border flex-1" />
              <h2 className="text-lg font-semibold text-primary px-3">
                🌐 Universal Categories (All Verticals) - {universalCategories.length}
              </h2>
              <div className="h-px bg-border flex-1" />
            </div>
            
            {universalCategories.map((category) => {
              const categoryFields = groupedFields[category] || [];
              const isCollapsed = collapsedCategories.has(category);
              
              return (
                <Card key={category}>
                  <DroppableCategoryHeader
                    category={category}
                    categoryFields={categoryFields}
                    isCollapsed={isCollapsed}
                    onToggle={() => toggleCategoryCollapse(category)}
                    onRename={handleCategoryRename}
                  />
                  {!isCollapsed && (
                    <CardContent>
                          {categoryFields.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground text-sm">
                              No fields in this category yet
                            </div>
                          ) : (
                          <div className="overflow-x-auto">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="w-8"></TableHead>
                                  <TableHead className="w-[250px]">Field</TableHead>
                                  <TableHead className="w-[100px]">Type</TableHead>
                                  {VERTICALS.map((vertical) => {
                                    const vehicleCount = stats?.verticalCounts?.[vertical.vertical] || 0;
                                    return (
                                      <TableHead key={vertical.key} className="text-center w-[120px]">
                                        <div className="flex flex-col items-center gap-1">
                                          <VerticalIcon vertical={vertical.vertical} size="lg" />
                                          <span className="text-xs font-medium">{vertical.label}</span>
                                          <span className="text-xs font-bold">
                                            ({vehicleCount.toLocaleString()})
                                          </span>
                                        </div>
                                      </TableHead>
                                    );
                                  })}
                                  <TableHead className="text-center w-[80px]">
                                    <div className="flex flex-col items-center gap-1">
                                      <ListFilter className="w-5 h-5 text-purple-600" />
                                      <span className="text-xs font-medium">Filter</span>
                                    </div>
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {categoryFields.map((field) => (
                                  <SortableFieldRow
                                    key={field.id}
                                    field={field}
                                    savingFields={savingFields}
                                    stats={stats}
                                    isStatsLoading={isStatsLoading}
                                    handleToggle={handleToggle}
                                    updateFieldMutation={updateFieldMutation}
                                    onUpdate={handleFieldUpdate}
                                  />
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Vertical-Specific Categories Section */}
          <div className="space-y-4 mt-8">
            <div className="flex items-center gap-2">
              <div className="h-px bg-border flex-1" />
              <h2 className="text-lg font-semibold text-blue-600 dark:text-blue-400 px-3">
                🎯 Vertical-Specific Categories - {verticalSpecificCategories.length}
              </h2>
              <div className="h-px bg-border flex-1" />
            </div>
            
            {verticalSpecificCategories.map((category) => {
              const categoryFields = groupedFields[category] || [];
              const isCollapsed = collapsedCategories.has(category);
              
              // Determine which vertical this category belongs to
              let intendedVertical: { vertical: VerticalSlug; label: string } | undefined;
              for (const [verticalKey, categories] of Object.entries(VERTICAL_SPECIFIC_CATEGORIES)) {
                if (categories.includes(category)) {
                  const verticalInfo = VERTICALS.find(v => v.vertical === verticalKey);
                  if (verticalInfo) {
                    intendedVertical = { vertical: verticalInfo.vertical, label: verticalInfo.label };
                  }
                  break;
                }
              }
              
              return (
                <Card key={category}>
                  <DroppableCategoryHeader
                    category={category}
                    categoryFields={categoryFields}
                    intendedVertical={intendedVertical}
                    isCollapsed={isCollapsed}
                    onToggle={() => toggleCategoryCollapse(category)}
                    onRename={handleCategoryRename}
                  />
                  {!isCollapsed && (
                    <CardContent>
                          {categoryFields.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground text-sm">
                              No fields in this category yet
                            </div>
                          ) : (
                          <div className="overflow-x-auto">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="w-8"></TableHead>
                                  <TableHead className="w-[250px]">Field</TableHead>
                                  <TableHead className="w-[100px]">Type</TableHead>
                                  {VERTICALS.map((vertical) => {
                                    const vehicleCount = stats?.verticalCounts?.[vertical.vertical] || 0;
                                    return (
                                      <TableHead key={vertical.key} className="text-center w-[120px]">
                                        <div className="flex flex-col items-center gap-1">
                                          <VerticalIcon vertical={vertical.vertical} size="lg" />
                                          <span className="text-xs font-medium">{vertical.label}</span>
                                          <span className="text-xs font-bold">
                                            ({vehicleCount.toLocaleString()})
                                          </span>
                                        </div>
                                      </TableHead>
                                    );
                                  })}
                                  <TableHead className="text-center w-[80px]">
                                    <div className="flex flex-col items-center gap-1">
                                      <ListFilter className="w-5 h-5 text-purple-600" />
                                      <span className="text-xs font-medium">Filter</span>
                                    </div>
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {categoryFields.map((field) => (
                                  <SortableFieldRow
                                    key={field.id}
                                    field={field}
                                    savingFields={savingFields}
                                    stats={stats}
                                    isStatsLoading={isStatsLoading}
                                    handleToggle={handleToggle}
                                    updateFieldMutation={updateFieldMutation}
                                    onUpdate={handleFieldUpdate}
                                  />
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Other/Uncategorized Fields Section */}
          {hasOtherFields && (
            <div className="space-y-4 mt-8">
              <div className="flex items-center gap-2">
                <div className="h-px bg-border flex-1" />
                <h2 className="text-lg font-semibold text-amber-600 dark:text-amber-400 px-3">
                  🔍 Other / Uncategorized
                </h2>
                <div className="h-px bg-border flex-1" />
              </div>
              
              {Object.keys(groupedFields)
                .filter(cat => !UNIVERSAL_CATEGORIES.includes(cat) && !allVerticalSpecificCategoryNames.includes(cat))
                .map((category) => {
                  const categoryFields = groupedFields[category];
                  
                  return (
                    <Card key={category}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div>
                              <CardTitle className="text-xl">{category}</CardTitle>
                              <CardDescription>
                                {categoryFields.length} field{categoryFields.length !== 1 ? 's' : ''} • Drag to reorder or move between categories
                              </CardDescription>
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                            <div className="overflow-x-auto">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead className="w-8"></TableHead>
                                    <TableHead className="w-[250px]">Field</TableHead>
                                    <TableHead className="w-[100px]">Type</TableHead>
                                    {VERTICALS.map((vertical) => {
                                      const vehicleCount = stats?.verticalCounts?.[vertical.vertical] || 0;
                                      return (
                                        <TableHead key={vertical.key} className="text-center w-[120px]">
                                          <div className="flex flex-col items-center gap-1">
                                            <VerticalIcon vertical={vertical.vertical} size="lg" />
                                            <span className="text-xs font-medium">{vertical.label}</span>
                                            <span className="text-xs font-bold">
                                              ({vehicleCount.toLocaleString()})
                                            </span>
                                          </div>
                                        </TableHead>
                                      );
                                    })}
                                    <TableHead className="text-center w-[80px]">
                                      <div className="flex flex-col items-center gap-1">
                                        <ListFilter className="w-5 h-5 text-purple-600" />
                                        <span className="text-xs font-medium">Filter</span>
                                      </div>
                                    </TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {categoryFields.map((field) => (
                                    <SortableFieldRow
                                      key={field.id}
                                      field={field}
                                      savingFields={savingFields}
                                      stats={stats}
                                      isStatsLoading={isStatsLoading}
                                      handleToggle={handleToggle}
                                      updateFieldMutation={updateFieldMutation}
                                      onUpdate={handleFieldUpdate}
                                    />
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          )}
        </SortableContext>
      </DndContext>

      {fields.length === 0 && (
        <Card>
          <CardContent className="py-12">
            <div className="text-center text-muted-foreground">
              <AlertCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium mb-2">No Fields Found</p>
              <p className="text-sm">Click "Sync" to import fields from the database schema.</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
