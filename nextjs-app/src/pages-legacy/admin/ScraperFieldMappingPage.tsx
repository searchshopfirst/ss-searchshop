"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, RefreshCw, Check, X, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Target inventory fields
const INVENTORY_FIELDS = [
  { value: "__UNMAPPED__", label: "-- Not Mapped --" },
  { value: "vin", label: "VIN" },
  { value: "make", label: "Make" },
  { value: "model", label: "Model" },
  { value: "year", label: "Year" },
  { value: "type", label: "Type" },
  { value: "condition", label: "Condition" },
  { value: "trim", label: "Trim" },
  { value: "title", label: "Title" },
  { value: "stockNumber", label: "Stock Number" },
  { value: "advertisedPrice", label: "Advertised Price" },
  { value: "retailPrice", label: "Retail Price (MSRP)" },
  { value: "mileage", label: "Mileage" },
  { value: "floorplan", label: "Floorplan" },
  { value: "length", label: "Length" },
  { value: "sleeps", label: "Sleeps" },
  { value: "weight", label: "Weight" },
  { value: "exteriorColor", label: "Exterior Color" },
  { value: "interiorColor", label: "Interior Color" },
  { value: "fuelType", label: "Fuel Type" },
  { value: "engine", label: "Engine" },
  { value: "transmission", label: "Transmission" },
  { value: "driveTrain", label: "Drive Train" },
  { value: "horsepower", label: "Horsepower" },
  { value: "description", label: "Description" },
  { value: "features", label: "Features" },
  { value: "imageUrls", label: "Image URLs" },
  { value: "location", label: "Location" },
  { value: "sourceUrl", label: "Source URL" },
];

// Transformation options
const TRANSFORMATIONS = [
  { value: "none", label: "None" },
  { value: "parseInt", label: "Parse Integer" },
  { value: "parsePrice", label: "Parse Price" },
  { value: "parseImages", label: "Parse Images" },
  { value: "parseArray", label: "Parse Array" },
  { value: "normalizeCondition", label: "Normalize Condition" },
  { value: "parseMileage", label: "Parse Mileage" },
];

interface FieldMapping {
  id: string;
  scraperFieldName: string;
  targetFieldName: string;
  transformationRule: string | null;
  isActive: boolean;
}

export default function ScraperFieldMappingPage() {
  const { toast } = useToast();
  const [mappings, setMappings] = useState<FieldMapping[]>([]);
  const [localMappings, setLocalMappings] = useState<Record<string, { target: string; transform: string }>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch mappings on mount
  const fetchMappings = async () => {
    console.log('[FieldMapping] Fetching mappings...');
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/admin/scraper/field-mappings');
      console.log('[FieldMapping] Response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('[FieldMapping] Received data:', data);
      
      if (data.mappings && Array.isArray(data.mappings)) {
        setMappings(data.mappings);
        
        // Build local state - treat empty/null target as unmapped
        const localState: Record<string, { target: string; transform: string }> = {};
        data.mappings.forEach((m: FieldMapping) => {
          const hasValidTarget = m.targetFieldName && m.targetFieldName.trim() !== "" && m.targetFieldName !== "__UNMAPPED__";
          localState[m.scraperFieldName] = {
            target: hasValidTarget ? m.targetFieldName : "__UNMAPPED__",
            transform: m.transformationRule || "none",
          };
        });
        setLocalMappings(localState);
        console.log('[FieldMapping] Loaded', data.mappings.length, 'mappings');
      } else {
        console.log('[FieldMapping] No mappings in response');
        setMappings([]);
        setLocalMappings({});
      }
    } catch (err) {
      console.error('[FieldMapping] Fetch error:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch mappings');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMappings();
  }, []);

  const handleTargetChange = (scraperField: string, newTarget: string) => {
    setLocalMappings(prev => ({
      ...prev,
      [scraperField]: { ...prev[scraperField], target: newTarget, transform: prev[scraperField]?.transform || "none" },
    }));
    setHasChanges(true);
  };

  const handleTransformChange = (scraperField: string, newTransform: string) => {
    setLocalMappings(prev => ({
      ...prev,
      [scraperField]: { ...prev[scraperField], transform: newTransform },
    }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    
    try {
      const mappingsArray = Object.entries(localMappings)
        .filter(([_, value]) => value.target && value.target !== "__UNMAPPED__")
        .map(([scraperField, value]) => ({
          scraperFieldName: scraperField,
          targetFieldName: value.target,
          transformationRule: value.transform === "none" ? null : value.transform,
        }));

      const response = await fetch('/api/admin/scraper/field-mappings/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mappings: mappingsArray }),
      });

      if (!response.ok) {
        throw new Error(`Save failed: ${response.status}`);
      }

      toast({
        title: "Success",
        description: "Field mappings saved successfully",
      });
      setHasChanges(false);
      fetchMappings(); // Refresh
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to save mappings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRefresh = () => {
    fetchMappings();
    toast({
      title: "Refreshed",
      description: "Field mappings reloaded from database",
    });
  };

  // Get sorted list of all scraper fields
  const scraperFields = Object.keys(localMappings).sort();
  const mappedCount = scraperFields.filter(f => {
    const target = localMappings[f]?.target;
    return target && target !== "__UNMAPPED__" && target !== "";
  }).length;
  const totalCount = scraperFields.length;

  // Get set of already-mapped target fields (excluding current field being edited)
  const getAvailableTargets = (currentScraperField: string) => {
    const usedTargets = new Set<string>();
    Object.entries(localMappings).forEach(([field, value]) => {
      if (field !== currentScraperField && value.target && value.target !== "__UNMAPPED__" && value.target !== "") {
        usedTargets.add(value.target);
      }
    });
    return INVENTORY_FIELDS.filter(opt => opt.value === "__UNMAPPED__" || !usedTargets.has(opt.value));
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl" data-testid="scraper-field-mapping-page">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <CardTitle>Global Field Mapping</CardTitle>
              <CardDescription>
                Map fields from the scraper API to your vehicle database fields. Changes apply to all future imports.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isLoading}
                data-testid="button-refresh-fields"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button
                onClick={handleSave}
                disabled={!hasChanges || isSaving}
                data-testid="button-save-mappings"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Mappings
              </Button>
            </div>
          </div>
          
          {/* Stats badges */}
          <div className="flex items-center gap-3 mt-4">
            <Badge variant="outline" data-testid="badge-total-fields">
              {totalCount} Total Fields
            </Badge>
            <Badge variant="default" data-testid="badge-mapped-fields">
              {mappedCount} Mapped
            </Badge>
            <Badge variant="secondary" data-testid="badge-unmapped-fields">
              {totalCount - mappedCount} Unmapped
            </Badge>
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <div className="bg-destructive/10 text-destructive p-4 rounded-lg mb-4">
              Error: {error}
            </div>
          )}
          
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin" />
              <span className="ml-2 text-muted-foreground">Loading field mappings...</span>
            </div>
          ) : scraperFields.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground mb-4">No field mappings found in database.</p>
              <p className="text-sm text-muted-foreground">
                Field mappings are created during vehicle imports. Run an import to populate this list.
              </p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[250px]">Scraper Field</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                    <TableHead className="w-[250px]">Target Field</TableHead>
                    <TableHead className="w-[200px]">Transformation</TableHead>
                    <TableHead className="w-[100px]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scraperFields.map((field) => {
                    const mapping = localMappings[field] || { target: "__UNMAPPED__", transform: "none" };
                    const isMapped = mapping.target && mapping.target !== "__UNMAPPED__" && mapping.target !== "";
                    
                    return (
                      <TableRow key={field} data-testid={`row-field-${field}`}>
                        <TableCell className="font-mono text-sm">
                          {field}
                        </TableCell>
                        <TableCell>
                          <ArrowRight className="h-4 w-4 text-muted-foreground" />
                        </TableCell>
                        <TableCell>
                          <Select
                            value={mapping.target}
                            onValueChange={(value) => handleTargetChange(field, value)}
                          >
                            <SelectTrigger className="w-full" data-testid={`select-target-${field}`}>
                              <SelectValue placeholder="Select target field" />
                            </SelectTrigger>
                            <SelectContent>
                              {getAvailableTargets(field).map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={mapping.transform || "none"}
                            onValueChange={(value) => handleTransformChange(field, value)}
                          >
                            <SelectTrigger className="w-full" data-testid={`select-transform-${field}`}>
                              <SelectValue placeholder="None" />
                            </SelectTrigger>
                            <SelectContent>
                              {TRANSFORMATIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {isMapped ? (
                            <Badge variant="default" className="gap-1">
                              <Check className="h-3 w-3" />
                              Mapped
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="gap-1">
                              <X className="h-3 w-3" />
                              Unmapped
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
