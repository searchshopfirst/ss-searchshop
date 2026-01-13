"use client";

import { useState, useEffect } from "react";
import { useLocation } from "@/lib/router-adapter";
import { useQuery } from "@tanstack/react-query";
import { useVertical } from "@/hooks/useVertical";
import { ChevronLeft, X, GitCompare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import classAImage from '@assets/generated_images/Class_A_RV_listing_5dce9415.png';
import trailerImage from '@assets/generated_images/Travel_trailer_RV_listing_133b0a1f.png';
import { formatCurrency } from "@/lib/utils";

// Type definition for vehicles
type Vehicle = {
  id: string;
  title: string;
  year: number;
  make: string;
  model: string;
  price: number;
  mileage?: number;
  length?: number;
  sleeps?: number;
  location?: string;
  dealer?: any;
  imageUrls?: string[];
  imageUrl?: string;
  condition: string;
  type?: string;
  fuelType?: string;
  engine?: string;
  tankSize?: number;
  slideOuts?: number;
  awnings?: number;
  features?: string[];
  [key: string]: any;
};

// Mock vehicle data (in a real app, this would be fetched based on IDs)
const mockVehicles: Record<string, any> = {
  "1": {
    id: "1",
    title: "2023 Winnebago Vista LX",
    year: 2023,
    make: "Winnebago",
    model: "Vista LX",
    price: 189900,
    mileage: 8500,
    length: 35,
    sleeps: 8,
    location: "Jacksonville, FL",
    dealer: "Premier RV Sales",
    imageUrl: classAImage,
    condition: "used",
    type: "Class A",
    fuelType: "Gas",
    engineSize: "6.8L V10",
    tankSize: 100,
    slideOuts: 2,
    awnings: 1,
    features: ["Full Kitchen", "Queen Bed", "LED TV", "Solar Panels"],
  },
  "2": {
    id: "2",
    title: "2022 Forest River Cherokee",
    year: 2022,
    make: "Forest River",
    model: "Cherokee",
    price: 54900,
    mileage: 12300,
    length: 28,
    sleeps: 6,
    location: "Orlando, FL",
    dealer: "Sunshine RV Center",
    imageUrl: trailerImage,
    condition: "used",
    type: "Travel Trailer",
    fuelType: "N/A",
    engineSize: "N/A",
    tankSize: 40,
    slideOuts: 1,
    awnings: 1,
    features: ["Kitchen", "Bathroom", "Outdoor Kitchen"],
  },
  "3": {
    id: "3",
    title: "2024 Mercedes Sprinter Camper",
    year: 2024,
    make: "Mercedes",
    model: "Sprinter",
    price: 149900,
    mileage: 2100,
    length: 22,
    sleeps: 4,
    location: "Miami, FL",
    dealer: "Luxury Vans Direct",
    imageUrl: classAImage,
    condition: "new",
    type: "Class B",
    fuelType: "Diesel",
    engineSize: "3.0L V6",
    tankSize: 24,
    slideOuts: 0,
    awnings: 1,
    features: ["Solar Panels", "Lithium Batteries", "Composting Toilet", "Wet Bath"],
  },
  "4": {
    id: "4",
    title: "2021 Keystone Montana",
    year: 2021,
    make: "Keystone",
    model: "Montana",
    price: 79900,
    mileage: 18600,
    length: 38,
    sleeps: 8,
    location: "Tampa, FL",
    dealer: "Gulf Coast RV",
    imageUrl: trailerImage,
    condition: "used",
    type: "Fifth Wheel",
    fuelType: "N/A",
    engineSize: "N/A",
    tankSize: 80,
    slideOuts: 4,
    awnings: 2,
    features: ["Fireplace", "King Bed", "Washer/Dryer Prep", "Outdoor Entertainment"],
  },
  "5": {
    id: "5",
    title: "2023 Thor Motor Coach Challenger",
    year: 2023,
    make: "Thor",
    model: "Challenger",
    price: 134900,
    mileage: 6800,
    length: 32,
    sleeps: 6,
    location: "Fort Lauderdale, FL",
    dealer: "Coastal RV World",
    imageUrl: classAImage,
    condition: "used",
    type: "Class A",
    fuelType: "Gas",
    engineSize: "6.8L V10",
    tankSize: 75,
    slideOuts: 2,
    awnings: 1,
    features: ["Theater Seating", "Residential Fridge", "LED TV", "Backup Camera"],
  },
  "sim-1": {
    id: "sim-1",
    title: "2023 Winnebago Vista",
    year: 2023,
    make: "Winnebago",
    model: "Vista",
    price: 179900,
    mileage: 9200,
    length: 35,
    sleeps: 8,
    location: "Tampa, FL",
    dealer: "Gulf Coast RV",
    imageUrl: classAImage,
    condition: "used",
    type: "Class A",
    fuelType: "Gas",
    engineSize: "6.8L V10",
    tankSize: 80,
    slideOuts: 3,
    awnings: 2,
    features: ["Full Kitchen", "King Bed", "LED TV", "Generator"],
  },
  "sim-2": {
    id: "sim-2",
    title: "2024 Tiffin Allegro Breeze",
    year: 2024,
    make: "Tiffin",
    model: "Allegro Breeze",
    price: 234900,
    mileage: 2100,
    length: 38,
    sleeps: 6,
    location: "Miami, FL",
    dealer: "Coastal RV World",
    imageUrl: trailerImage,
    condition: "new",
    type: "Class A",
    fuelType: "Diesel",
    engineSize: "6.7L V8",
    tankSize: 100,
    slideOuts: 2,
    awnings: 2,
    features: ["Full Kitchen", "Queen Bed", "Smart TV", "Residential Fridge"],
  },
  "sim-3": {
    id: "sim-3",
    title: "2023 Thor Challenger",
    year: 2023,
    make: "Thor",
    model: "Challenger",
    price: 154900,
    mileage: 12500,
    length: 30,
    sleeps: 5,
    location: "Jacksonville, FL",
    dealer: "Atlantic RV Sales",
    imageUrl: classAImage,
    condition: "used",
    type: "Class A",
    fuelType: "Gas",
    engineSize: "6.8L V10",
    tankSize: 75,
    slideOuts: 1,
    awnings: 1,
    features: ["Kitchen", "Queen Bed", "Entertainment System"],
  },
};

// Helper functions for compare list
const getCompareList = (): string[] => {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem('compareVehicles');
  return stored ? JSON.parse(stored) : [];
};

const saveCompareList = (list: string[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('compareVehicles', JSON.stringify(list));
};

// Helper function to check if all values are empty/null/N/A for a field
const isEmptyValue = (value: any): boolean => {
  if (value === null || value === undefined || value === '') return true;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    return trimmed === '' || trimmed === 'n/a' || trimmed === 'na';
  }
  return false;
};

// Check if all vehicles have empty values for a field
const allValuesEmpty = (vehicles: Vehicle[], getValue: (vehicle: Vehicle) => any): boolean => {
  if (vehicles.length === 0) return true;
  return vehicles.every(vehicle => isEmptyValue(getValue(vehicle)));
};

export default function VehicleComparison() {
  const [, setLocation] = useLocation();
  const { vertical } = useVertical();
  const [compareList, setCompareList] = useState<string[]>([]);

  // Load compare list on mount
  useEffect(() => {
    setCompareList(getCompareList());
  }, []);

  // Set body background for framed effect
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  useEffect(() => {
    const handleStorageChange = () => {
      const list = getCompareList();
      setCompareList(list);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Fetch vehicles from API by IDs
  const { data: vehiclesData, isLoading } = useQuery<Vehicle[]>({
    queryKey: ['/api/vehicles/by-ids', compareList],
    queryFn: async () => {
      if (compareList.length === 0) return [];
      const idsParam = compareList.join(',');
      const res = await fetch(`/api/vehicles/by-ids?ids=${idsParam}`);
      if (!res.ok) throw new Error('Failed to fetch vehicles');
      const data = await res.json();
      return data.vehicles || [];
    },
    enabled: compareList.length > 0,
  });

  const vehicles: Vehicle[] = vehiclesData || [];

  const removeFromCompare = (id: string) => {
    const newList = compareList.filter(vehicleId => vehicleId !== id);
    setCompareList(newList);
    saveCompareList(newList);
    window.dispatchEvent(new Event('storage'));
  };

  const clearAll = () => {
    setCompareList([]);
    saveCompareList([]);
    window.dispatchEvent(new Event('storage'));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 bg-background">
        <div className="mx-auto px-4 md:px-8 pt-6" style={{ maxWidth: '1800px' }}>
          <BreadcrumbNav 
            items={[
              { label: "Home", href: "/" },
              { label: "Search", href: "/search" },
              { label: "Compare Vehicles" }
            ]}
            className="mb-6"
          />
        </div>
        <div className="mx-auto px-4 py-6" style={{ maxWidth: '1800px' }}>
          {/* Header */}
          <div className="mb-8">
            <Button
              variant="ghost"
              onClick={() => setLocation('/')}
              className="mb-6 -ml-2"
              data-testid="button-back"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Back to Search
            </Button>
            
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <GitCompare className="w-7 h-7 text-primary flex-shrink-0" />
                <h1 className="text-2xl sm:text-3xl font-bold">Compare Vehicles</h1>
                <span className="text-sm text-muted-foreground whitespace-nowrap">
                  ({vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'})
                </span>
              </div>
              <Button
                variant="outline"
                onClick={clearAll}
                size="sm"
                disabled={vehicles.length === 0}
                className="self-start sm:self-auto"
                data-testid="button-clear-all"
              >
                Clear All
              </Button>
            </div>
          </div>

          {/* Empty State */}
          {vehicles.length === 0 && (
            <Card className="mt-8">
              <CardContent className="py-6 text-center">
                <GitCompare className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                <h2 className="text-2xl font-bold mb-2">No vehicles selected for comparison</h2>
                <p className="text-muted-foreground mb-6">
                  Browse our inventory and add vehicles to compare their features side-by-side.
                </p>
                <Button
                  onClick={() => setLocation('/explore')}
                  data-testid="button-start-comparing"
                >
                  Start Comparing
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Comparison Table */}
          {vehicles.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <Card>
                  <CardContent className="p-0">
                    <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-48 sticky left-0 bg-card z-10">Feature</TableHead>
                      {vehicles.map((vehicle) => (
                        <TableHead key={vehicle.id} className="min-w-[250px]">
                          <div className="relative pb-2">
                            <div className="flex justify-center mb-2">
                              <button
                                onClick={() => removeFromCompare(vehicle.id)}
                                className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 hover:underline"
                                data-testid={`button-remove-${vehicle.id}`}
                              >
                                <X className="w-3 h-3" />
                                Remove
                              </button>
                            </div>
                            <img
                              src={vehicle.imageUrls?.[0] || vehicle.imageUrl || (typeof classAImage === 'string' ? classAImage : classAImage.src)}
                              alt={vehicle.title}
                              className="w-full h-32 object-cover rounded-md mb-2"
                            />
                            <div className="font-semibold text-sm text-center">{vehicle.title}</div>
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {/* Price */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Price</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id} className="text-lg font-bold text-primary">
                          {formatCurrency(vehicle.price)}
                        </TableCell>
                      ))}
                    </TableRow>

                    {/* Year */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Year</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>{vehicle.year}</TableCell>
                      ))}
                    </TableRow>

                    {/* Make & Model */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Make & Model</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>
                          {vehicle.make} {vehicle.model}
                        </TableCell>
                      ))}
                    </TableRow>

                    {/* Condition */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Condition</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id} className="capitalize">{vehicle.condition}</TableCell>
                      ))}
                    </TableRow>

                    {/* Type */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Type</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>{vehicle.type}</TableCell>
                      ))}
                    </TableRow>

                    {/* Stock Number */}
                    {!allValuesEmpty(vehicles, v => v.stockNumber) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Stock #</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.stockNumber || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* VIN */}
                    {!allValuesEmpty(vehicles, v => v.vin) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">VIN</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id} className="font-mono text-xs">{vehicle.vin || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Trim */}
                    {!allValuesEmpty(vehicles, v => v.trim) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Trim</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.trim || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Floorplan */}
                    {!allValuesEmpty(vehicles, v => v.floorplan) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Floorplan</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id} className="uppercase">{vehicle.floorplan || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Mileage */}
                    {!allValuesEmpty(vehicles, v => v.mileage) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Mileage</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.mileage ? `${vehicle.mileage.toLocaleString()} mi` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Length */}
                    {!allValuesEmpty(vehicles, v => v.length) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Length</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.length ? `${vehicle.length} ft` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Width */}
                    {!allValuesEmpty(vehicles, v => v.width) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Width</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.width ? `${vehicle.width} in` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Interior Height */}
                    {!allValuesEmpty(vehicles, v => v.interiorHeight) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Interior Height</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.interiorHeight ? `${vehicle.interiorHeight} in` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Exterior Height */}
                    {!allValuesEmpty(vehicles, v => v.exteriorHeight) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Exterior Height</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.exteriorHeight ? `${vehicle.exteriorHeight} in` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Weight */}
                    {!allValuesEmpty(vehicles, v => v.weight) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Weight</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.weight ? `${vehicle.weight.toLocaleString()} lbs` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Sleeps */}
                    {!allValuesEmpty(vehicles, v => v.sleeps) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Sleeps</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.sleeps ? `${vehicle.sleeps} people` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Doors */}
                    {!allValuesEmpty(vehicles, v => v.doors) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Doors</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.doors || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Fuel Type */}
                    {!allValuesEmpty(vehicles, v => v.fuelType) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Fuel Type</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.fuelType || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* MPG */}
                    {!allValuesEmpty(vehicles, v => v.mpgCity || v.mpgHighway) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">MPG (City / Hwy)</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>
                            {vehicle.mpgCity && vehicle.mpgHighway 
                              ? `${vehicle.mpgCity} / ${vehicle.mpgHighway}` 
                              : vehicle.mpgCity 
                              ? `${vehicle.mpgCity} city` 
                              : vehicle.mpgHighway 
                              ? `${vehicle.mpgHighway} hwy` 
                              : 'N/A'}
                          </TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Engine */}
                    {!allValuesEmpty(vehicles, v => v.engine) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Engine</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.engine || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Horsepower */}
                    {!allValuesEmpty(vehicles, v => v.horsepower) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Horsepower</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.horsepower ? `${vehicle.horsepower} HP` : 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Transmission */}
                    {!allValuesEmpty(vehicles, v => v.transmission) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Transmission</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.transmission || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Drive Train */}
                    {!allValuesEmpty(vehicles, v => v.driveTrain || v.drive) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Drive Train</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.driveTrain || vehicle.drive || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Exterior Color */}
                    {!allValuesEmpty(vehicles, v => v.exteriorColor) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Exterior Color</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.exteriorColor || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* Interior Color */}
                    {!allValuesEmpty(vehicles, v => v.interiorColor) && (
                      <TableRow>
                        <TableCell className="font-semibold sticky left-0 bg-card z-10">Interior Color</TableCell>
                        {vehicles.map((vehicle) => (
                          <TableCell key={vehicle.id}>{vehicle.interiorColor || 'N/A'}</TableCell>
                        ))}
                      </TableRow>
                    )}

                    {/* OEM Certified */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">OEM Certified</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>{vehicle.oemCertified ? 'Yes' : 'No'}</TableCell>
                      ))}
                    </TableRow>

                    {/* Home Delivery */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Home Delivery</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>{vehicle.homeDelivery ? 'Available' : 'Not Available'}</TableCell>
                      ))}
                    </TableRow>

                    {/* Location */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Location</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>{vehicle.location}</TableCell>
                      ))}
                    </TableRow>

                    {/* Dealer */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Dealer</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>{vehicle.dealer?.name || vehicle.dealer || 'N/A'}</TableCell>
                      ))}
                    </TableRow>

                    {/* Description */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Description</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>
                          <div className="text-sm max-w-xs line-clamp-4">
                            {vehicle.description || 'No description available'}
                          </div>
                        </TableCell>
                      ))}
                    </TableRow>

                    {/* Features */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Key Features</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>
                          {vehicle.features && vehicle.features.length > 0 ? (
                            <ul className="list-disc list-inside text-sm space-y-1 max-h-40 overflow-y-auto">
                              {vehicle.features.map((feature: string, idx: number) => (
                                <li key={idx}>{feature}</li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-muted-foreground text-sm">No features listed</span>
                          )}
                        </TableCell>
                      ))}
                    </TableRow>

                    {/* Actions */}
                    <TableRow>
                      <TableCell className="font-semibold sticky left-0 bg-card z-10">Actions</TableCell>
                      {vehicles.map((vehicle) => (
                        <TableCell key={vehicle.id}>
                          <div className="flex flex-col gap-2">
                            <Button
                              size="sm"
                              onClick={() => setLocation(`/${vertical}/vehicle/${vehicle.id}`)}
                              data-testid={`button-view-${vehicle.id}`}
                            >
                              View Details
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              data-testid={`button-request-info-${vehicle.id}`}
                            >
                              Request Info
                            </Button>
                          </div>
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          {/* Additional Info */}
          <div className="mt-6 p-4 bg-muted/20 rounded-md">
            <p className="text-sm text-muted-foreground">
              Compare up to 4 vehicles side-by-side. Use the search page to find and add more vehicles to your comparison.
            </p>
          </div>
        </>
      )}
        </div>
      </main>

      <Footer />
      <BackToTop />
    </div>
  );
}
