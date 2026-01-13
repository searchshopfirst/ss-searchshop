import { 
  LayoutDashboard, 
  Building2, 
  Car, 
  FileText, 
  Tag, 
  Mail, 
  Send, 
  Search, 
  Target, 
  Activity, 
  Settings,
  Database,
  Users,
  Factory,
  Layers,
  ScrollText,
  BarChart3,
  Shield,
  Image,
  Sparkles,
  BookOpen,
  CheckCircle,
  RefreshCw,
  Boxes,
  Eye,
  TrendingUp,
  MessageSquare,
  Bell,
  LayoutGrid,
  Facebook,
  Megaphone,
  Package,
  Cookie,
  type LucideIcon
} from "lucide-react";

export interface AdminModule {
  id: string;
  label: string;
  icon: LucideIcon;
  description: string;
  requiredPermission: string;
  defaultEnabled: boolean;
}

export interface AdminModuleGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  modules: AdminModule[];
  defaultExpanded?: boolean;
}

export interface AdminSubPage {
  id: string;
  parentModule: string;
  label: string;
  icon: LucideIcon;
}

export const ADMIN_MODULE_GROUPS: AdminModuleGroup[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    defaultExpanded: true,
    modules: [
      {
        id: "alerts",
        label: "Alerts",
        icon: Bell,
        description: "System alerts and notifications",
        requiredPermission: "overview",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "partners",
    label: "Partners",
    icon: Building2,
    defaultExpanded: false,
    modules: [
      {
        id: "dealers",
        label: "Dealers",
        icon: Building2,
        description: "Manage dealer accounts",
        requiredPermission: "groups",
        defaultEnabled: true,
      },
      {
        id: "manufacturers",
        label: "Manufacturers",
        icon: Factory,
        description: "Manage manufacturer pages",
        requiredPermission: "groups",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "data-management",
    label: "Data Management",
    icon: Database,
    defaultExpanded: false,
    modules: [
      {
        id: "feeds",
        label: "Feeds",
        icon: RefreshCw,
        description: "Manage dealer inventory feeds",
        requiredPermission: "data",
        defaultEnabled: true,
      },
      {
        id: "scraper",
        label: "Scraper",
        icon: Layers,
        description: "Manage scraper imports and mapping rules",
        requiredPermission: "data",
        defaultEnabled: true,
      },
      {
        id: "normalization",
        label: "Normalization",
        icon: CheckCircle,
        description: "Data quality and normalization tools",
        requiredPermission: "data",
        defaultEnabled: true,
      },
      {
        id: "field-visibility",
        label: "Field Visibility",
        icon: Eye,
        description: "Control field visibility across verticals",
        requiredPermission: "data",
        defaultEnabled: true,
      },
      {
        id: "image-analysis",
        label: "Image Analysis",
        icon: Image,
        description: "AI-powered vehicle image analysis",
        requiredPermission: "data",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: Car,
    defaultExpanded: false,
    modules: [
      {
        id: "vehicles",
        label: "Vehicles",
        icon: Car,
        description: "View and manage vehicle inventory",
        requiredPermission: "data",
        defaultEnabled: true,
      },
      {
        id: "model-review",
        label: "Model Review",
        icon: BookOpen,
        description: "Review and generate model content",
        requiredPermission: "data",
        defaultEnabled: true,
      },
      {
        id: "deals",
        label: "Deal Badges",
        icon: Sparkles,
        description: "Market data and deal badge calculations",
        requiredPermission: "data",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "content",
    label: "Content",
    icon: FileText,
    defaultExpanded: false,
    modules: [
      {
        id: "articles",
        label: "Articles",
        icon: FileText,
        description: "Manage blog articles and content",
        requiredPermission: "content",
        defaultEnabled: true,
      },
      {
        id: "popular-searches",
        label: "Popular Searches",
        icon: Search,
        description: "Manage popular search suggestions",
        requiredPermission: "content",
        defaultEnabled: true,
      },
      {
        id: "collection-boxes",
        label: "Collection Boxes",
        icon: LayoutGrid,
        description: "Amazon-style curated vehicle displays",
        requiredPermission: "content",
        defaultEnabled: true,
      },
      {
        id: "heroes",
        label: "Heroes",
        icon: Image,
        description: "Manage hero sections across pages",
        requiredPermission: "content",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "advertising",
    label: "Advertising",
    icon: Tag,
    defaultExpanded: false,
    modules: [
      {
        id: "ad-zones",
        label: "Ad Zones",
        icon: Tag,
        description: "Manage advertising zones and placements",
        requiredPermission: "ads",
        defaultEnabled: true,
      },
      {
        id: "campaigns",
        label: "Campaigns",
        icon: Megaphone,
        description: "Manage advertising campaigns",
        requiredPermission: "ads",
        defaultEnabled: true,
      },
      {
        id: "products",
        label: "Products",
        icon: Package,
        description: "Manage accessory products",
        requiredPermission: "ads",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "crm",
    label: "CRM",
    icon: Mail,
    defaultExpanded: false,
    modules: [
      {
        id: "leads",
        label: "Leads",
        icon: Mail,
        description: "View and manage lead submissions",
        requiredPermission: "leads",
        defaultEnabled: true,
      },
      {
        id: "email-marketing",
        label: "Email Marketing",
        icon: Send,
        description: "Email campaigns and automation",
        requiredPermission: "leads",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "marketing",
    label: "Marketing",
    icon: TrendingUp,
    defaultExpanded: false,
    modules: [
      {
        id: "facebook",
        label: "Facebook Ads",
        icon: Facebook,
        description: "Facebook advertising management",
        requiredPermission: "leads",
        defaultEnabled: true,
      },
      {
        id: "seo",
        label: "SEO Tools",
        icon: Search,
        description: "SEO management and analytics",
        requiredPermission: "seo",
        defaultEnabled: true,
      },
      {
        id: "vehiscore",
        label: "Vehiscore",
        icon: Target,
        description: "Vehicle matching quiz configuration",
        requiredPermission: "system",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "system",
    label: "System",
    icon: Activity,
    defaultExpanded: false,
    modules: [
      {
        id: "monitoring",
        label: "Monitoring",
        icon: Activity,
        description: "System health and performance monitoring",
        requiredPermission: "system",
        defaultEnabled: true,
      },
      {
        id: "security",
        label: "Security",
        icon: Shield,
        description: "Security monitoring and audit logs",
        requiredPermission: "system",
        defaultEnabled: true,
      },
      {
        id: "data-sync",
        label: "Data Sync",
        icon: Database,
        description: "Sync development database to production",
        requiredPermission: "system",
        defaultEnabled: true,
      },
      {
        id: "system-audit",
        label: "Code Audit",
        icon: BarChart3,
        description: "Codebase analysis and dev task tracking",
        requiredPermission: "system",
        defaultEnabled: true,
      },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    icon: Settings,
    defaultExpanded: false,
    modules: [
      {
        id: "users",
        label: "Users",
        icon: Users,
        description: "User management and permissions",
        requiredPermission: "admin",
        defaultEnabled: true,
      },
      {
        id: "registrations",
        label: "Registrations",
        icon: MessageSquare,
        description: "Dealer registration requests",
        requiredPermission: "admin",
        defaultEnabled: true,
      },
      {
        id: "settings",
        label: "Settings",
        icon: Settings,
        description: "System configuration settings",
        requiredPermission: "admin",
        defaultEnabled: true,
      },
    ],
  },
];

export const SUBPAGES: Record<string, AdminSubPage[]> = {
  feeds: [
    { id: "configurations", parentModule: "feeds", label: "Configurations", icon: RefreshCw },
    { id: "dictionary", parentModule: "feeds", label: "Mapping Dictionary", icon: ScrollText },
  ],
  scraper: [
    { id: "review", parentModule: "scraper", label: "Vehicles", icon: Eye },
    { id: "mapping-rules", parentModule: "scraper", label: "Dealer Mappings", icon: Layers },
    { id: "global-field-mapping", parentModule: "scraper", label: "Field Mapping", icon: Database },
    { id: "import", parentModule: "scraper", label: "Import", icon: RefreshCw },
  ],
  normalization: [
    { id: "data-quality", parentModule: "normalization", label: "Data Quality", icon: CheckCircle },
    { id: "inventory-columns", parentModule: "normalization", label: "Inventory Columns", icon: Database },
    { id: "custom-fields", parentModule: "normalization", label: "Custom Fields", icon: Boxes },
  ],
  facebook: [
    { id: "overview", parentModule: "facebook", label: "Overview", icon: TrendingUp },
    { id: "accounts", parentModule: "facebook", label: "Accounts", icon: LayoutDashboard },
    { id: "rankings", parentModule: "facebook", label: "Rankings", icon: BarChart3 },
    { id: "ai-insights", parentModule: "facebook", label: "AI Insights", icon: Sparkles },
    { id: "generator", parentModule: "facebook", label: "Ad Generator", icon: Image },
  ],
  seo: [
    { id: "analytics", parentModule: "seo", label: "Analytics", icon: BarChart3 },
    { id: "pages", parentModule: "seo", label: "Page Analyzer", icon: Search },
    { id: "article-analyzer", parentModule: "seo", label: "Article Analyzer", icon: Target },
    { id: "meta-tags", parentModule: "seo", label: "Meta Tags", icon: FileText },
    { id: "structured-data", parentModule: "seo", label: "Structured Data", icon: Boxes },
    { id: "redirects", parentModule: "seo", label: "Redirects", icon: RefreshCw },
    { id: "404-errors", parentModule: "seo", label: "404 Errors", icon: Activity },
    { id: "content-tools", parentModule: "seo", label: "Content Tools", icon: FileText },
    { id: "images", parentModule: "seo", label: "Images", icon: Image },
    { id: "scripts", parentModule: "seo", label: "Scripts", icon: ScrollText },
    { id: "settings", parentModule: "seo", label: "Settings", icon: Settings },
    { id: "tools", parentModule: "seo", label: "Tools", icon: Layers },
  ],
  monitoring: [
    { id: "cache", parentModule: "monitoring", label: "Cache", icon: Database },
    { id: "api-health", parentModule: "monitoring", label: "API Health", icon: Activity },
    { id: "search", parentModule: "monitoring", label: "Search", icon: Search },
    { id: "database", parentModule: "monitoring", label: "Database", icon: Database },
    { id: "inventory-monitor", parentModule: "monitoring", label: "Inventory", icon: Car },
    { id: "users-monitor", parentModule: "monitoring", label: "Users", icon: Users },
    { id: "email-monitor", parentModule: "monitoring", label: "Email", icon: Mail },
    { id: "errors", parentModule: "monitoring", label: "Errors", icon: Activity },
    { id: "assets", parentModule: "monitoring", label: "Assets", icon: Image },
    { id: "images", parentModule: "monitoring", label: "Images", icon: Image },
    { id: "consent", parentModule: "monitoring", label: "Cookie Consent", icon: Cookie },
  ],
  settings: [
    { id: "vehicle-images", parentModule: "settings", label: "Vehicle Images", icon: Image },
  ],
};

export function getAllModules(): AdminModule[] {
  return ADMIN_MODULE_GROUPS.flatMap(group => group.modules);
}

export function getModuleById(id: string): AdminModule | undefined {
  return getAllModules().find(m => m.id === id);
}

export function getGroupByModuleId(moduleId: string): AdminModuleGroup | undefined {
  return ADMIN_MODULE_GROUPS.find(group => 
    group.modules.some(m => m.id === moduleId)
  );
}

export function getModulesForPermission(permission: string): AdminModule[] {
  return getAllModules().filter(m => m.requiredPermission === permission);
}
