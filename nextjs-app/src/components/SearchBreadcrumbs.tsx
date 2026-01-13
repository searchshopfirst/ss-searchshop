"use client";

import { useVertical } from "@/hooks/useVertical";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Home } from "lucide-react";

interface SearchBreadcrumbsProps {
  filters?: {
    vehicleTypes?: string[];
    makes?: string[];
    q?: string;
  };
  vehicleTypesData?: Array<{ id: string; displayName: string }>;
  makesData?: Array<{ id: string; displayName: string }>;
  currentPage?: string;
}

export function SearchBreadcrumbs({ 
  filters, 
  vehicleTypesData = [], 
  makesData = [],
  currentPage 
}: SearchBreadcrumbsProps) {
  const { vertical, verticalConfig } = useVertical();

  const getTypeLabel = () => {
    if (filters?.vehicleTypes?.length === 1) {
      const type = vehicleTypesData.find(t => t.id === filters.vehicleTypes![0]);
      return type?.displayName || filters.vehicleTypes[0];
    }
    return null;
  };

  const getMakeLabel = () => {
    if (filters?.makes?.length === 1) {
      const make = makesData.find(m => m.id === filters.makes![0]);
      return make?.displayName || filters.makes[0];
    }
    return null;
  };

  const typeLabel = getTypeLabel();
  const makeLabel = getMakeLabel();
  const searchQuery = filters?.q;

  return (
    <Breadcrumb className="hidden sm:block mt-4 mb-4">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/" className="flex items-center gap-1">
            <Home className="w-3.5 h-3.5" />
            <span className="sr-only sm:not-sr-only">Home</span>
          </BreadcrumbLink>
        </BreadcrumbItem>
        
        <BreadcrumbSeparator />
        
        <BreadcrumbItem>
          <BreadcrumbLink href={`/${vertical}/`}>
            {verticalConfig?.plural || 'Vehicles'}
          </BreadcrumbLink>
        </BreadcrumbItem>

        {typeLabel && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {makeLabel || searchQuery || currentPage === 'search' ? (
                <BreadcrumbLink href={`/${vertical}/search?${vertical}Type=${filters?.vehicleTypes?.[0]}`}>
                  {typeLabel}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{typeLabel}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </>
        )}

        {makeLabel && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {searchQuery ? (
                <BreadcrumbLink href={`/${vertical}/search?make=${filters?.makes?.[0]}`}>
                  {makeLabel}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{makeLabel}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </>
        )}

        {searchQuery && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>"{searchQuery}"</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}

        {!typeLabel && !makeLabel && !searchQuery && currentPage === 'search' && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{verticalConfig?.plural || 'Vehicles'} for Sale</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
