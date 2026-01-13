"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calculator,
  DollarSign,
  TrendingDown,
  PiggyBank,
  ArrowRight,
  CheckCircle,
  Truck,
  Ship,
  Car,
  Bike,
  Mountain,
  Snowflake,
  Info,
  Sparkles,
} from "lucide-react";
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

type VerticalType = "rv" | "boat" | "auto" | "cycle" | "atv" | "snowmobile";

interface VerticalConfig {
  id: VerticalType;
  name: string;
  plural: string;
  icon: typeof Truck;
  defaultPrice: number;
  priceRange: { min: number; max: number; step: number };
  defaultDownPayment: number;
  defaultLoanTerm: number;
  loanTermOptions: number[];
  vehicleTypes: { value: string; label: string }[];
  usageTypes: { value: string; label: string; description: string }[];
  usageMetric: string;
  usageUnit: "miles" | "hours";
  defaultUsagePerYear: number;
  usageRange: { min: number; max: number; step: number };
  depreciationRates: Record<string, number[]>;
  costFactors: {
    fuelCostPerUnit: number;
    getEfficiency: (type: string) => number;
    getInsurance: (usage: string, type: string, price: number) => number;
    getStorage: (usage: string) => number;
    getMaintenanceRate: () => number;
    getUsageCost: (usage: string) => number;
    getRegistration: () => number;
  };
}

const verticalConfigs: Record<VerticalType, VerticalConfig> = {
  rv: {
    id: "rv",
    name: "RV",
    plural: "RVs",
    icon: Truck,
    defaultPrice: 75000,
    priceRange: { min: 10000, max: 500000, step: 5000 },
    defaultDownPayment: 15000,
    defaultLoanTerm: 15,
    loanTermOptions: [10, 12, 15, 20],
    vehicleTypes: [
      { value: "class-a", label: "Class A Motorhome" },
      { value: "class-b", label: "Class B Camper Van" },
      { value: "class-c", label: "Class C Motorhome" },
      { value: "travel-trailer", label: "Travel Trailer" },
      { value: "fifth-wheel", label: "Fifth Wheel" },
    ],
    usageTypes: [
      { value: "weekend", label: "Weekend Warrior", description: "40 nights/year" },
      { value: "seasonal", label: "Seasonal Traveler", description: "120 nights/year" },
      { value: "fulltime", label: "Full-Timer", description: "300+ nights/year" },
    ],
    usageMetric: "Miles per Year",
    usageUnit: "miles",
    defaultUsagePerYear: 5000,
    usageRange: { min: 1000, max: 30000, step: 1000 },
    depreciationRates: {
      "class-a": [0.85, 0.75, 0.68, 0.62, 0.57, 0.53, 0.49, 0.46, 0.43, 0.40],
      "class-b": [0.88, 0.80, 0.73, 0.68, 0.64, 0.60, 0.57, 0.54, 0.51, 0.49],
      "class-c": [0.86, 0.77, 0.70, 0.65, 0.60, 0.56, 0.53, 0.50, 0.47, 0.45],
      "travel-trailer": [0.90, 0.82, 0.76, 0.71, 0.67, 0.64, 0.61, 0.58, 0.56, 0.54],
      "fifth-wheel": [0.88, 0.79, 0.73, 0.68, 0.64, 0.60, 0.57, 0.54, 0.52, 0.50],
    },
    costFactors: {
      fuelCostPerUnit: 4.0,
      getEfficiency: (type) => type === "class-a" ? 8 : type === "class-b" ? 16 : type === "class-c" ? 12 : 15,
      getInsurance: (usage) => usage === "fulltime" ? 3500 : usage === "seasonal" ? 2000 : 1200,
      getStorage: (usage) => usage === "fulltime" ? 0 : usage === "seasonal" ? 2400 : 3600,
      getMaintenanceRate: () => 0.015,
      getUsageCost: (usage) => (usage === "fulltime" ? 300 : usage === "seasonal" ? 120 : 40) * 50,
      getRegistration: () => 500,
    },
  },
  boat: {
    id: "boat",
    name: "Boat",
    plural: "Boats",
    icon: Ship,
    defaultPrice: 65000,
    priceRange: { min: 5000, max: 500000, step: 5000 },
    defaultDownPayment: 13000,
    defaultLoanTerm: 10,
    loanTermOptions: [5, 7, 10, 12, 15, 20],
    vehicleTypes: [
      { value: "pontoon", label: "Pontoon" },
      { value: "bowrider", label: "Bowrider" },
      { value: "center-console", label: "Center Console" },
      { value: "fishing-boat", label: "Fishing Boat" },
      { value: "cruiser", label: "Cruiser" },
      { value: "sailboat", label: "Sailboat" },
    ],
    usageTypes: [
      { value: "weekend", label: "Weekend Boater", description: "50-100 hours/year" },
      { value: "seasonal", label: "Seasonal Boater", description: "100-200 hours/year" },
      { value: "liveaboard", label: "Liveaboard", description: "300+ hours/year" },
    ],
    usageMetric: "Engine Hours per Year",
    usageUnit: "hours",
    defaultUsagePerYear: 100,
    usageRange: { min: 25, max: 500, step: 25 },
    depreciationRates: {
      "pontoon": [0.88, 0.78, 0.70, 0.64, 0.59, 0.55, 0.52, 0.49, 0.47, 0.45],
      "bowrider": [0.85, 0.74, 0.66, 0.60, 0.55, 0.51, 0.48, 0.45, 0.43, 0.41],
      "center-console": [0.87, 0.77, 0.69, 0.63, 0.58, 0.54, 0.51, 0.48, 0.46, 0.44],
      "fishing-boat": [0.90, 0.82, 0.75, 0.69, 0.64, 0.60, 0.57, 0.54, 0.52, 0.50],
      "cruiser": [0.82, 0.70, 0.62, 0.56, 0.51, 0.47, 0.44, 0.41, 0.39, 0.37],
      "sailboat": [0.88, 0.79, 0.72, 0.66, 0.61, 0.57, 0.54, 0.51, 0.49, 0.47],
    },
    costFactors: {
      fuelCostPerUnit: 4.50,
      getEfficiency: (type) => type === "cruiser" ? 25 : type === "center-console" ? 18 : type === "bowrider" ? 12 : type === "fishing-boat" ? 8 : type === "pontoon" ? 6 : 3,
      getInsurance: (usage, type) => {
        const base = usage === "liveaboard" ? 3000 : usage === "seasonal" ? 1800 : 1200;
        const mult = type === "cruiser" ? 1.5 : type === "sailboat" ? 1.3 : 1.0;
        return base * mult;
      },
      getStorage: (usage) => usage === "liveaboard" ? 8400 : usage === "seasonal" ? 4800 : 3600,
      getMaintenanceRate: () => 0.02,
      getUsageCost: (usage) => usage === "liveaboard" ? 0 : usage === "seasonal" ? 600 : 400,
      getRegistration: () => 350,
    },
  },
  auto: {
    id: "auto",
    name: "Auto",
    plural: "Autos",
    icon: Car,
    defaultPrice: 35000,
    priceRange: { min: 5000, max: 150000, step: 1000 },
    defaultDownPayment: 5000,
    defaultLoanTerm: 5,
    loanTermOptions: [3, 4, 5, 6, 7],
    vehicleTypes: [
      { value: "sedan", label: "Sedan" },
      { value: "suv", label: "SUV" },
      { value: "truck", label: "Truck" },
      { value: "coupe", label: "Coupe" },
      { value: "minivan", label: "Minivan" },
      { value: "sports", label: "Sports Car" },
    ],
    usageTypes: [
      { value: "commuter", label: "Daily Commuter", description: "15,000+ miles/year" },
      { value: "moderate", label: "Moderate Driver", description: "10,000-15,000 miles/year" },
      { value: "weekend", label: "Weekend Driver", description: "5,000-10,000 miles/year" },
    ],
    usageMetric: "Miles per Year",
    usageUnit: "miles",
    defaultUsagePerYear: 12000,
    usageRange: { min: 3000, max: 30000, step: 1000 },
    depreciationRates: {
      "sedan": [0.80, 0.70, 0.62, 0.55, 0.50, 0.46, 0.42, 0.39, 0.36, 0.34],
      "suv": [0.82, 0.72, 0.64, 0.58, 0.53, 0.49, 0.45, 0.42, 0.39, 0.37],
      "truck": [0.85, 0.76, 0.69, 0.63, 0.58, 0.54, 0.50, 0.47, 0.44, 0.42],
      "coupe": [0.78, 0.68, 0.60, 0.53, 0.48, 0.44, 0.40, 0.37, 0.34, 0.32],
      "minivan": [0.75, 0.65, 0.57, 0.50, 0.45, 0.41, 0.37, 0.34, 0.31, 0.29],
      "sports": [0.76, 0.66, 0.58, 0.51, 0.46, 0.42, 0.38, 0.35, 0.32, 0.30],
    },
    costFactors: {
      fuelCostPerUnit: 3.50,
      getEfficiency: (type) => type === "truck" ? 18 : type === "suv" ? 22 : type === "sports" ? 20 : type === "minivan" ? 24 : 28,
      getInsurance: (usage, type, price) => {
        const base = usage === "commuter" ? 1800 : usage === "moderate" ? 1400 : 1000;
        const mult = type === "sports" ? 1.5 : type === "truck" ? 1.2 : 1.0;
        return base * mult;
      },
      getStorage: () => 0,
      getMaintenanceRate: () => 0.01,
      getUsageCost: () => 0,
      getRegistration: () => 200,
    },
  },
  cycle: {
    id: "cycle",
    name: "Motorcycle",
    plural: "Motorcycles",
    icon: Bike,
    defaultPrice: 15000,
    priceRange: { min: 3000, max: 50000, step: 500 },
    defaultDownPayment: 2000,
    defaultLoanTerm: 5,
    loanTermOptions: [3, 4, 5, 6, 7],
    vehicleTypes: [
      { value: "cruiser", label: "Cruiser" },
      { value: "sport", label: "Sport Bike" },
      { value: "touring", label: "Touring" },
      { value: "adventure", label: "Adventure" },
      { value: "standard", label: "Standard" },
      { value: "dual-sport", label: "Dual Sport" },
    ],
    usageTypes: [
      { value: "daily", label: "Daily Rider", description: "8,000+ miles/year" },
      { value: "weekend", label: "Weekend Rider", description: "3,000-8,000 miles/year" },
      { value: "occasional", label: "Occasional Rider", description: "Under 3,000 miles/year" },
    ],
    usageMetric: "Miles per Year",
    usageUnit: "miles",
    defaultUsagePerYear: 5000,
    usageRange: { min: 500, max: 15000, step: 500 },
    depreciationRates: {
      "cruiser": [0.85, 0.75, 0.68, 0.62, 0.57, 0.53, 0.50, 0.47, 0.45, 0.43],
      "sport": [0.80, 0.68, 0.60, 0.54, 0.49, 0.45, 0.42, 0.39, 0.37, 0.35],
      "touring": [0.87, 0.78, 0.71, 0.65, 0.60, 0.56, 0.53, 0.50, 0.48, 0.46],
      "adventure": [0.86, 0.76, 0.69, 0.63, 0.58, 0.54, 0.51, 0.48, 0.46, 0.44],
      "standard": [0.83, 0.73, 0.65, 0.59, 0.54, 0.50, 0.47, 0.44, 0.42, 0.40],
      "dual-sport": [0.84, 0.74, 0.67, 0.61, 0.56, 0.52, 0.49, 0.46, 0.44, 0.42],
    },
    costFactors: {
      fuelCostPerUnit: 3.50,
      getEfficiency: () => 45,
      getInsurance: (usage, type) => {
        const base = usage === "daily" ? 800 : usage === "weekend" ? 500 : 300;
        const mult = type === "sport" ? 2.0 : type === "touring" ? 1.3 : 1.0;
        return base * mult;
      },
      getStorage: (usage) => usage === "occasional" ? 600 : 0,
      getMaintenanceRate: () => 0.02,
      getUsageCost: () => 200,
      getRegistration: () => 150,
    },
  },
  atv: {
    id: "atv",
    name: "ATV",
    plural: "ATVs & UTVs",
    icon: Mountain,
    defaultPrice: 12000,
    priceRange: { min: 3000, max: 40000, step: 500 },
    defaultDownPayment: 2000,
    defaultLoanTerm: 5,
    loanTermOptions: [3, 4, 5, 6],
    vehicleTypes: [
      { value: "sport-atv", label: "Sport ATV" },
      { value: "utility-atv", label: "Utility ATV" },
      { value: "youth-atv", label: "Youth ATV" },
      { value: "sport-utv", label: "Sport UTV" },
      { value: "utility-utv", label: "Utility UTV" },
      { value: "recreation-utv", label: "Recreation UTV" },
    ],
    usageTypes: [
      { value: "frequent", label: "Frequent Rider", description: "100+ hours/year" },
      { value: "seasonal", label: "Seasonal Rider", description: "50-100 hours/year" },
      { value: "occasional", label: "Occasional Rider", description: "Under 50 hours/year" },
    ],
    usageMetric: "Hours per Year",
    usageUnit: "hours",
    defaultUsagePerYear: 75,
    usageRange: { min: 10, max: 300, step: 10 },
    depreciationRates: {
      "sport-atv": [0.82, 0.70, 0.62, 0.55, 0.50, 0.46, 0.42, 0.39, 0.37, 0.35],
      "utility-atv": [0.85, 0.75, 0.67, 0.61, 0.56, 0.52, 0.48, 0.45, 0.43, 0.41],
      "youth-atv": [0.80, 0.68, 0.58, 0.51, 0.45, 0.40, 0.36, 0.33, 0.30, 0.28],
      "sport-utv": [0.83, 0.72, 0.64, 0.58, 0.53, 0.49, 0.45, 0.42, 0.40, 0.38],
      "utility-utv": [0.86, 0.77, 0.70, 0.64, 0.59, 0.55, 0.51, 0.48, 0.46, 0.44],
      "recreation-utv": [0.84, 0.74, 0.66, 0.60, 0.55, 0.51, 0.47, 0.44, 0.42, 0.40],
    },
    costFactors: {
      fuelCostPerUnit: 4.0,
      getEfficiency: (type) => type.includes("utv") ? 3 : 2,
      getInsurance: (usage, type) => {
        const base = usage === "frequent" ? 400 : usage === "seasonal" ? 250 : 150;
        const mult = type.includes("utv") ? 1.3 : 1.0;
        return base * mult;
      },
      getStorage: () => 300,
      getMaintenanceRate: () => 0.025,
      getUsageCost: () => 100,
      getRegistration: () => 100,
    },
  },
  snowmobile: {
    id: "snowmobile",
    name: "Snowmobile",
    plural: "Snowmobiles",
    icon: Snowflake,
    defaultPrice: 14000,
    priceRange: { min: 3000, max: 25000, step: 500 },
    defaultDownPayment: 2000,
    defaultLoanTerm: 5,
    loanTermOptions: [3, 4, 5, 6],
    vehicleTypes: [
      { value: "trail", label: "Trail Sled" },
      { value: "mountain", label: "Mountain Sled" },
      { value: "touring", label: "Touring Sled" },
      { value: "crossover", label: "Crossover" },
      { value: "performance", label: "Performance" },
      { value: "utility", label: "Utility Sled" },
    ],
    usageTypes: [
      { value: "avid", label: "Avid Rider", description: "1,500+ miles/season" },
      { value: "regular", label: "Regular Rider", description: "500-1,500 miles/season" },
      { value: "occasional", label: "Occasional Rider", description: "Under 500 miles/season" },
    ],
    usageMetric: "Miles per Season",
    usageUnit: "miles",
    defaultUsagePerYear: 1000,
    usageRange: { min: 100, max: 5000, step: 100 },
    depreciationRates: {
      "trail": [0.85, 0.74, 0.66, 0.60, 0.55, 0.51, 0.47, 0.44, 0.42, 0.40],
      "mountain": [0.83, 0.72, 0.64, 0.58, 0.53, 0.49, 0.45, 0.42, 0.40, 0.38],
      "touring": [0.86, 0.76, 0.68, 0.62, 0.57, 0.53, 0.49, 0.46, 0.44, 0.42],
      "crossover": [0.84, 0.73, 0.65, 0.59, 0.54, 0.50, 0.46, 0.43, 0.41, 0.39],
      "performance": [0.80, 0.68, 0.60, 0.54, 0.49, 0.45, 0.41, 0.38, 0.36, 0.34],
      "utility": [0.87, 0.78, 0.71, 0.65, 0.60, 0.56, 0.52, 0.49, 0.47, 0.45],
    },
    costFactors: {
      fuelCostPerUnit: 4.0,
      getEfficiency: (type) => type === "performance" ? 8 : type === "mountain" ? 10 : 12,
      getInsurance: (usage, type) => {
        const base = usage === "avid" ? 500 : usage === "regular" ? 350 : 200;
        const mult = type === "performance" ? 1.5 : type === "mountain" ? 1.2 : 1.0;
        return base * mult;
      },
      getStorage: () => 600,
      getMaintenanceRate: () => 0.03,
      getUsageCost: () => 300,
      getRegistration: () => 75,
    },
  },
};

export default function UnifiedPricingToolsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const verticalParam = searchParams.get("vertical") as VerticalType | null;
  
  const [selectedVertical, setSelectedVertical] = useState<VerticalType>(verticalParam || "rv");
  const config = verticalConfigs[selectedVertical];

  const [vehiclePrice, setVehiclePrice] = useState(config.defaultPrice);
  const [downPayment, setDownPayment] = useState(config.defaultDownPayment);
  const [loanTerm, setLoanTerm] = useState(config.defaultLoanTerm);
  const [tradeInValue, setTradeInValue] = useState(0);

  const [ownershipYears, setOwnershipYears] = useState(5);
  const [usagePerYear, setUsagePerYear] = useState(config.defaultUsagePerYear);
  const [usageType, setUsageType] = useState(config.usageTypes[0].value);
  const [vehicleType, setVehicleType] = useState(config.vehicleTypes[0].value);

  const [annualIncome, setAnnualIncome] = useState(80000);
  const [monthlyDebts, setMonthlyDebts] = useState(1500);
  const [affordDownPayment, setAffordDownPayment] = useState(config.defaultDownPayment);
  const [affordLoanTerm, setAffordLoanTerm] = useState(config.defaultLoanTerm);

  const [depreciationPrice, setDepreciationPrice] = useState(config.defaultPrice);
  const [depreciationYears, setDepreciationYears] = useState(10);

  useEffect(() => {
    const newConfig = verticalConfigs[selectedVertical];
    setVehiclePrice(newConfig.defaultPrice);
    setDownPayment(newConfig.defaultDownPayment);
    setLoanTerm(newConfig.defaultLoanTerm);
    setUsagePerYear(newConfig.defaultUsagePerYear);
    setUsageType(newConfig.usageTypes[0].value);
    setVehicleType(newConfig.vehicleTypes[0].value);
    setAffordDownPayment(newConfig.defaultDownPayment);
    setAffordLoanTerm(newConfig.defaultLoanTerm);
    setDepreciationPrice(newConfig.defaultPrice);
    setTradeInValue(0);
  }, [selectedVertical]);

  const handleVerticalChange = (value: VerticalType) => {
    setSelectedVertical(value);
    router.replace(`/pricing-tools?vertical=${value}`, { scroll: false });
  };

  const financingResults = useMemo(() => {
    const loanAmount = Math.max(0, vehiclePrice - downPayment - tradeInValue);
    const totalDown = downPayment + tradeInValue;
    const downPaymentPercent = vehiclePrice > 0 ? Math.round((totalDown / vehiclePrice) * 100) : 0;

    return {
      loanAmount: Math.round(loanAmount),
      totalDown: Math.round(totalDown),
      downPaymentPercent,
      loanTermYears: loanTerm
    };
  }, [vehiclePrice, downPayment, loanTerm, tradeInValue]);

  const totalCostResults = useMemo(() => {
    const cf = config.costFactors;
    const efficiency = cf.getEfficiency(vehicleType);
    
    let annualFuel: number;
    if (config.usageUnit === "hours") {
      annualFuel = usagePerYear * efficiency * cf.fuelCostPerUnit;
    } else {
      annualFuel = (usagePerYear / efficiency) * cf.fuelCostPerUnit;
    }
    
    const insurance = cf.getInsurance(usageType, vehicleType, vehiclePrice);
    const storage = cf.getStorage(usageType);
    const maintenance = vehiclePrice * cf.getMaintenanceRate();
    const usageCost = cf.getUsageCost(usageType);
    const registration = cf.getRegistration();

    const annualTotal = annualFuel + insurance + storage + maintenance + usageCost + registration;
    const monthlyAvg = annualTotal / 12;
    const totalOverYears = annualTotal * ownershipYears;

    return {
      annualFuel: Math.round(annualFuel),
      insurance: Math.round(insurance),
      storage: Math.round(storage),
      maintenance: Math.round(maintenance),
      usageCost: Math.round(usageCost),
      registration: Math.round(registration),
      annualTotal: Math.round(annualTotal),
      monthlyAvg: Math.round(monthlyAvg),
      totalOverYears: Math.round(totalOverYears)
    };
  }, [vehiclePrice, ownershipYears, usagePerYear, usageType, vehicleType, config]);

  const costBreakdown = [
    { name: "Fuel", value: totalCostResults.annualFuel },
    { name: "Insurance", value: totalCostResults.insurance },
    { name: "Storage", value: totalCostResults.storage },
    { name: "Maintenance", value: totalCostResults.maintenance },
    { name: "Usage Fees", value: totalCostResults.usageCost },
    { name: "Registration", value: totalCostResults.registration }
  ].filter(item => item.value > 0);

  const affordabilityResults = useMemo(() => {
    const maxMonthlyBudget = (annualIncome / 12) * 0.15 - monthlyDebts * 0.3;
    const budgetMultiplier = affordLoanTerm * 10;
    
    if (maxMonthlyBudget <= 0) {
      return { maxMonthlyBudget: 0, estimatedBudget: 0, recommendedBudget: 0 };
    }

    const estimatedBudget = maxMonthlyBudget * budgetMultiplier + affordDownPayment;
    const recommendedBudget = estimatedBudget * 0.8;

    return {
      maxMonthlyBudget: Math.round(maxMonthlyBudget),
      estimatedBudget: Math.round(estimatedBudget),
      recommendedBudget: Math.round(recommendedBudget)
    };
  }, [annualIncome, monthlyDebts, affordDownPayment, affordLoanTerm]);

  const depreciationData = useMemo(() => {
    const rates = config.depreciationRates[vehicleType] || config.depreciationRates[config.vehicleTypes[0].value];
    const data = [];
    
    for (let year = 0; year <= Math.min(depreciationYears, 10); year++) {
      const value = year === 0 ? depreciationPrice : depreciationPrice * (rates[year - 1] || rates[rates.length - 1]);
      data.push({
        year,
        value: Math.round(value),
        depreciation: year === 0 ? 0 : Math.round(depreciationPrice - value)
      });
    }

    return data;
  }, [depreciationPrice, depreciationYears, vehicleType, config]);

  const features = [
    "Real-time market data from thousands of listings",
    "Historical pricing trends and depreciation analysis",
    "Great Deal indicators showing below-market prices",
    "Local market comparisons by region",
    "Trade-in value estimates",
    "Monthly payment calculator",
  ];

  const VerticalIcon = config.icon;

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <section className="relative w-full h-[320px] md:h-[420px] overflow-hidden bg-[hsl(206,80%,39%)]">
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-black/60"></div>
        <div className="relative z-10 h-full flex flex-col items-center justify-center mx-auto px-4 md:px-[10%] text-center text-white" style={{ maxWidth: '1800px' }}>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 shadow-sm mt-10 mb-4" data-testid="badge-pricing-tools">
            <span className="text-xs font-medium text-white uppercase tracking-wide">Financing</span>
          </div>
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="page-title">
            Vehicle Pricing Tools & Calculators
          </h1>
          <p className="text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-8">
            Make informed decisions with our free interactive calculators.
          </p>

          <div className="flex flex-wrap justify-center gap-2">
            {Object.values(verticalConfigs).map((v) => (
              <Button
                key={v.id}
                variant={selectedVertical === v.id ? "default" : "outline"}
                size="sm"
                onClick={() => handleVerticalChange(v.id as VerticalType)}
                className={selectedVertical === v.id 
                  ? "bg-white text-primary hover:bg-white/90" 
                  : "bg-white/10 border-white/30 text-white hover:bg-white hover:text-primary"
                }
                data-testid={`button-vertical-${v.id}`}
              >
                <v.icon className="w-4 h-4 mr-1.5" />
                {v.plural}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto px-4 md:px-[10%] py-8 md:py-12" style={{ maxWidth: '1800px' }}>
        <Tabs defaultValue="payment" className="space-y-8">
          <TabsList className="grid w-full grid-cols-2 lg:grid-cols-4 gap-2 h-auto p-1">
            <TabsTrigger value="payment" className="flex items-center gap-2 py-3" data-testid="tab-payment">
              <DollarSign className="w-4 h-4" />
              <span className="hidden sm:inline">Payment Calculator</span>
              <span className="sm:hidden">Payment</span>
            </TabsTrigger>
            <TabsTrigger value="total-cost" className="flex items-center gap-2 py-3" data-testid="tab-total-cost">
              <Calculator className="w-4 h-4" />
              <span className="hidden sm:inline">Total Cost</span>
              <span className="sm:hidden">Cost</span>
            </TabsTrigger>
            <TabsTrigger value="affordability" className="flex items-center gap-2 py-3" data-testid="tab-affordability">
              <PiggyBank className="w-4 h-4" />
              <span className="hidden sm:inline">Affordability</span>
              <span className="sm:hidden">Afford</span>
            </TabsTrigger>
            <TabsTrigger value="depreciation" className="flex items-center gap-2 py-3" data-testid="tab-depreciation">
              <TrendingDown className="w-4 h-4" />
              <span className="hidden sm:inline">Depreciation</span>
              <span className="sm:hidden">Value</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="payment" className="space-y-6">
            <Card className="max-w-5xl mx-auto">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5" />
                  Monthly Payment Calculator
                </CardTitle>
                <CardDescription>
                  Calculate your estimated monthly {config.name.toLowerCase()} loan payment based on price, down payment, and loan terms.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="vehicle-price">{config.name} Price</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="vehicle-price"
                          type="number"
                          value={vehiclePrice}
                          onChange={(e) => setVehiclePrice(Number(e.target.value))}
                          className="text-xl font-semibold"
                          data-testid="input-vehicle-price"
                        />
                      </div>
                      <Slider
                        value={[vehiclePrice]}
                        onValueChange={([value]) => setVehiclePrice(value)}
                        min={config.priceRange.min}
                        max={config.priceRange.max}
                        step={config.priceRange.step}
                        className="mt-2"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="down-payment">Down Payment</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="down-payment"
                          type="number"
                          value={downPayment}
                          onChange={(e) => setDownPayment(Number(e.target.value))}
                          className="text-xl font-semibold"
                          data-testid="input-down-payment"
                        />
                      </div>
                      <Slider
                        value={[downPayment]}
                        onValueChange={([value]) => setDownPayment(value)}
                        min={0}
                        max={vehiclePrice * 0.5}
                        step={1000}
                        className="mt-2"
                      />
                      <p className="text-sm text-muted-foreground">
                        {((downPayment / vehiclePrice) * 100).toFixed(0)}% of purchase price
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="loan-term">Preferred Loan Term (Years)</Label>
                      <Select value={loanTerm.toString()} onValueChange={(v) => setLoanTerm(Number(v))}>
                        <SelectTrigger data-testid="select-loan-term">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {config.loanTermOptions.map((term) => (
                            <SelectItem key={term} value={term.toString()}>{term} years</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="trade-in">Trade-In Value (Optional)</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="trade-in"
                          type="number"
                          value={tradeInValue}
                          onChange={(e) => setTradeInValue(Number(e.target.value))}
                          data-testid="input-trade-in"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="bg-primary/5 border-2 border-primary rounded-xl p-6 text-center">
                      <p className="text-sm text-muted-foreground mb-2">Amount to Finance</p>
                      <p className="text-5xl font-bold text-primary" data-testid="result-loan-amount">
                        ${financingResults.loanAmount.toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground mt-2">
                        over {financingResults.loanTermYears} years
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="border rounded-lg p-4">
                        <p className="text-sm text-muted-foreground mb-1">Vehicle Price</p>
                        <p className="text-2xl font-bold" data-testid="result-vehicle-price">
                          ${vehiclePrice.toLocaleString()}
                        </p>
                      </div>
                      <div className="border rounded-lg p-4">
                        <p className="text-sm text-muted-foreground mb-1">Total Down Payment</p>
                        <p className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="result-total-down">
                          ${financingResults.totalDown.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {financingResults.downPaymentPercent}% of price
                        </p>
                      </div>
                    </div>

                    <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                      <div className="flex items-start gap-3">
                        <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-blue-800 dark:text-blue-200">
                          <p className="font-medium mb-1">Get personalized financing</p>
                          <p>Connect with our lending partners to receive specific terms and payment options based on your credit profile.</p>
                        </div>
                      </div>
                    </div>

                    <Button 
                      className="w-full" 
                      size="lg"
                      onClick={() => router.push(`/${selectedVertical}/search?maxPrice=${vehiclePrice}`)}
                      data-testid="button-search-in-budget"
                    >
                      Search {config.plural} in Your Budget
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="total-cost" className="space-y-6">
            <Card className="max-w-5xl mx-auto">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="w-5 h-5" />
                  Total Cost of Ownership Calculator
                </CardTitle>
                <CardDescription>
                  Estimate all the costs associated with {config.name.toLowerCase()} ownership including fuel, insurance, maintenance, and more.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="ownership-price">{config.name} Purchase Price</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="ownership-price"
                          type="number"
                          value={vehiclePrice}
                          onChange={(e) => setVehiclePrice(Number(e.target.value))}
                          className="text-xl font-semibold"
                          data-testid="input-ownership-price"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ownership-years">Years of Ownership</Label>
                      <Select value={ownershipYears.toString()} onValueChange={(v) => setOwnershipYears(Number(v))}>
                        <SelectTrigger data-testid="select-ownership-years">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 year</SelectItem>
                          <SelectItem value="3">3 years</SelectItem>
                          <SelectItem value="5">5 years</SelectItem>
                          <SelectItem value="10">10 years</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="usage-year">{config.usageMetric}</Label>
                      <Input
                        id="usage-year"
                        type="number"
                        value={usagePerYear}
                        onChange={(e) => setUsagePerYear(Number(e.target.value))}
                        data-testid="input-usage-year"
                      />
                      <Slider
                        value={[usagePerYear]}
                        onValueChange={([value]) => setUsagePerYear(value)}
                        min={config.usageRange.min}
                        max={config.usageRange.max}
                        step={config.usageRange.step}
                        className="mt-2"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="usage-type">Usage Type</Label>
                      <Select value={usageType} onValueChange={setUsageType}>
                        <SelectTrigger data-testid="select-usage-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {config.usageTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label} ({type.description})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="vehicle-type-cost">{config.name} Type</Label>
                      <Select value={vehicleType} onValueChange={setVehicleType}>
                        <SelectTrigger data-testid="select-vehicle-type-cost">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {config.vehicleTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-primary/5 border-2 border-primary rounded-xl p-4 col-span-2 text-center">
                        <p className="text-sm text-muted-foreground mb-2">Annual Operating Cost</p>
                        <p className="text-4xl font-bold text-primary" data-testid="result-annual-cost">
                          ${totalCostResults.annualTotal.toLocaleString()}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          ${totalCostResults.monthlyAvg.toLocaleString()}/month average
                        </p>
                      </div>
                      <div className="border rounded-lg p-4 col-span-2">
                        <p className="text-sm text-muted-foreground mb-1">Total Over {ownershipYears} Years</p>
                        <p className="text-2xl font-bold" data-testid="result-total-ownership-cost">
                          ${totalCostResults.totalOverYears.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="border rounded-lg p-4">
                      <p className="text-sm font-semibold mb-4">Annual Cost Breakdown</p>
                      <div className="space-y-3">
                        {costBreakdown.map((item) => (
                          <div key={item.name} className="flex justify-between items-center">
                            <span className="text-sm text-muted-foreground">{item.name}</span>
                            <span className="font-medium">${item.value.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Button 
                      className="w-full" 
                      size="lg"
                      onClick={() => router.push(`/${selectedVertical}/search`)}
                      data-testid="button-browse-vehicles"
                    >
                      Browse {config.plural}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="affordability" className="space-y-6">
            <Card className="max-w-5xl mx-auto">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PiggyBank className="w-5 h-5" />
                  Affordability Calculator
                </CardTitle>
                <CardDescription>
                  Find out how much {config.name.toLowerCase()} you can afford based on your income and current debts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="annual-income">Annual Household Income</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="annual-income"
                          type="number"
                          value={annualIncome}
                          onChange={(e) => setAnnualIncome(Number(e.target.value))}
                          className="text-xl font-semibold"
                          data-testid="input-annual-income"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="monthly-debts">Monthly Debt Payments</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="monthly-debts"
                          type="number"
                          value={monthlyDebts}
                          onChange={(e) => setMonthlyDebts(Number(e.target.value))}
                          data-testid="input-monthly-debts"
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">Include car loans, credit cards, etc.</p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="afford-down-payment">Available Down Payment</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="afford-down-payment"
                          type="number"
                          value={affordDownPayment}
                          onChange={(e) => setAffordDownPayment(Number(e.target.value))}
                          data-testid="input-afford-down-payment"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="afford-loan-term">Preferred Loan Term</Label>
                      <Select value={affordLoanTerm.toString()} onValueChange={(v) => setAffordLoanTerm(Number(v))}>
                        <SelectTrigger data-testid="select-afford-loan-term">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {config.loanTermOptions.map((term) => (
                            <SelectItem key={term} value={term.toString()}>{term} years</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="bg-primary/5 border-2 border-primary rounded-xl p-6 text-center">
                      <p className="text-sm text-muted-foreground mb-2">Estimated {config.name} Budget</p>
                      <p className="text-5xl font-bold text-primary" data-testid="result-estimated-budget">
                        ${affordabilityResults.estimatedBudget.toLocaleString()}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="border rounded-lg p-4">
                        <p className="text-sm text-muted-foreground mb-1">Available Monthly Budget</p>
                        <p className="text-2xl font-bold" data-testid="result-max-monthly">
                          ${affordabilityResults.maxMonthlyBudget.toLocaleString()}
                        </p>
                      </div>
                      <div className="border rounded-lg p-4">
                        <p className="text-sm text-muted-foreground mb-1">Recommended Budget</p>
                        <p className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="result-recommended-budget">
                          ${affordabilityResults.recommendedBudget.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 bg-amber-50 dark:bg-amber-950/20">
                      <p className="text-sm text-muted-foreground mb-2">Financial Tips</p>
                      <ul className="text-sm space-y-2">
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                          <span>The recommended budget accounts for unexpected expenses and maintenance.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                          <span>Consider {config.name.toLowerCase()} ownership costs beyond financing.</span>
                        </li>
                      </ul>
                    </div>

                    <Button 
                      className="w-full" 
                      size="lg"
                      onClick={() => router.push(`/${selectedVertical}/search?maxPrice=${affordabilityResults.recommendedBudget}`)}
                      data-testid="button-search-affordable"
                    >
                      Search {config.plural} Under ${affordabilityResults.recommendedBudget.toLocaleString()}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="depreciation" className="space-y-6">
            <Card className="max-w-5xl mx-auto">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingDown className="w-5 h-5" />
                  Depreciation Calculator
                </CardTitle>
                <CardDescription>
                  Understand how your {config.name.toLowerCase()}'s value will change over time based on typical depreciation rates.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="depreciation-price">Purchase Price</Label>
                      <div className="flex gap-2">
                        <span className="text-2xl font-bold text-muted-foreground">$</span>
                        <Input
                          id="depreciation-price"
                          type="number"
                          value={depreciationPrice}
                          onChange={(e) => setDepreciationPrice(Number(e.target.value))}
                          className="text-xl font-semibold"
                          data-testid="input-depreciation-price"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="depreciation-years">Years to Project</Label>
                      <Select value={depreciationYears.toString()} onValueChange={(v) => setDepreciationYears(Number(v))}>
                        <SelectTrigger data-testid="select-depreciation-years">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">5 years</SelectItem>
                          <SelectItem value="7">7 years</SelectItem>
                          <SelectItem value="10">10 years</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="depreciation-type">{config.name} Type</Label>
                      <Select value={vehicleType} onValueChange={setVehicleType}>
                        <SelectTrigger data-testid="select-depreciation-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {config.vehicleTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3">
                      <p className="text-sm font-semibold">Value Over Time</p>
                      {depreciationData.slice(0, 6).map((point) => (
                        <div key={point.year} className="flex justify-between items-center">
                          <span className="text-sm text-muted-foreground">Year {point.year}</span>
                          <span className="font-medium">${point.value.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-primary/5 border-2 border-primary rounded-xl p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-2">Value After {depreciationYears} Years</p>
                        <p className="text-3xl font-bold text-primary" data-testid="result-future-value">
                          ${depreciationData[depreciationData.length - 1]?.value.toLocaleString() || 0}
                        </p>
                      </div>
                      <div className="bg-red-50 dark:bg-red-950/20 border-2 border-red-200 dark:border-red-900 rounded-xl p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-2">Total Depreciation</p>
                        <p className="text-3xl font-bold text-red-600" data-testid="result-total-depreciation">
                          ${depreciationData[depreciationData.length - 1]?.depreciation.toLocaleString() || 0}
                        </p>
                      </div>
                    </div>

                    <div className="border rounded-lg p-4">
                      <p className="text-sm font-semibold mb-4">Depreciation Chart</p>
                      <ResponsiveContainer width="100%" height={250}>
                        <LineChart data={depreciationData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="year" label={{ value: 'Year', position: 'bottom', offset: -5 }} />
                          <YAxis 
                            tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                            label={{ value: 'Value', angle: -90, position: 'insideLeft' }}
                          />
                          <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                          <Line 
                            type="monotone" 
                            dataKey="value" 
                            stroke="hsl(var(--primary))" 
                            strokeWidth={2}
                            dot={{ fill: 'hsl(var(--primary))' }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    <Button 
                      className="w-full" 
                      size="lg"
                      onClick={() => router.push(`/${selectedVertical}/search`)}
                      data-testid="button-browse-depreciation"
                    >
                      Browse {config.plural}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <section className="py-12 border-t mt-8">
          <div className="max-w-4xl mx-auto">
            <h3 className="text-2xl font-bold mb-8 text-center">What Our Pricing Tools Offer</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {features.map((feature, index) => (
                <div key={index} className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">{feature}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
      <Footer />
      <BackToTop />
    </div>
  );
}
