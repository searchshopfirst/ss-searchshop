import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Settings2 } from "lucide-react";

interface ColumnConfig {
  id: string;
  label: string;
  defaultVisible?: boolean;
  group?: "standard" | "extended";
}

interface ColumnVisibilityToggleProps {
  storageKey: string;
  columns: ColumnConfig[];
  onVisibilityChange: (visibleColumns: Set<string>) => void;
  enableGrouping?: boolean;
}

export function ColumnVisibilityToggle({
  storageKey,
  columns,
  onVisibilityChange,
  enableGrouping = false,
}: ColumnVisibilityToggleProps) {
  // Committed state - actually applied to the grid
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      try {
        return new Set(JSON.parse(stored));
      } catch {
        // If parsing fails, use defaults
      }
    }
    // Default to showing all columns marked as defaultVisible or all if none specified
    return new Set(
      columns
        .filter((col) => col.defaultVisible !== false)
        .map((col) => col.id)
    );
  });

  // Pending state - temporary changes while dropdown is open
  const [pendingColumns, setPendingColumns] = useState<Set<string>>(visibleColumns);
  const [isOpen, setIsOpen] = useState(false);
  
  // Use ref to avoid infinite loop with callback in dependency array
  const onVisibilityChangeRef = useRef(onVisibilityChange);
  onVisibilityChangeRef.current = onVisibilityChange;

  // Only notify parent when committed state changes
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(Array.from(visibleColumns)));
    onVisibilityChangeRef.current(visibleColumns);
  }, [visibleColumns, storageKey]);

  // When dropdown opens, sync pending with current
  const handleOpenChange = (open: boolean) => {
    if (open) {
      setPendingColumns(new Set(visibleColumns));
    } else {
      // When dropdown closes, commit pending changes
      setVisibleColumns(new Set(pendingColumns));
    }
    setIsOpen(open);
  };

  const toggleColumn = (columnId: string) => {
    setPendingColumns((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(columnId)) {
        newSet.delete(columnId);
      } else {
        newSet.add(columnId);
      }
      return newSet;
    });
  };

  const showAll = () => {
    setPendingColumns(new Set(columns.map((col) => col.id)));
  };

  const hideAll = () => {
    setPendingColumns(new Set());
  };

  // Group and sort columns
  const renderColumnsList = () => {
    if (enableGrouping) {
      // Separate into standard and extended groups
      const standardColumns = columns
        .filter(col => col.group === "standard")
        .sort((a, b) => a.label.localeCompare(b.label));
      
      const extendedColumns = columns
        .filter(col => col.group === "extended")
        .sort((a, b) => a.label.localeCompare(b.label));

      return (
        <>
          {standardColumns.length > 0 && (
            <>
              <DropdownMenuLabel className="text-xs text-muted-foreground px-2 py-1.5">
                Standard Fields
              </DropdownMenuLabel>
              {standardColumns.map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={pendingColumns.has(column.id)}
                  onCheckedChange={() => toggleColumn(column.id)}
                  onSelect={(e) => e.preventDefault()}
                  data-testid={`toggle-column-${column.id}`}
                >
                  {column.label}
                </DropdownMenuCheckboxItem>
              ))}
            </>
          )}
          
          {extendedColumns.length > 0 && (
            <>
              {standardColumns.length > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className="text-xs text-muted-foreground px-2 py-1.5">
                Extended Fields
              </DropdownMenuLabel>
              {extendedColumns.map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={pendingColumns.has(column.id)}
                  onCheckedChange={() => toggleColumn(column.id)}
                  onSelect={(e) => e.preventDefault()}
                  data-testid={`toggle-column-${column.id}`}
                >
                  {column.label}
                </DropdownMenuCheckboxItem>
              ))}
            </>
          )}
        </>
      );
    } else {
      // Sort all columns alphabetically by label (original behavior)
      const sortedColumns = [...columns].sort((a, b) => 
        a.label.localeCompare(b.label)
      );
      
      return sortedColumns.map((column) => (
        <DropdownMenuCheckboxItem
          key={column.id}
          checked={pendingColumns.has(column.id)}
          onCheckedChange={() => toggleColumn(column.id)}
          onSelect={(e) => e.preventDefault()}
          data-testid={`toggle-column-${column.id}`}
        >
          {column.label}
        </DropdownMenuCheckboxItem>
      ));
    }
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" data-testid="button-column-visibility">
          <Settings2 className="h-4 w-4 mr-2" />
          Columns ({visibleColumns.size})
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="max-h-[300px] overflow-y-auto">
          {renderColumnsList()}
        </div>
        <DropdownMenuSeparator />
        <div className="flex gap-2 p-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={showAll}
            className="flex-1 h-8"
            data-testid="button-show-all-columns"
          >
            Show All
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={hideAll}
            className="flex-1 h-8"
            data-testid="button-hide-all-columns"
          >
            Hide All
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
