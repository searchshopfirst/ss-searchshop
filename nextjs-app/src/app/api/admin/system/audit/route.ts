import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";
import { db } from "@/lib/db";
import { systemAuditCache } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const execAsync = promisify(exec);

interface AuditResult {
  category: string;
  metric: string;
  value: number | string;
  details?: string[];
  status: "good" | "warning" | "needs_attention";
  recommendation?: string;
}

async function findFiles(dir: string, pattern: RegExp): Promise<string[]> {
  const files: string[] = [];
  
  async function scan(directory: string) {
    try {
      const entries = await fs.readdir(directory, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);
        if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") {
          await scan(fullPath);
        } else if (entry.isFile() && pattern.test(entry.name)) {
          files.push(fullPath);
        }
      }
    } catch (e) {
      // Skip directories we can't read
    }
  }
  
  await scan(dir);
  return files;
}

async function countPattern(files: string[], pattern: RegExp): Promise<{ count: number; files: string[] }> {
  const matchingFiles: string[] = [];
  
  for (const file of files) {
    try {
      const content = await fs.readFile(file, "utf-8");
      if (pattern.test(content)) {
        matchingFiles.push(file.replace(process.cwd() + "/", ""));
      }
    } catch (e) {
      // Skip files we can't read
    }
  }
  
  return { count: matchingFiles.length, files: matchingFiles };
}

export async function GET() {
  try {
    const srcDir = path.join(process.cwd(), "src");
    const appDir = path.join(srcDir, "app");
    const componentsDir = path.join(srcDir, "components");
    
    const allTsxFiles = await findFiles(srcDir, /\.(tsx|ts)$/);
    const pageFiles = await findFiles(appDir, /page\.tsx$/);
    const componentFiles = await findFiles(componentsDir, /\.tsx$/);
    
    const results: AuditResult[] = [];
    
    // Server Components Analysis
    const useClientPages = await countPattern(pageFiles, /"use client"/);
    const serverComponentPages = pageFiles.length - useClientPages.count;
    const serverComponentPercent = Math.round((serverComponentPages / pageFiles.length) * 100);
    
    results.push({
      category: "Server Components",
      metric: "Pages as Server Components",
      value: `${serverComponentPages}/${pageFiles.length} (${serverComponentPercent}%)`,
      details: useClientPages.files.slice(0, 10),
      status: serverComponentPercent >= 80 ? "good" : serverComponentPercent >= 50 ? "warning" : "needs_attention",
      recommendation: serverComponentPercent < 80 ? "Convert more pages to Server Components for better performance" : undefined,
    });
    
    const useClientComponents = await countPattern(componentFiles, /"use client"/);
    results.push({
      category: "Server Components",
      metric: "Client Components in /components",
      value: useClientComponents.count,
      details: useClientComponents.files.slice(0, 10),
      status: useClientComponents.count < 50 ? "good" : useClientComponents.count < 100 ? "warning" : "needs_attention",
      recommendation: "Review if all client components truly need interactivity",
    });
    
    // Dynamic Imports Analysis
    const dynamicImports = await countPattern(allTsxFiles, /dynamic\s*\(\s*\(\)\s*=>/);
    results.push({
      category: "Performance",
      metric: "Components using dynamic import",
      value: dynamicImports.count,
      details: dynamicImports.files.slice(0, 10),
      status: dynamicImports.count >= 5 ? "good" : "warning",
      recommendation: dynamicImports.count < 5 ? "Consider using dynamic imports for heavy components like maps, charts" : undefined,
    });
    
    // SSR disabled components (ssr: false)
    const ssrDisabled = await countPattern(allTsxFiles, /ssr:\s*false/);
    results.push({
      category: "Performance",
      metric: "Components with SSR disabled",
      value: ssrDisabled.count,
      details: ssrDisabled.files.slice(0, 10),
      status: ssrDisabled.count < 20 ? "good" : "warning",
      recommendation: ssrDisabled.count >= 20 ? "Many components have SSR disabled - review if necessary" : undefined,
    });
    
    // Legacy imports (pages-legacy)
    const legacyImports = await countPattern(allTsxFiles, /pages-legacy/);
    results.push({
      category: "Migration",
      metric: "Files importing legacy components",
      value: legacyImports.count,
      details: legacyImports.files.slice(0, 10),
      status: legacyImports.count === 0 ? "good" : legacyImports.count < 20 ? "warning" : "needs_attention",
      recommendation: legacyImports.count > 0 ? "Migrate legacy components to modern Next.js patterns" : undefined,
    });
    
    // useEffect usage (potential for Server Components)
    const useEffectFiles = await countPattern(allTsxFiles, /useEffect\s*\(/);
    results.push({
      category: "React Patterns",
      metric: "Files using useEffect",
      value: useEffectFiles.count,
      details: useEffectFiles.files.slice(0, 10),
      status: useEffectFiles.count < 100 ? "good" : "warning",
      recommendation: "Review useEffect usage - some may be replaceable with Server Components",
    });
    
    // useState usage
    const useStateFiles = await countPattern(allTsxFiles, /useState\s*[<(]/);
    results.push({
      category: "React Patterns",
      metric: "Files using useState",
      value: useStateFiles.count,
      details: useStateFiles.files.slice(0, 10),
      status: useStateFiles.count < 150 ? "good" : "warning",
    });
    
    // TanStack Query usage
    const queryFiles = await countPattern(allTsxFiles, /useQuery\s*\(/);
    results.push({
      category: "Data Fetching",
      metric: "Files using useQuery (client-side fetching)",
      value: queryFiles.count,
      details: queryFiles.files.slice(0, 10),
      status: queryFiles.count < 50 ? "good" : "warning",
      recommendation: "Consider moving data fetching to Server Components where possible",
    });
    
    // Image optimization
    const nextImageFiles = await countPattern(allTsxFiles, /from\s*["']next\/image["']/);
    const imgTagFiles = await countPattern(allTsxFiles, /<img\s/);
    results.push({
      category: "Performance",
      metric: "Files using next/image",
      value: nextImageFiles.count,
      status: "good",
    });
    results.push({
      category: "Performance",
      metric: "Files using raw <img> tags",
      value: imgTagFiles.count,
      details: imgTagFiles.files.slice(0, 10),
      status: imgTagFiles.count < 10 ? "good" : "warning",
      recommendation: imgTagFiles.count >= 10 ? "Consider using next/image for automatic optimization" : undefined,
    });
    
    // Suspense usage
    const suspenseFiles = await countPattern(allTsxFiles, /<Suspense/);
    results.push({
      category: "Streaming",
      metric: "Files using Suspense boundaries",
      value: suspenseFiles.count,
      status: suspenseFiles.count >= 5 ? "good" : "warning",
      recommendation: suspenseFiles.count < 5 ? "Add Suspense boundaries for streaming and better loading UX" : undefined,
    });
    
    // ISR/Static Regeneration - revalidate exports
    const revalidateFiles = await countPattern(pageFiles, /export\s+const\s+revalidate\s*=/);
    results.push({
      category: "Caching",
      metric: "Pages with ISR (revalidate export)",
      value: revalidateFiles.count,
      details: revalidateFiles.files.slice(0, 10),
      status: revalidateFiles.count >= 3 ? "good" : revalidateFiles.count >= 1 ? "warning" : "needs_attention",
      recommendation: revalidateFiles.count < 3 ? "Add 'export const revalidate = N' to high-traffic pages for ISR caching" : undefined,
    });
    
    // Static Generation - generateStaticParams
    const staticParamsFiles = await countPattern(pageFiles, /export\s+(async\s+)?function\s+generateStaticParams/);
    results.push({
      category: "Caching",
      metric: "Pages with generateStaticParams",
      value: staticParamsFiles.count,
      details: staticParamsFiles.files.slice(0, 10),
      status: staticParamsFiles.count >= 1 ? "good" : "warning",
      recommendation: staticParamsFiles.count < 1 ? "Use generateStaticParams for dynamic routes that can be pre-rendered" : undefined,
    });
    
    // unstable_cache usage
    const unstableCacheFiles = await countPattern(allTsxFiles, /unstable_cache/);
    results.push({
      category: "Caching",
      metric: "Files using unstable_cache",
      value: unstableCacheFiles.count,
      details: unstableCacheFiles.files.slice(0, 10),
      status: unstableCacheFiles.count >= 1 ? "good" : "warning",
      recommendation: unstableCacheFiles.count < 1 ? "Use unstable_cache for expensive database queries and API calls" : undefined,
    });
    
    // React cache usage (request deduplication)
    const reactCacheFiles = await countPattern(allTsxFiles, /import\s*\{[^}]*cache[^}]*\}\s*from\s*["']react["']/);
    results.push({
      category: "Caching",
      metric: "Files using React cache() for deduplication",
      value: reactCacheFiles.count,
      details: reactCacheFiles.files.slice(0, 10),
      status: reactCacheFiles.count >= 1 ? "good" : "warning",
      recommendation: reactCacheFiles.count < 1 ? "Use React cache() to deduplicate requests within a single render" : undefined,
    });
    
    // Error boundaries
    const errorBoundaryFiles = await countPattern(allTsxFiles, /error\.tsx|ErrorBoundary/);
    results.push({
      category: "Error Handling",
      metric: "Error boundary files",
      value: errorBoundaryFiles.count,
      status: errorBoundaryFiles.count >= 3 ? "good" : "warning",
      recommendation: errorBoundaryFiles.count < 3 ? "Add error.tsx files for graceful error handling" : undefined,
    });
    
    // Loading states
    const loadingFiles = await findFiles(appDir, /loading\.tsx$/);
    results.push({
      category: "UX",
      metric: "Loading state files (loading.tsx)",
      value: loadingFiles.length,
      status: loadingFiles.length >= 5 ? "good" : "warning",
      recommendation: loadingFiles.length < 5 ? "Add loading.tsx files for instant loading states" : undefined,
    });
    
    // Bundle Optimization - Wildcard imports
    const wildcardImports = await countPattern(allTsxFiles, /import\s+\*\s+as\s+\w+\s+from/);
    results.push({
      category: "Bundle Size",
      metric: "Files with wildcard imports (import * as)",
      value: wildcardImports.count,
      details: wildcardImports.files.slice(0, 15),
      status: wildcardImports.count < 5 ? "good" : wildcardImports.count < 15 ? "warning" : "needs_attention",
      recommendation: wildcardImports.count >= 5 ? "Replace wildcard imports with named imports for better tree-shaking" : undefined,
    });
    
    // Bundle Optimization - Large library full imports
    const lodashFullImport = await countPattern(allTsxFiles, /from\s*["']lodash["']/);
    results.push({
      category: "Bundle Size",
      metric: "Files importing full lodash (not lodash-es or lodash/x)",
      value: lodashFullImport.count,
      details: lodashFullImport.files.slice(0, 10),
      status: lodashFullImport.count === 0 ? "good" : "needs_attention",
      recommendation: lodashFullImport.count > 0 ? "Use lodash-es or import specific functions: import debounce from 'lodash/debounce'" : undefined,
    });
    
    // Bundle Optimization - Moment.js (heavy library)
    const momentImport = await countPattern(allTsxFiles, /from\s*["']moment["']/);
    results.push({
      category: "Bundle Size",
      metric: "Files importing moment.js",
      value: momentImport.count,
      details: momentImport.files.slice(0, 10),
      status: momentImport.count === 0 ? "good" : "needs_attention",
      recommendation: momentImport.count > 0 ? "Replace moment.js with date-fns or dayjs (much smaller)" : undefined,
    });
    
    // Bundle Optimization - Icons from react-icons barrel
    const reactIconsBarrel = await countPattern(allTsxFiles, /from\s*["']react-icons["']/);
    results.push({
      category: "Bundle Size",
      metric: "Files importing from react-icons barrel",
      value: reactIconsBarrel.count,
      details: reactIconsBarrel.files.slice(0, 10),
      status: reactIconsBarrel.count === 0 ? "good" : "warning",
      recommendation: reactIconsBarrel.count > 0 ? "Import specific icon sets: from 'react-icons/fi' instead of 'react-icons'" : undefined,
    });
    
    // Bundle Optimization - lucide-react full import check
    const lucideFullImport = await countPattern(allTsxFiles, /import\s*\{[^}]{200,}\}\s*from\s*["']lucide-react["']/);
    results.push({
      category: "Bundle Size",
      metric: "Files with large lucide-react imports (>10 icons)",
      value: lucideFullImport.count,
      details: lucideFullImport.files.slice(0, 10),
      status: lucideFullImport.count < 5 ? "good" : "warning",
      recommendation: lucideFullImport.count >= 5 ? "Consider splitting components or using dynamic imports for pages with many icons" : undefined,
    });
    
    // Unused imports detection hint
    const unusedImportHint = await countPattern(allTsxFiles, /\/\/\s*@ts-ignore|\/\/\s*eslint-disable/);
    results.push({
      category: "Code Quality",
      metric: "Files with ts-ignore or eslint-disable comments",
      value: unusedImportHint.count,
      details: unusedImportHint.files.slice(0, 10),
      status: unusedImportHint.count < 10 ? "good" : "warning",
      recommendation: unusedImportHint.count >= 10 ? "Review suppressed errors - they may hide unused imports or other issues" : undefined,
    });
    
    // TypeScript Errors - Run tsc to detect type errors
    let tsErrors: { count: number; files: string[]; errorsByFile: Record<string, number> } = { count: 0, files: [], errorsByFile: {} };
    try {
      const nextjsDir = path.join(process.cwd(), "nextjs-app");
      await execAsync("npx tsc --noEmit --pretty false 2>&1 || true", { 
        cwd: nextjsDir,
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer for large output
      }).then(({ stdout }) => {
        const lines = stdout.split("\n").filter(line => line.includes("error TS"));
        const fileErrorMap: Record<string, number> = {};
        
        for (const line of lines) {
          const match = line.match(/^([^(]+)\(/);
          if (match) {
            const filePath = match[1].replace(nextjsDir + "/", "");
            fileErrorMap[filePath] = (fileErrorMap[filePath] || 0) + 1;
          }
        }
        
        tsErrors = {
          count: lines.length,
          files: Object.keys(fileErrorMap).slice(0, 20),
          errorsByFile: fileErrorMap,
        };
      });
    } catch (e) {
      // TypeScript check failed or tsc not available
      console.error("TypeScript check error:", e);
    }
    
    results.push({
      category: "TypeScript Errors",
      metric: "TypeScript compilation errors",
      value: tsErrors.count,
      details: tsErrors.files.map(f => `${f} (${tsErrors.errorsByFile[f]} errors)`),
      status: tsErrors.count === 0 ? "good" : tsErrors.count < 20 ? "warning" : "needs_attention",
      recommendation: tsErrors.count > 0 ? "Fix TypeScript errors for better type safety and IDE support" : undefined,
    });
    
    // Files with most TypeScript errors
    const sortedByErrors = Object.entries(tsErrors.errorsByFile)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);
    
    if (sortedByErrors.length > 0) {
      results.push({
        category: "TypeScript Errors",
        metric: "Files with most errors",
        value: `${sortedByErrors.length} files`,
        details: sortedByErrors.map(([file, count]) => `${file}: ${count} errors`),
        status: sortedByErrors[0]?.[1] > 10 ? "needs_attention" : "warning",
        recommendation: "Focus on files with the most errors first",
      });
    }
    
    // Scroll Performance Optimizations
    const contentVisibilityFiles = await countPattern(allTsxFiles, /contentVisibility|content-visibility/);
    results.push({
      category: "Scroll Performance",
      metric: "Files using content-visibility (lazy rendering)",
      value: contentVisibilityFiles.count,
      details: contentVisibilityFiles.files.slice(0, 10),
      status: contentVisibilityFiles.count >= 1 ? "good" : "warning",
      recommendation: contentVisibilityFiles.count < 1 ? "Use content-visibility: auto for offscreen content to improve scroll performance" : undefined,
    });
    
    const stickyOptimizedFiles = await countPattern(allTsxFiles, /sticky-optimized|will-change:\s*transform/);
    results.push({
      category: "Scroll Performance",
      metric: "Files with sticky element optimizations",
      value: stickyOptimizedFiles.count,
      details: stickyOptimizedFiles.files.slice(0, 10),
      status: stickyOptimizedFiles.count >= 1 ? "good" : "warning",
      recommendation: stickyOptimizedFiles.count < 1 ? "Add will-change: transform to sticky elements for GPU acceleration" : undefined,
    });
    
    const reactWindowFiles = await countPattern(allTsxFiles, /react-window|react-virtualized/);
    results.push({
      category: "Scroll Performance",
      metric: "Files using list virtualization",
      value: reactWindowFiles.count,
      details: reactWindowFiles.files.slice(0, 10),
      status: reactWindowFiles.count >= 1 ? "good" : "warning",
      recommendation: reactWindowFiles.count < 1 ? "Consider react-window for long lists to improve scroll performance" : undefined,
    });
    
    // Image lazy loading
    const lazyLoadingFiles = await countPattern(allTsxFiles, /loading\s*=\s*["']lazy["']/);
    results.push({
      category: "Scroll Performance",
      metric: "Files using native lazy loading (loading='lazy')",
      value: lazyLoadingFiles.count,
      details: lazyLoadingFiles.files.slice(0, 10),
      status: lazyLoadingFiles.count >= 3 ? "good" : "warning",
      recommendation: lazyLoadingFiles.count < 3 ? "Add loading='lazy' to images and iframes below the fold" : undefined,
    });
    
    // Scroll event listeners (potential jank)
    const scrollListenerFiles = await countPattern(allTsxFiles, /addEventListener\s*\(\s*["']scroll["']/);
    results.push({
      category: "Scroll Performance",
      metric: "Files with scroll event listeners",
      value: scrollListenerFiles.count,
      details: scrollListenerFiles.files.slice(0, 10),
      status: scrollListenerFiles.count < 5 ? "good" : scrollListenerFiles.count < 10 ? "warning" : "needs_attention",
      recommendation: scrollListenerFiles.count >= 5 ? "Consider throttling scroll handlers or using IntersectionObserver instead" : undefined,
    });
    
    // IntersectionObserver usage (better than scroll events)
    const intersectionObserverFiles = await countPattern(allTsxFiles, /IntersectionObserver|useIntersection/);
    results.push({
      category: "Scroll Performance",
      metric: "Files using IntersectionObserver",
      value: intersectionObserverFiles.count,
      details: intersectionObserverFiles.files.slice(0, 10),
      status: intersectionObserverFiles.count >= 1 ? "good" : "warning",
      recommendation: intersectionObserverFiles.count < 1 ? "Use IntersectionObserver for visibility detection instead of scroll events" : undefined,
    });
    
    // CSS contain property usage
    const cssContainFiles = await countPattern(allTsxFiles, /contain:\s*['"]?(layout|paint|strict|content)/);
    results.push({
      category: "Scroll Performance",
      metric: "Files using CSS contain property",
      value: cssContainFiles.count,
      details: cssContainFiles.files.slice(0, 10),
      status: cssContainFiles.count >= 1 ? "good" : "warning",
      recommendation: cssContainFiles.count < 1 ? "Use CSS contain: layout for isolated sections to improve render performance" : undefined,
    });
    
    // Transition-all (less performant)
    const transitionAllFiles = await countPattern(allTsxFiles, /transition-all|transition:\s*all/);
    results.push({
      category: "Scroll Performance",
      metric: "Files using transition-all (less performant)",
      value: transitionAllFiles.count,
      details: transitionAllFiles.files.slice(0, 10),
      status: transitionAllFiles.count < 10 ? "good" : transitionAllFiles.count < 30 ? "warning" : "needs_attention",
      recommendation: transitionAllFiles.count >= 10 ? "Replace transition-all with specific properties (transition-opacity, transition-transform)" : undefined,
    });
    
    // Passive event listeners
    const passiveListenerFiles = await countPattern(allTsxFiles, /passive:\s*true/);
    results.push({
      category: "Scroll Performance",
      metric: "Files using passive event listeners",
      value: passiveListenerFiles.count,
      details: passiveListenerFiles.files.slice(0, 10),
      status: passiveListenerFiles.count >= 1 ? "good" : "warning",
      recommendation: passiveListenerFiles.count < 1 ? "Use { passive: true } for touch/wheel listeners to improve scroll responsiveness" : undefined,
    });
    
    // Large component files (may need splitting)
    const largeFiles: string[] = [];
    for (const file of componentFiles) {
      try {
        const content = await fs.readFile(file, "utf-8");
        const lineCount = content.split("\n").length;
        if (lineCount > 500) {
          largeFiles.push(`${file.replace(process.cwd() + "/", "")} (${lineCount} lines)`);
        }
      } catch (e) {
        // Skip
      }
    }
    results.push({
      category: "Scroll Performance",
      metric: "Large component files (>500 lines)",
      value: largeFiles.length,
      details: largeFiles.slice(0, 10),
      status: largeFiles.length < 5 ? "good" : largeFiles.length < 15 ? "warning" : "needs_attention",
      recommendation: largeFiles.length >= 5 ? "Consider splitting large components or using dynamic imports" : undefined,
    });
    
    // ==========================================
    // NETWORK & LOADING PERFORMANCE
    // ==========================================
    
    // Font loading strategies (font-display: swap)
    const cssFiles = await findFiles(srcDir, /\.(css|scss)$/);
    const fontDisplaySwap = await countPattern(cssFiles, /font-display:\s*swap/);
    results.push({
      category: "Network & Loading",
      metric: "CSS files using font-display: swap",
      value: fontDisplaySwap.count,
      details: fontDisplaySwap.files.slice(0, 10),
      status: fontDisplaySwap.count >= 1 ? "good" : "warning",
      recommendation: fontDisplaySwap.count < 1 ? "Add font-display: swap to prevent FOIT (Flash of Invisible Text)" : undefined,
    });
    
    // Preconnect/prefetch usage
    const preconnectFiles = await countPattern(allTsxFiles, /rel\s*=\s*["'](preconnect|dns-prefetch|prefetch|preload)["']/);
    results.push({
      category: "Network & Loading",
      metric: "Files using preconnect/prefetch hints",
      value: preconnectFiles.count,
      details: preconnectFiles.files.slice(0, 10),
      status: preconnectFiles.count >= 1 ? "good" : "warning",
      recommendation: preconnectFiles.count < 1 ? "Add preconnect hints for external domains (CDN, fonts, APIs)" : undefined,
    });
    
    // API caching headers (Cache-Control, stale-while-revalidate)
    const apiRouteFiles = await findFiles(appDir, /route\.ts$/);
    const cacheControlFiles = await countPattern(apiRouteFiles, /Cache-Control|stale-while-revalidate|max-age/);
    results.push({
      category: "Network & Loading",
      metric: "API routes with cache headers",
      value: `${cacheControlFiles.count}/${apiRouteFiles.length}`,
      details: cacheControlFiles.files.slice(0, 10),
      status: cacheControlFiles.count >= apiRouteFiles.length * 0.3 ? "good" : cacheControlFiles.count >= 1 ? "warning" : "needs_attention",
      recommendation: cacheControlFiles.count < apiRouteFiles.length * 0.3 ? "Add Cache-Control headers to frequently accessed API routes" : undefined,
    });
    
    // ==========================================
    // IMAGE OPTIMIZATION
    // ==========================================
    
    // Images without width/height (causes CLS)
    const imagesWithoutDimensions = await countPattern(allTsxFiles, /<img[^>]*(?!width)[^>]*(?!height)[^>]*>/);
    const imagesWithDimensions = await countPattern(allTsxFiles, /<img[^>]*(width|height)\s*=/);
    results.push({
      category: "Image Optimization",
      metric: "Images with explicit dimensions (prevents CLS)",
      value: imagesWithDimensions.count,
      details: imagesWithDimensions.files.slice(0, 10),
      status: imagesWithDimensions.count >= imgTagFiles.count * 0.8 ? "good" : "warning",
      recommendation: "Always specify width and height on images to prevent Cumulative Layout Shift",
    });
    
    // Images with srcSet (responsive images)
    const srcSetFiles = await countPattern(allTsxFiles, /srcSet\s*=|srcset\s*=/);
    results.push({
      category: "Image Optimization",
      metric: "Files using srcSet for responsive images",
      value: srcSetFiles.count,
      details: srcSetFiles.files.slice(0, 10),
      status: srcSetFiles.count >= 1 ? "good" : "warning",
      recommendation: srcSetFiles.count < 1 ? "Use srcSet to serve appropriately sized images for different viewports" : undefined,
    });
    
    // Large base64 inline images
    const base64Images = await countPattern(allTsxFiles, /data:image\/[^;]+;base64,[A-Za-z0-9+/=]{1000,}/);
    results.push({
      category: "Image Optimization",
      metric: "Files with large base64 inline images (>1KB)",
      value: base64Images.count,
      details: base64Images.files.slice(0, 10),
      status: base64Images.count === 0 ? "good" : base64Images.count < 5 ? "warning" : "needs_attention",
      recommendation: base64Images.count > 0 ? "Move large base64 images to external files - they bloat bundle size and can't be cached" : undefined,
    });
    
    // WebP/AVIF format usage
    const modernImageFormats = await countPattern(allTsxFiles, /\.(webp|avif)["'`]|format:\s*["'](webp|avif)["']/);
    results.push({
      category: "Image Optimization",
      metric: "Files referencing WebP/AVIF formats",
      value: modernImageFormats.count,
      details: modernImageFormats.files.slice(0, 10),
      status: modernImageFormats.count >= 1 ? "good" : "warning",
      recommendation: modernImageFormats.count < 1 ? "Use WebP/AVIF for 25-50% smaller image sizes compared to JPEG/PNG" : undefined,
    });
    
    // next/image with sizes prop (responsive sizing)
    const nextImageWithSizes = await countPattern(allTsxFiles, /<Image[^>]*sizes\s*=/);
    results.push({
      category: "Image Optimization",
      metric: "next/image components with sizes prop",
      value: nextImageWithSizes.count,
      details: nextImageWithSizes.files.slice(0, 10),
      status: nextImageWithSizes.count >= nextImageFiles.count * 0.5 ? "good" : nextImageWithSizes.count >= 1 ? "warning" : "needs_attention",
      recommendation: nextImageWithSizes.count < nextImageFiles.count * 0.5 ? "Add sizes prop to next/image for responsive images - delivers right size per viewport" : undefined,
    });
    
    // next/image with priority for above-the-fold
    const nextImageWithPriority = await countPattern(allTsxFiles, /<Image[^>]*priority/);
    results.push({
      category: "Image Optimization",
      metric: "next/image with priority (above-the-fold)",
      value: nextImageWithPriority.count,
      details: nextImageWithPriority.files.slice(0, 10),
      status: nextImageWithPriority.count >= 1 ? "good" : "warning",
      recommendation: nextImageWithPriority.count < 1 ? "Add priority prop to hero/LCP images to preload them" : undefined,
    });
    
    // CDN usage for images (ImageKit, Cloudinary, Cloudflare, imgix)
    const cdnImageUrls = await countPattern(allTsxFiles, /(imagekit\.io|cloudinary\.com|images\.unsplash\.com|cdn\.shopify|imgix\.net|cloudflare-ipfs|res\.cloudinary)/);
    results.push({
      category: "Image Optimization",
      metric: "Files using image CDN services",
      value: cdnImageUrls.count,
      details: cdnImageUrls.files.slice(0, 10),
      status: cdnImageUrls.count >= 1 ? "good" : "warning",
      recommendation: cdnImageUrls.count < 1 ? "Use an image CDN (ImageKit, Cloudinary, imgix) to serve optimized sizes automatically" : undefined,
    });
    
    // decode="async" for smoother image decoding
    const asyncDecodeImages = await countPattern(allTsxFiles, /decoding\s*=\s*["']async["']|decode\s*=\s*["']async["']/);
    results.push({
      category: "Image Optimization",
      metric: "Images with async decoding",
      value: asyncDecodeImages.count,
      details: asyncDecodeImages.files.slice(0, 10),
      status: asyncDecodeImages.count >= 1 || nextImageFiles.count >= imgTagFiles.count ? "good" : "warning",
      recommendation: asyncDecodeImages.count < 1 && imgTagFiles.count > 5 ? "Add decoding='async' to <img> tags to prevent decode stutter (next/image does this automatically)" : undefined,
    });
    
    // Oversized fixed dimensions (huge images that decode slowly)
    const oversizedImages = await countPattern(allTsxFiles, /(?:width|height)\s*=\s*[{"]?\s*(?:1[5-9]\d{2}|[2-9]\d{3}|\d{4,})/);
    results.push({
      category: "Image Optimization",
      metric: "Images with very large fixed dimensions (>1500px)",
      value: oversizedImages.count,
      details: oversizedImages.files.slice(0, 10),
      status: oversizedImages.count < 5 ? "good" : oversizedImages.count < 15 ? "warning" : "needs_attention",
      recommendation: oversizedImages.count >= 5 ? "Large fixed dimensions cause decode stutter - use responsive sizes or smaller dimensions" : undefined,
    });
    
    // fill prop usage (for unknown aspect ratios)
    const nextImageFill = await countPattern(allTsxFiles, /<Image[^>]*fill/);
    results.push({
      category: "Image Optimization",
      metric: "next/image with fill prop (responsive containers)",
      value: nextImageFill.count,
      details: nextImageFill.files.slice(0, 10),
      status: nextImageFill.count >= 1 ? "good" : "warning",
      recommendation: "Use fill prop with object-fit for images in responsive containers",
    });
    
    // placeholder="blur" for better perceived performance
    const blurPlaceholder = await countPattern(allTsxFiles, /placeholder\s*=\s*["']blur["']/);
    results.push({
      category: "Image Optimization",
      metric: "Images with blur placeholder",
      value: blurPlaceholder.count,
      details: blurPlaceholder.files.slice(0, 10),
      status: blurPlaceholder.count >= 1 ? "good" : "warning",
      recommendation: blurPlaceholder.count < 1 ? "Add placeholder='blur' to next/image for better perceived loading speed" : undefined,
    });
    
    // ==========================================
    // JAVASCRIPT PERFORMANCE
    // ==========================================
    
    // Heavy third-party scripts (analytics, chat widgets, etc.)
    const thirdPartyScripts = await countPattern(allTsxFiles, /script.*src\s*=\s*["']https?:\/\/(www\.)?(google|facebook|twitter|linkedin|hotjar|intercom|drift|crisp|zendesk|segment)/i);
    results.push({
      category: "JavaScript Performance",
      metric: "Files with heavy third-party scripts",
      value: thirdPartyScripts.count,
      details: thirdPartyScripts.files.slice(0, 10),
      status: thirdPartyScripts.count < 3 ? "good" : thirdPartyScripts.count < 6 ? "warning" : "needs_attention",
      recommendation: thirdPartyScripts.count >= 3 ? "Consider lazy-loading third-party scripts or using Partytown" : undefined,
    });
    
    // Synchronous script loading (blocks rendering)
    const syncScripts = await countPattern(allTsxFiles, /<script(?![^>]*(async|defer))[^>]*src\s*=/);
    results.push({
      category: "JavaScript Performance",
      metric: "Files with synchronous script loading",
      value: syncScripts.count,
      details: syncScripts.files.slice(0, 10),
      status: syncScripts.count === 0 ? "good" : syncScripts.count < 3 ? "warning" : "needs_attention",
      recommendation: syncScripts.count > 0 ? "Add async or defer attribute to script tags to prevent render blocking" : undefined,
    });
    
    // Async/await in render paths (component body without useEffect)
    const asyncInRender = await countPattern(allTsxFiles, /async\s+function\s+\w+\s*\([^)]*\)\s*:\s*Promise<.*JSX/);
    results.push({
      category: "JavaScript Performance",
      metric: "Async Server Components (good pattern)",
      value: asyncInRender.count,
      details: asyncInRender.files.slice(0, 10),
      status: asyncInRender.count >= 1 ? "good" : "warning",
      recommendation: asyncInRender.count < 1 ? "Use async Server Components for data fetching at the component level" : undefined,
    });
    
    // Heavy computations in render (regex, sort on large arrays)
    const heavyRenderCompute = await countPattern(allTsxFiles, /\.sort\s*\(|\.filter\s*\([^)]{50,}\)|new RegExp\(/);
    results.push({
      category: "JavaScript Performance",
      metric: "Files with potentially heavy render computations",
      value: heavyRenderCompute.count,
      details: heavyRenderCompute.files.slice(0, 15),
      status: heavyRenderCompute.count < 20 ? "good" : heavyRenderCompute.count < 40 ? "warning" : "needs_attention",
      recommendation: heavyRenderCompute.count >= 20 ? "Consider useMemo for expensive computations or move to server" : undefined,
    });
    
    // ==========================================
    // RENDERING PERFORMANCE
    // ==========================================
    
    // CSS animations on layout properties (causes reflow)
    const layoutAnimations = await countPattern(allTsxFiles, /animate-(width|height|left|right|top|bottom|margin|padding)|@keyframes[^}]*\b(width|height|left|right|top|bottom|margin|padding)\s*:/);
    results.push({
      category: "Rendering",
      metric: "Files with layout property animations",
      value: layoutAnimations.count,
      details: layoutAnimations.files.slice(0, 10),
      status: layoutAnimations.count === 0 ? "good" : layoutAnimations.count < 5 ? "warning" : "needs_attention",
      recommendation: layoutAnimations.count > 0 ? "Animate transform/opacity instead of layout properties (width, height, top, etc.)" : undefined,
    });
    
    // Z-index stacking complexity
    const highZIndex = await countPattern(allTsxFiles, /z-(?:index:\s*)?(\[?[5-9]\d{2,}\]?|[1-9]\d{3,})|z-\[?\d{4,}\]?/);
    results.push({
      category: "Rendering",
      metric: "Files with very high z-index values (>500)",
      value: highZIndex.count,
      details: highZIndex.files.slice(0, 10),
      status: highZIndex.count < 3 ? "good" : highZIndex.count < 8 ? "warning" : "needs_attention",
      recommendation: highZIndex.count >= 3 ? "Create a z-index scale system to avoid escalating z-index wars" : undefined,
    });
    
    // Box-shadow on frequently animated elements
    const animatedShadows = await countPattern(allTsxFiles, /(animate-|transition-)[^"']*shadow|hover:shadow-/);
    results.push({
      category: "Rendering",
      metric: "Files with animated/hover shadows",
      value: animatedShadows.count,
      details: animatedShadows.files.slice(0, 10),
      status: animatedShadows.count < 15 ? "good" : animatedShadows.count < 30 ? "warning" : "needs_attention",
      recommendation: animatedShadows.count >= 15 ? "Shadow animations are expensive - consider using pseudo-elements with opacity transitions" : undefined,
    });
    
    // Forced synchronous layouts
    const forcedLayouts = await countPattern(allTsxFiles, /offsetWidth|offsetHeight|getBoundingClientRect|getComputedStyle/);
    results.push({
      category: "Rendering",
      metric: "Files with potential forced synchronous layouts",
      value: forcedLayouts.count,
      details: forcedLayouts.files.slice(0, 10),
      status: forcedLayouts.count < 5 ? "good" : forcedLayouts.count < 15 ? "warning" : "needs_attention",
      recommendation: forcedLayouts.count >= 5 ? "Batch DOM reads before writes to avoid layout thrashing" : undefined,
    });
    
    // ==========================================
    // CSS & DOM PERFORMANCE
    // ==========================================
    
    // Deep DOM nesting in card grids (many nested divs)
    const deeplyNestedGrids = await countPattern(allTsxFiles, /grid[^>]*>\s*(?:<div[^>]*>\s*){4,}/);
    results.push({
      category: "CSS & DOM",
      metric: "Files with deeply nested grid structures",
      value: deeplyNestedGrids.count,
      details: deeplyNestedGrids.files.slice(0, 10),
      status: deeplyNestedGrids.count < 3 ? "good" : deeplyNestedGrids.count < 8 ? "warning" : "needs_attention",
      recommendation: deeplyNestedGrids.count >= 3 ? "Flatten DOM tree in card grids - deeply nested elements hurt performance" : undefined,
    });
    
    // Excessive map nesting (can create massive DOM trees)
    const nestedMaps = await countPattern(allTsxFiles, /\.map\([^)]*\)\s*\.\s*map\(|\.map\([^)]*=>\s*[^)]*\.map\(/);
    results.push({
      category: "CSS & DOM",
      metric: "Files with nested .map() calls",
      value: nestedMaps.count,
      details: nestedMaps.files.slice(0, 10),
      status: nestedMaps.count < 5 ? "good" : nestedMaps.count < 15 ? "warning" : "needs_attention",
      recommendation: nestedMaps.count >= 5 ? "Flatten nested .map() calls or use virtualization for large lists" : undefined,
    });
    
    // Heavy backdrop-filter usage (very expensive for compositing)
    const backdropFilter = await countPattern(allTsxFiles, /backdrop-(?:blur|brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia)|backdrop-filter/);
    results.push({
      category: "CSS & DOM",
      metric: "Files using backdrop-filter",
      value: backdropFilter.count,
      details: backdropFilter.files.slice(0, 10),
      status: backdropFilter.count < 5 ? "good" : backdropFilter.count < 15 ? "warning" : "needs_attention",
      recommendation: backdropFilter.count >= 5 ? "backdrop-filter is expensive for GPU - use sparingly on modals/overlays only" : undefined,
    });
    
    // Multiple backdrop-filter elements that could overlap
    const heavyBackdropBlur = await countPattern(allTsxFiles, /backdrop-blur-(?:lg|xl|2xl|3xl|\[(?:[2-9]\d|[1-9]\d{2,})px\])/);
    results.push({
      category: "CSS & DOM",
      metric: "Files with heavy backdrop blur (lg+)",
      value: heavyBackdropBlur.count,
      details: heavyBackdropBlur.files.slice(0, 10),
      status: heavyBackdropBlur.count < 3 ? "good" : heavyBackdropBlur.count < 8 ? "warning" : "needs_attention",
      recommendation: heavyBackdropBlur.count >= 3 ? "Large backdrop blur radii are very expensive - use smaller blur or solid backgrounds" : undefined,
    });
    
    // Forced reflow patterns (read layout then immediately write)
    const reflowPatterns = await countPattern(allTsxFiles, /(offsetWidth|offsetHeight|clientWidth|clientHeight|scrollWidth|scrollHeight|getBoundingClientRect)[^;]*;\s*[^;]*\.(style\.|classList\.|className\s*=)/);
    results.push({
      category: "CSS & DOM",
      metric: "Files with potential read-then-write reflow",
      value: reflowPatterns.count,
      details: reflowPatterns.files.slice(0, 10),
      status: reflowPatterns.count === 0 ? "good" : reflowPatterns.count < 3 ? "warning" : "needs_attention",
      recommendation: reflowPatterns.count > 0 ? "Batch all DOM reads first, then writes - mixing causes expensive reflows" : undefined,
    });
    
    // Layout thrashing in loops
    const loopLayoutReads = await countPattern(allTsxFiles, /for\s*\([^)]*\)[^{]*\{[^}]*(offsetWidth|offsetHeight|getBoundingClientRect|getComputedStyle)|\.forEach\([^)]*\)[^{]*\{[^}]*(offsetWidth|offsetHeight|getBoundingClientRect)/);
    results.push({
      category: "CSS & DOM",
      metric: "Files with layout reads in loops",
      value: loopLayoutReads.count,
      details: loopLayoutReads.files.slice(0, 10),
      status: loopLayoutReads.count === 0 ? "good" : "needs_attention",
      recommendation: loopLayoutReads.count > 0 ? "Never read layout properties inside loops - causes severe layout thrashing" : undefined,
    });
    
    // Excessive CSS custom properties (can slow down style recalc)
    const cssVariableUsage = await countPattern(allTsxFiles, /var\(--[^)]{30,}\)|style\s*=\s*\{[^}]*--[^}]{50,}/);
    results.push({
      category: "CSS & DOM",
      metric: "Files with complex CSS variable usage",
      value: cssVariableUsage.count,
      details: cssVariableUsage.files.slice(0, 10),
      status: cssVariableUsage.count < 10 ? "good" : cssVariableUsage.count < 25 ? "warning" : "needs_attention",
      recommendation: cssVariableUsage.count >= 10 ? "Complex CSS variable chains slow style recalculation" : undefined,
    });
    
    // Expensive CSS selectors (deep descendant, universal)
    const expensiveSelectors = await countPattern(allTsxFiles, /\*\s*\{|>\s*\*|:has\(|:not\([^)]{20,}\)/);
    results.push({
      category: "CSS & DOM",
      metric: "Files with expensive CSS selectors",
      value: expensiveSelectors.count,
      details: expensiveSelectors.files.slice(0, 10),
      status: expensiveSelectors.count < 3 ? "good" : expensiveSelectors.count < 8 ? "warning" : "needs_attention",
      recommendation: expensiveSelectors.count >= 3 ? "Avoid universal (*) and complex :has/:not selectors - they slow style matching" : undefined,
    });
    
    // ==========================================
    // ANIMATION BEST PRACTICES
    // ==========================================
    
    // GOOD: Animations using cheap properties (transform, opacity)
    const cheapAnimations = await countPattern(allTsxFiles, /transition-(?:transform|opacity)|animate-(?:spin|ping|pulse|bounce)|transition:\s*(?:transform|opacity)/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files using cheap animations (transform/opacity)",
      value: cheapAnimations.count,
      details: cheapAnimations.files.slice(0, 10),
      status: cheapAnimations.count >= 5 ? "good" : "warning",
      recommendation: cheapAnimations.count < 5 ? "Use transform (translate/scale/rotate) and opacity for buttery 60fps animations" : undefined,
    });
    
    // BAD: Animations on expensive properties (width, height, top, left)
    const expensiveLayoutAnims = await countPattern(allTsxFiles, /transition-(?:width|height|spacing)|animate-\[(?:width|height|top|left|right|bottom|margin|padding)/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files animating expensive layout properties",
      value: expensiveLayoutAnims.count,
      details: expensiveLayoutAnims.files.slice(0, 10),
      status: expensiveLayoutAnims.count === 0 ? "good" : expensiveLayoutAnims.count < 3 ? "warning" : "needs_attention",
      recommendation: expensiveLayoutAnims.count > 0 ? "Avoid animating width/height/top/left - use transform: translate/scale instead" : undefined,
    });
    
    // BAD: Animated box-shadow (especially large ones)
    const animatedBoxShadow = await countPattern(allTsxFiles, /transition-shadow|hover:shadow-(?:lg|xl|2xl)|animate-.*shadow/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files with animated box-shadows",
      value: animatedBoxShadow.count,
      details: animatedBoxShadow.files.slice(0, 10),
      status: animatedBoxShadow.count < 5 ? "good" : animatedBoxShadow.count < 15 ? "warning" : "needs_attention",
      recommendation: animatedBoxShadow.count >= 5 ? "Box-shadow animations are expensive - use pseudo-element with opacity transition instead" : undefined,
    });
    
    // BAD: Animated filter blur (very expensive)
    const animatedBlur = await countPattern(allTsxFiles, /transition-(?:filter|blur)|hover:blur-|animate-.*blur|filter.*transition/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files with animated blur effects",
      value: animatedBlur.count,
      details: animatedBlur.files.slice(0, 10),
      status: animatedBlur.count === 0 ? "good" : animatedBlur.count < 3 ? "warning" : "needs_attention",
      recommendation: animatedBlur.count > 0 ? "filter: blur() is expensive to animate - use static blur or opacity transitions" : undefined,
    });
    
    // GOOD: Proper will-change usage (sparingly)
    const willChangeFiles = await countPattern(allTsxFiles, /will-change:\s*(transform|opacity)|willChange:\s*["'](transform|opacity)["']/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files with proper will-change (transform/opacity)",
      value: willChangeFiles.count,
      details: willChangeFiles.files.slice(0, 10),
      status: willChangeFiles.count >= 1 && willChangeFiles.count < 20 ? "good" : willChangeFiles.count >= 20 ? "warning" : "warning",
      recommendation: willChangeFiles.count >= 20 ? "will-change should be used sparingly - only on actively animated elements" : willChangeFiles.count < 1 ? "Add will-change: transform to frequently animated elements for GPU acceleration" : undefined,
    });
    
    // BAD: Overuse of will-change
    const willChangeOveruse = await countPattern(allTsxFiles, /will-change:\s*(auto|all|contents|scroll)/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files with problematic will-change values",
      value: willChangeOveruse.count,
      details: willChangeOveruse.files.slice(0, 10),
      status: willChangeOveruse.count === 0 ? "good" : "needs_attention",
      recommendation: willChangeOveruse.count > 0 ? "Avoid will-change: auto/all/contents - use specific properties like transform or opacity" : undefined,
    });
    
    // Animation duration check (should be 150-250ms for micro-interactions)
    const longAnimations = await countPattern(allTsxFiles, /duration-(?:500|700|1000|\[(?:[5-9]\d{2}|[1-9]\d{3,})ms\])/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files with long animation durations (>400ms)",
      value: longAnimations.count,
      details: longAnimations.files.slice(0, 10),
      status: longAnimations.count < 10 ? "good" : longAnimations.count < 25 ? "warning" : "needs_attention",
      recommendation: longAnimations.count >= 10 ? "Keep micro-interactions short (150-250ms) - long animations feel sluggish" : undefined,
    });
    
    // Consistent easing check (ease-out for entrances, ease-in for exits)
    const inconsistentEasing = await countPattern(allTsxFiles, /ease-linear(?!.*scroll)/);
    results.push({
      category: "Animation Best Practices",
      metric: "Files using linear easing (less natural)",
      value: inconsistentEasing.count,
      details: inconsistentEasing.files.slice(0, 10),
      status: inconsistentEasing.count < 5 ? "good" : "warning",
      recommendation: inconsistentEasing.count >= 5 ? "Use ease-out for entrances and ease-in for exits - linear feels robotic" : undefined,
    });
    
    // Transform-origin issues (missing on scale/rotate animations)
    const scaleRotateAnims = await countPattern(allTsxFiles, /hover:scale-|hover:rotate-|animate-spin/);
    const transformOriginFiles = await countPattern(allTsxFiles, /origin-(?:center|top|bottom|left|right)/);
    results.push({
      category: "Animation Best Practices",
      metric: "Scale/rotate animations with transform-origin",
      value: `${transformOriginFiles.count}/${scaleRotateAnims.count} files`,
      status: transformOriginFiles.count >= scaleRotateAnims.count * 0.5 || scaleRotateAnims.count < 5 ? "good" : "warning",
      recommendation: "Set transform-origin on scale/rotate animations to control the pivot point",
    });
    
    // ==========================================
    // HYDRATION (Prevent click lag & mismatches)
    // ==========================================
    
    // Client components in pages (potential hydration delay)
    const clientPagesCount = useClientPages.count;
    results.push({
      category: "Hydration",
      metric: "Pages with 'use client' (need hydration)",
      value: `${clientPagesCount}/${pageFiles.length}`,
      details: useClientPages.files.slice(0, 10),
      status: clientPagesCount < pageFiles.length * 0.3 ? "good" : clientPagesCount < pageFiles.length * 0.6 ? "warning" : "needs_attention",
      recommendation: clientPagesCount >= pageFiles.length * 0.3 ? "Keep above-the-fold pages as Server Components to avoid hydration delay" : undefined,
    });
    
    // useEffect to "fix" initial UI (bad pattern - causes flash)
    const useEffectUIFix = await countPattern(allTsxFiles, /useEffect\s*\(\s*\(\)\s*=>\s*\{[^}]*set(?:Mounted|Ready|Loaded|Visible|Show|IsClient|HasMounted)\s*\(/);
    results.push({
      category: "Hydration",
      metric: "Files using useEffect to fix initial UI state",
      value: useEffectUIFix.count,
      details: useEffectUIFix.files.slice(0, 10),
      status: useEffectUIFix.count < 5 ? "good" : useEffectUIFix.count < 15 ? "warning" : "needs_attention",
      recommendation: useEffectUIFix.count >= 5 ? "Avoid useEffect to 'fix' initial UI - causes flash/reflow. Use Server Components instead" : undefined,
    });
    
    // typeof window checks (server/client conditional rendering)
    const typeofWindowChecks = await countPattern(allTsxFiles, /typeof\s+window\s*[!=]==?\s*["']undefined["']/);
    results.push({
      category: "Hydration",
      metric: "Files with typeof window checks",
      value: typeofWindowChecks.count,
      details: typeofWindowChecks.files.slice(0, 10),
      status: typeofWindowChecks.count < 10 ? "good" : typeofWindowChecks.count < 25 ? "warning" : "needs_attention",
      recommendation: typeofWindowChecks.count >= 10 ? "typeof window checks can cause hydration mismatches - use dynamic() with ssr:false instead" : undefined,
    });
    
    // isMounted/isClient patterns (hydration workarounds)
    const mountedPatterns = await countPattern(allTsxFiles, /const\s+\[is(?:Mounted|Client|Browser|Ready),\s*set/);
    results.push({
      category: "Hydration",
      metric: "Files with isMounted/isClient state patterns",
      value: mountedPatterns.count,
      details: mountedPatterns.files.slice(0, 10),
      status: mountedPatterns.count < 5 ? "good" : mountedPatterns.count < 15 ? "warning" : "needs_attention",
      recommendation: mountedPatterns.count >= 5 ? "isMounted patterns cause UI flash - extract client-only parts to dynamic() components" : undefined,
    });
    
    // Conditional rendering with Date/Math.random (causes mismatch)
    const randomDateRender = await countPattern(allTsxFiles, /\{[^}]*(?:new Date\(\)|Math\.random\(\)|Date\.now\(\))[^}]*\}/);
    results.push({
      category: "Hydration",
      metric: "Files with Date/random in JSX (hydration mismatch risk)",
      value: randomDateRender.count,
      details: randomDateRender.files.slice(0, 10),
      status: randomDateRender.count < 3 ? "good" : randomDateRender.count < 10 ? "warning" : "needs_attention",
      recommendation: randomDateRender.count >= 3 ? "Date/random in JSX causes server/client mismatch - use useEffect or suppressHydrationWarning" : undefined,
    });
    
    // Browser APIs used directly in render (causes hydration errors)
    const browserAPIsInRender = await countPattern(allTsxFiles, /(?<!useEffect[^}]*)\b(localStorage|sessionStorage|navigator\.|document\.|window\.location)(?![^{]*useEffect)/);
    results.push({
      category: "Hydration",
      metric: "Files using browser APIs outside useEffect",
      value: browserAPIsInRender.count,
      details: browserAPIsInRender.files.slice(0, 10),
      status: browserAPIsInRender.count < 5 ? "good" : browserAPIsInRender.count < 15 ? "warning" : "needs_attention",
      recommendation: browserAPIsInRender.count >= 5 ? "Browser APIs (localStorage, navigator) in render cause hydration errors - wrap in useEffect" : undefined,
    });
    
    // Suspense boundaries (good for streaming, prevents blocking)
    const suspenseInPages = await countPattern(pageFiles, /<Suspense/);
    results.push({
      category: "Hydration",
      metric: "Pages using Suspense boundaries",
      value: `${suspenseInPages.count}/${pageFiles.length}`,
      details: suspenseInPages.files.slice(0, 10),
      status: suspenseInPages.count >= pageFiles.length * 0.2 ? "good" : suspenseInPages.count >= 1 ? "warning" : "needs_attention",
      recommendation: suspenseInPages.count < pageFiles.length * 0.2 ? "Wrap async content in Suspense to stream HTML and prevent blocking hydration" : undefined,
    });
    
    // Heavy client components above the fold (delays interactivity)
    const heavyClientComponents = await countPattern(allTsxFiles, /"use client"[\s\S]{0,200}import[\s\S]{0,500}(Chart|Map|Editor|Calendar|DataTable|Virtualized)/);
    results.push({
      category: "Hydration",
      metric: "Client components importing heavy libraries",
      value: heavyClientComponents.count,
      details: heavyClientComponents.files.slice(0, 10),
      status: heavyClientComponents.count < 5 ? "good" : heavyClientComponents.count < 15 ? "warning" : "needs_attention",
      recommendation: heavyClientComponents.count >= 5 ? "Heavy client components delay hydration - use dynamic() with loading skeleton" : undefined,
    });
    
    // Click handlers on server-rendered buttons (need client wrapper)
    const onClickInServerPages = await countPattern(pageFiles, /onClick\s*=(?![\s\S]*"use client")/);
    results.push({
      category: "Hydration",
      metric: "Server pages with onClick handlers",
      value: onClickInServerPages.count,
      details: onClickInServerPages.files.slice(0, 10),
      status: onClickInServerPages.count === 0 ? "good" : "warning",
      recommendation: onClickInServerPages.count > 0 ? "onClick in server pages won't work until hydration - extract interactive parts to client components" : undefined,
    });
    
    // ==========================================
    // BUILD OPTIMIZATION
    // ==========================================
    
    // Code splitting - dynamic imports in pages
    const dynamicInPages = await countPattern(pageFiles, /dynamic\s*\(\s*\(\)\s*=>/);
    results.push({
      category: "Build Optimization",
      metric: "Pages using code splitting (dynamic imports)",
      value: `${dynamicInPages.count}/${pageFiles.length}`,
      details: dynamicInPages.files.slice(0, 10),
      status: dynamicInPages.count >= pageFiles.length * 0.2 ? "good" : dynamicInPages.count >= 1 ? "warning" : "needs_attention",
      recommendation: dynamicInPages.count < pageFiles.length * 0.2 ? "Use dynamic() for heavy components (charts, editors, maps) to reduce initial bundle" : undefined,
    });
    
    // Barrel file imports (can prevent tree-shaking)
    const barrelImports = await countPattern(allTsxFiles, /from\s*["']\.\.?\/(?:components|lib|utils)["']/);
    results.push({
      category: "Build Optimization",
      metric: "Files importing from barrel files (index exports)",
      value: barrelImports.count,
      details: barrelImports.files.slice(0, 15),
      status: barrelImports.count < 30 ? "good" : barrelImports.count < 60 ? "warning" : "needs_attention",
      recommendation: barrelImports.count >= 30 ? "Import directly from specific files to improve tree-shaking" : undefined,
    });
    
    // Check for duplicate package patterns
    const axiosAndFetch = await countPattern(allTsxFiles, /from\s*["']axios["']/);
    const hasFetch = await countPattern(allTsxFiles, /fetch\s*\(/);
    if (axiosAndFetch.count > 0 && hasFetch.count > 0) {
      results.push({
        category: "Build Optimization",
        metric: "Potential duplicate HTTP libraries (axios + fetch)",
        value: "Both detected",
        details: [...axiosAndFetch.files.slice(0, 5), ...hasFetch.files.slice(0, 5)],
        status: "warning",
        recommendation: "Consider standardizing on one HTTP library to reduce bundle size",
      });
    }
    
    // Server-only code leaking to client
    const serverOnlyInClient = await countPattern(allTsxFiles, /"use client"[\s\S]{0,500}(process\.env\.[A-Z_]+(?!NEXT_PUBLIC)|import.*from\s*["']server-only["'])/);
    results.push({
      category: "Build Optimization",
      metric: "Client components potentially using server-only code",
      value: serverOnlyInClient.count,
      details: serverOnlyInClient.files.slice(0, 10),
      status: serverOnlyInClient.count === 0 ? "good" : "needs_attention",
      recommendation: serverOnlyInClient.count > 0 ? "Server-only env vars in client components may expose secrets or cause build errors" : undefined,
    });
    
    // Large JSON imports
    const jsonImports = await countPattern(allTsxFiles, /import\s+\w+\s+from\s*["'][^"']+\.json["']/);
    results.push({
      category: "Build Optimization",
      metric: "Files with static JSON imports",
      value: jsonImports.count,
      details: jsonImports.files.slice(0, 10),
      status: jsonImports.count < 10 ? "good" : jsonImports.count < 20 ? "warning" : "needs_attention",
      recommendation: jsonImports.count >= 10 ? "Consider loading large JSON dynamically or from an API to reduce bundle size" : undefined,
    });
    
    // ==========================================
    // CORE WEB VITALS MONITORING
    // ==========================================
    
    // LCP optimization - hero images with priority
    const lcpOptimizedHeroes = await countPattern(allTsxFiles, /<Image[^>]*priority[^>]*(?:hero|banner|main|featured|cover)/i);
    results.push({
      category: "Core Web Vitals",
      metric: "Hero images with priority prop (LCP)",
      value: lcpOptimizedHeroes.count,
      details: lcpOptimizedHeroes.files.slice(0, 10),
      status: lcpOptimizedHeroes.count >= 1 ? "good" : "warning",
      recommendation: lcpOptimizedHeroes.count < 1 ? "Add priority prop to hero/main images to improve LCP" : undefined,
    });
    
    // CLS prevention - image placeholders
    const imagePlaceholders = await countPattern(allTsxFiles, /placeholder\s*=\s*["'](blur|empty)["']|aspect-ratio|aspectRatio/);
    results.push({
      category: "Core Web Vitals",
      metric: "Files with image placeholders/aspect-ratio (CLS)",
      value: imagePlaceholders.count,
      details: imagePlaceholders.files.slice(0, 10),
      status: imagePlaceholders.count >= 5 ? "good" : imagePlaceholders.count >= 1 ? "warning" : "needs_attention",
      recommendation: imagePlaceholders.count < 5 ? "Use placeholder='blur' or aspect-ratio to prevent layout shift" : undefined,
    });
    
    // Skeleton loaders (perceived performance)
    const skeletonLoaders = await countPattern(allTsxFiles, /Skeleton|skeleton|animate-pulse.*(?:bg-|rounded)/);
    results.push({
      category: "Core Web Vitals",
      metric: "Files with skeleton loaders",
      value: skeletonLoaders.count,
      details: skeletonLoaders.files.slice(0, 10),
      status: skeletonLoaders.count >= 5 ? "good" : skeletonLoaders.count >= 1 ? "warning" : "needs_attention",
      recommendation: skeletonLoaders.count < 5 ? "Add skeleton loaders for async content to improve perceived performance" : undefined,
    });
    
    // INP - heavy click handlers
    const heavyClickHandlers = await countPattern(allTsxFiles, /onClick\s*=\s*\{[^}]*(?:await|fetch|\.then|setTimeout|setInterval)[^}]*\}/);
    results.push({
      category: "Core Web Vitals",
      metric: "Files with potentially slow onClick handlers (INP)",
      value: heavyClickHandlers.count,
      details: heavyClickHandlers.files.slice(0, 10),
      status: heavyClickHandlers.count < 10 ? "good" : heavyClickHandlers.count < 25 ? "warning" : "needs_attention",
      recommendation: heavyClickHandlers.count >= 10 ? "Defer heavy work in onClick handlers using startTransition or setTimeout" : undefined,
    });
    
    // Dynamic content without size hints (causes CLS)
    const dynamicContentNoCLS = await countPattern(allTsxFiles, /\{[^}]*&&[^}]*<(?!Skeleton|div[^>]*min-h|div[^>]*h-)/);
    results.push({
      category: "Core Web Vitals",
      metric: "Conditional content without size hints",
      value: dynamicContentNoCLS.count,
      details: dynamicContentNoCLS.files.slice(0, 10),
      status: dynamicContentNoCLS.count < 15 ? "good" : dynamicContentNoCLS.count < 30 ? "warning" : "needs_attention",
      recommendation: dynamicContentNoCLS.count >= 15 ? "Reserve space for conditional content with min-height to prevent CLS" : undefined,
    });
    
    // Font loading causing CLS
    const fontFaceDeclarations = await countPattern(allTsxFiles, /@font-face|next\/font/);
    results.push({
      category: "Core Web Vitals",
      metric: "Files using next/font or @font-face",
      value: fontFaceDeclarations.count,
      details: fontFaceDeclarations.files.slice(0, 10),
      status: fontFaceDeclarations.count >= 1 ? "good" : "warning",
      recommendation: fontFaceDeclarations.count < 1 ? "Use next/font for automatic font optimization and CLS prevention" : undefined,
    });
    
    // ==========================================
    // DATABASE & API PERFORMANCE
    // ==========================================
    
    // N+1 query patterns (fetching in loops)
    const nPlusOnePatterns = await countPattern(allTsxFiles, /\.map\([^)]*=>[^}]*(?:await\s+(?:db|prisma|fetch)|\.findOne|\.findUnique|\.get\()/);
    results.push({
      category: "Database & API",
      metric: "Files with potential N+1 query patterns",
      value: nPlusOnePatterns.count,
      details: nPlusOnePatterns.files.slice(0, 10),
      status: nPlusOnePatterns.count === 0 ? "good" : nPlusOnePatterns.count < 5 ? "warning" : "needs_attention",
      recommendation: nPlusOnePatterns.count > 0 ? "Batch queries instead of fetching in loops - use findMany with IN clause" : undefined,
    });
    
    // Missing pagination
    const unpaginatedQueries = await countPattern(allTsxFiles, /\.findMany\s*\(\s*\{(?![^}]*(?:take|limit|skip|offset|cursor))/);
    results.push({
      category: "Database & API",
      metric: "Files with unpaginated findMany queries",
      value: unpaginatedQueries.count,
      details: unpaginatedQueries.files.slice(0, 10),
      status: unpaginatedQueries.count < 3 ? "good" : unpaginatedQueries.count < 10 ? "warning" : "needs_attention",
      recommendation: unpaginatedQueries.count >= 3 ? "Add pagination (take/skip or cursor) to findMany queries to limit result size" : undefined,
    });
    
    // API response time patterns (slow operations)
    const slowAPIPatterns = await countPattern(apiRouteFiles, /for\s*\([^)]*\)[^}]*await|\.forEach[^}]*await|Promise\.all\([^)]*\.map/);
    results.push({
      category: "Database & API",
      metric: "API routes with sequential async in loops",
      value: slowAPIPatterns.count,
      details: slowAPIPatterns.files.slice(0, 10),
      status: slowAPIPatterns.count < 3 ? "good" : slowAPIPatterns.count < 8 ? "warning" : "needs_attention",
      recommendation: slowAPIPatterns.count >= 3 ? "Use Promise.all for parallel async operations instead of sequential loops" : undefined,
    });
    
    // Missing error handling in API routes
    const apiWithoutTryCatch = await countPattern(apiRouteFiles, /export\s+async\s+function\s+(?:GET|POST|PUT|DELETE|PATCH)(?![^}]*try\s*\{)/);
    results.push({
      category: "Database & API",
      metric: "API routes without try-catch error handling",
      value: apiWithoutTryCatch.count,
      details: apiWithoutTryCatch.files.slice(0, 10),
      status: apiWithoutTryCatch.count < 5 ? "good" : apiWithoutTryCatch.count < 15 ? "warning" : "needs_attention",
      recommendation: apiWithoutTryCatch.count >= 5 ? "Wrap API route handlers in try-catch to prevent unhandled errors" : undefined,
    });
    
    // Database connection pooling check
    const dbConnectionPatterns = await countPattern(allTsxFiles, /new\s+(?:Pool|Client|PrismaClient|drizzle)\s*\(/);
    results.push({
      category: "Database & API",
      metric: "Files creating new database connections",
      value: dbConnectionPatterns.count,
      details: dbConnectionPatterns.files.slice(0, 10),
      status: dbConnectionPatterns.count < 3 ? "good" : "warning",
      recommendation: dbConnectionPatterns.count >= 3 ? "Use a single shared database connection instance to enable pooling" : undefined,
    });
    
    // ==========================================
    // MEMORY MANAGEMENT
    // ==========================================
    
    // Event listener cleanup in useEffect
    const eventListenersWithoutCleanup = await countPattern(allTsxFiles, /useEffect\([^}]*addEventListener(?![^}]*removeEventListener)[^}]*\}/);
    results.push({
      category: "Memory Management",
      metric: "Files with event listeners missing cleanup",
      value: eventListenersWithoutCleanup.count,
      details: eventListenersWithoutCleanup.files.slice(0, 10),
      status: eventListenersWithoutCleanup.count === 0 ? "good" : eventListenersWithoutCleanup.count < 5 ? "warning" : "needs_attention",
      recommendation: eventListenersWithoutCleanup.count > 0 ? "Return cleanup function from useEffect to removeEventListener" : undefined,
    });
    
    // Subscription cleanup (WebSocket, intervals)
    const subscriptionsWithoutCleanup = await countPattern(allTsxFiles, /useEffect\([^}]*(?:setInterval|subscribe|WebSocket|EventSource)(?![^}]*(?:clearInterval|unsubscribe|\.close\(\)|cleanup))[^}]*\}/);
    results.push({
      category: "Memory Management",
      metric: "Files with subscriptions missing cleanup",
      value: subscriptionsWithoutCleanup.count,
      details: subscriptionsWithoutCleanup.files.slice(0, 10),
      status: subscriptionsWithoutCleanup.count === 0 ? "good" : subscriptionsWithoutCleanup.count < 3 ? "warning" : "needs_attention",
      recommendation: subscriptionsWithoutCleanup.count > 0 ? "Clean up intervals, WebSockets, and subscriptions in useEffect return" : undefined,
    });
    
    // Large state objects that could cause memory issues
    const largeStateObjects = await countPattern(allTsxFiles, /useState\s*<[^>]*\[\][^>]*>\s*\(\s*\[\s*\]|useState\s*\(\s*\[\s*\]\s*\)/);
    results.push({
      category: "Memory Management",
      metric: "Files with array state (potential memory growth)",
      value: largeStateObjects.count,
      details: largeStateObjects.files.slice(0, 15),
      status: largeStateObjects.count < 20 ? "good" : largeStateObjects.count < 40 ? "warning" : "needs_attention",
      recommendation: largeStateObjects.count >= 20 ? "Consider limiting array state size or using virtualization for large lists" : undefined,
    });
    
    // Refs not being cleaned up
    const refsWithCleanup = await countPattern(allTsxFiles, /useRef[^;]*;[\s\S]*?useEffect[\s\S]*?\.current\s*=\s*null/);
    const allRefs = await countPattern(allTsxFiles, /useRef\s*[<(]/);
    results.push({
      category: "Memory Management",
      metric: "Refs with proper cleanup",
      value: `${refsWithCleanup.count}/${allRefs.count}`,
      details: allRefs.files.slice(0, 10),
      status: allRefs.count < 10 || refsWithCleanup.count >= allRefs.count * 0.3 ? "good" : "warning",
      recommendation: "Set ref.current = null in useEffect cleanup to prevent memory leaks",
    });
    
    // AbortController for fetch cleanup
    const abortControllerUsage = await countPattern(allTsxFiles, /AbortController|signal:\s*(?:controller|abort)/);
    const fetchInUseEffect = await countPattern(allTsxFiles, /useEffect[^}]*fetch\s*\(/);
    results.push({
      category: "Memory Management",
      metric: "Files using AbortController for fetch cleanup",
      value: `${abortControllerUsage.count}/${fetchInUseEffect.count}`,
      details: abortControllerUsage.files.slice(0, 10),
      status: fetchInUseEffect.count === 0 || abortControllerUsage.count >= fetchInUseEffect.count * 0.5 ? "good" : "warning",
      recommendation: "Use AbortController to cancel pending fetches when component unmounts",
    });
    
    // ==========================================
    // LIST VIRTUALIZATION
    // ==========================================
    
    // Using react-window or react-virtualized
    const virtualizedImports = await countPattern(allTsxFiles, /from\s*["']react-(?:window|virtualized|virtuoso)["']|FixedSizeList|VariableSizeList|VirtualizedList/);
    results.push({
      category: "List Virtualization",
      metric: "Files using virtualization libraries",
      value: virtualizedImports.count,
      details: virtualizedImports.files.slice(0, 10),
      status: virtualizedImports.count >= 1 ? "good" : "warning",
      recommendation: virtualizedImports.count < 1 ? "Use react-window for lists with 50+ items to improve scroll performance" : undefined,
    });
    
    // Large static arrays in render
    const largeMapOperations = await countPattern(allTsxFiles, /\.map\([^)]*\)(?:[\s\S]*?\.map\([^)]*\)){2,}/);
    results.push({
      category: "List Virtualization",
      metric: "Files with 3+ chained .map() operations",
      value: largeMapOperations.count,
      details: largeMapOperations.files.slice(0, 10),
      status: largeMapOperations.count < 3 ? "good" : largeMapOperations.count < 8 ? "warning" : "needs_attention",
      recommendation: largeMapOperations.count >= 3 ? "Chained .map() creates many DOM nodes - consider virtualization or flattening" : undefined,
    });
    
    // Grid/list components without virtualization
    const unvirtualizedGrids = await countPattern(allTsxFiles, /(?:grid|flex)[^>]*>\s*\{[^}]*\.map\([^)]*=>/);
    results.push({
      category: "List Virtualization",
      metric: "Files with grid/list .map() rendering",
      value: unvirtualizedGrids.count,
      details: unvirtualizedGrids.files.slice(0, 15),
      status: unvirtualizedGrids.count < 15 ? "good" : unvirtualizedGrids.count < 30 ? "warning" : "needs_attention",
      recommendation: unvirtualizedGrids.count >= 15 ? "Consider virtualizing large grids (50+ items) with react-window" : undefined,
    });
    
    // InfiniteScroll or pagination patterns
    const infiniteScrollPatterns = await countPattern(allTsxFiles, /InfiniteScroll|useInfiniteQuery|loadMore|fetchNextPage|hasNextPage/);
    results.push({
      category: "List Virtualization",
      metric: "Files with infinite scroll/pagination",
      value: infiniteScrollPatterns.count,
      details: infiniteScrollPatterns.files.slice(0, 10),
      status: infiniteScrollPatterns.count >= 1 ? "good" : "warning",
      recommendation: infiniteScrollPatterns.count < 1 ? "Implement pagination or infinite scroll for large data sets" : undefined,
    });
    
    // ==========================================
    // FONT OPTIMIZATION
    // ==========================================
    
    // Using next/font (automatic optimization)
    const nextFontUsage = await countPattern(allTsxFiles, /from\s*["']next\/font\/(?:google|local)["']|import\s*\{[^}]*\}\s*from\s*["']next\/font/);
    results.push({
      category: "Font Optimization",
      metric: "Files using next/font",
      value: nextFontUsage.count,
      details: nextFontUsage.files.slice(0, 10),
      status: nextFontUsage.count >= 1 ? "good" : "needs_attention",
      recommendation: nextFontUsage.count < 1 ? "Use next/font for automatic font optimization, subsetting, and CLS prevention" : undefined,
    });
    
    // Multiple font weights (bloats bundle)
    const multipleFontWeights = await countPattern(allTsxFiles, /weight:\s*\[[^\]]*,\s*[^\]]*,\s*[^\]]*\]|font-(?:light|normal|medium|semibold|bold)[^"']*font-(?:light|normal|medium|semibold|bold)/);
    results.push({
      category: "Font Optimization",
      metric: "Files with 3+ font weights",
      value: multipleFontWeights.count,
      details: multipleFontWeights.files.slice(0, 10),
      status: multipleFontWeights.count < 3 ? "good" : multipleFontWeights.count < 8 ? "warning" : "needs_attention",
      recommendation: multipleFontWeights.count >= 3 ? "Limit to 2-3 font weights to reduce font file size" : undefined,
    });
    
    // External font CDN (Google Fonts direct - slower)
    const externalFontCDN = await countPattern(allTsxFiles, /fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net/);
    results.push({
      category: "Font Optimization",
      metric: "Files loading fonts from external CDN",
      value: externalFontCDN.count,
      details: externalFontCDN.files.slice(0, 10),
      status: externalFontCDN.count === 0 ? "good" : externalFontCDN.count < 3 ? "warning" : "needs_attention",
      recommendation: externalFontCDN.count > 0 ? "Replace external font CDN with next/font for faster loading and privacy" : undefined,
    });
    
    // Variable fonts usage (good - single file, multiple weights)
    const variableFonts = await countPattern(allTsxFiles, /variable:\s*["'][^"']+["']|font-variation-settings|wght\s*\d+\s*\d+/);
    results.push({
      category: "Font Optimization",
      metric: "Files using variable fonts",
      value: variableFonts.count,
      details: variableFonts.files.slice(0, 10),
      status: variableFonts.count >= 1 ? "good" : "warning",
      recommendation: variableFonts.count < 1 ? "Use variable fonts to get multiple weights from a single font file" : undefined,
    });
    
    // ==========================================
    // CRITICAL PATH OPTIMIZATION
    // ==========================================
    
    // Preload hints for critical resources
    const preloadHints = await countPattern(allTsxFiles, /rel\s*=\s*["']preload["']|<link[^>]*as\s*=\s*["'](?:font|image|script)["']/);
    results.push({
      category: "Critical Path",
      metric: "Files with preload hints",
      value: preloadHints.count,
      details: preloadHints.files.slice(0, 10),
      status: preloadHints.count >= 1 ? "good" : "warning",
      recommendation: preloadHints.count < 1 ? "Add preload hints for critical fonts and hero images" : undefined,
    });
    
    // Critical CSS inlining
    const criticalCSS = await countPattern(allTsxFiles, /<style[^>]*(?:jsx|critical)[^>]*>|dangerouslySetInnerHTML[^}]*<style/);
    results.push({
      category: "Critical Path",
      metric: "Files with inline critical CSS",
      value: criticalCSS.count,
      details: criticalCSS.files.slice(0, 10),
      status: criticalCSS.count >= 1 ? "good" : "warning",
      recommendation: "Consider inlining critical above-the-fold CSS to eliminate render-blocking",
    });
    
    // Async/defer on scripts
    const asyncDeferScripts = await countPattern(allTsxFiles, /<script[^>]*(?:async|defer)[^>]*>/);
    const allScriptTags = await countPattern(allTsxFiles, /<script[^>]*src\s*=/);
    results.push({
      category: "Critical Path",
      metric: "Scripts with async/defer",
      value: `${asyncDeferScripts.count}/${allScriptTags.count}`,
      details: asyncDeferScripts.files.slice(0, 10),
      status: allScriptTags.count === 0 || asyncDeferScripts.count >= allScriptTags.count * 0.8 ? "good" : "warning",
      recommendation: "Add async or defer to script tags to prevent render blocking",
    });
    
    // Loading state above the fold
    const aboveFoldLoading = await countPattern(allTsxFiles, /(?:isLoading|isPending|loading)\s*\?\s*<(?:Skeleton|div[^>]*animate-pulse)/);
    results.push({
      category: "Critical Path",
      metric: "Files with skeleton loading states",
      value: aboveFoldLoading.count,
      details: aboveFoldLoading.files.slice(0, 10),
      status: aboveFoldLoading.count >= 5 ? "good" : aboveFoldLoading.count >= 1 ? "warning" : "needs_attention",
      recommendation: aboveFoldLoading.count < 5 ? "Show skeleton loaders while content loads for better perceived performance" : undefined,
    });
    
    // Route-based code splitting
    const routeCodeSplitting = await countPattern(allTsxFiles, /dynamic\s*\(\s*\(\)\s*=>\s*import\s*\(/);
    results.push({
      category: "Critical Path",
      metric: "Files with dynamic imports (code splitting)",
      value: routeCodeSplitting.count,
      details: routeCodeSplitting.files.slice(0, 10),
      status: routeCodeSplitting.count >= 5 ? "good" : routeCodeSplitting.count >= 1 ? "warning" : "needs_attention",
      recommendation: routeCodeSplitting.count < 5 ? "Use dynamic() for heavy components to reduce initial bundle size" : undefined,
    });
    
    // ==========================================
    // CACHING LAYERS
    // ==========================================
    
    // React Query/SWR caching
    const queryCache = await countPattern(allTsxFiles, /useQuery|useSWR|QueryClient|queryClient\.setQueryData/);
    results.push({
      category: "Caching Layers",
      metric: "Files using React Query/SWR caching",
      value: queryCache.count,
      details: queryCache.files.slice(0, 10),
      status: queryCache.count >= 5 ? "good" : queryCache.count >= 1 ? "warning" : "needs_attention",
      recommendation: queryCache.count < 5 ? "Use React Query or SWR for automatic client-side caching and revalidation" : undefined,
    });
    
    // Stale time configuration
    const staleTimeConfig = await countPattern(allTsxFiles, /staleTime|cacheTime|gcTime|refetchInterval/);
    results.push({
      category: "Caching Layers",
      metric: "Files with cache timing configuration",
      value: staleTimeConfig.count,
      details: staleTimeConfig.files.slice(0, 10),
      status: staleTimeConfig.count >= 3 ? "good" : staleTimeConfig.count >= 1 ? "warning" : "needs_attention",
      recommendation: staleTimeConfig.count < 3 ? "Configure staleTime/gcTime for frequently accessed data to reduce API calls" : undefined,
    });
    
    // Server-side caching (revalidate, cache)
    const serverCaching = await countPattern(allTsxFiles, /revalidate\s*[:=]|export\s+const\s+revalidate|cache\s*\(\s*async|unstable_cache/);
    results.push({
      category: "Caching Layers",
      metric: "Files with server-side caching",
      value: serverCaching.count,
      details: serverCaching.files.slice(0, 10),
      status: serverCaching.count >= 3 ? "good" : serverCaching.count >= 1 ? "warning" : "needs_attention",
      recommendation: serverCaching.count < 3 ? "Use revalidate or cache() for server-side caching of expensive operations" : undefined,
    });
    
    // LocalStorage/SessionStorage caching
    const browserCaching = await countPattern(allTsxFiles, /localStorage\.(?:get|set)Item|sessionStorage\.(?:get|set)Item/);
    results.push({
      category: "Caching Layers",
      metric: "Files using browser storage caching",
      value: browserCaching.count,
      details: browserCaching.files.slice(0, 10),
      status: browserCaching.count >= 1 ? "good" : "warning",
      recommendation: browserCaching.count < 1 ? "Consider caching user preferences and recently viewed items in localStorage" : undefined,
    });
    
    // In-memory caching (node-cache, Map)
    const inMemoryCache = await countPattern(allTsxFiles, /new\s+(?:Map|NodeCache|LRUCache)|\.cache\s*=|createCache/);
    results.push({
      category: "Caching Layers",
      metric: "Files with in-memory caching",
      value: inMemoryCache.count,
      details: inMemoryCache.files.slice(0, 10),
      status: inMemoryCache.count >= 1 ? "good" : "warning",
      recommendation: inMemoryCache.count < 1 ? "Use in-memory caching for hot data like vehicle counts and popular searches" : undefined,
    });
    
    // Summary stats
    const summary = {
      totalFiles: allTsxFiles.length,
      totalPages: pageFiles.length,
      serverComponentPages,
      clientPages: useClientPages.count,
      serverComponentPercent,
      dynamicImportsCount: dynamicImports.count,
      legacyImportsCount: legacyImports.count,
    };
    
    const timestamp = new Date().toISOString();
    const auditPayload = { results, summary, timestamp };
    
    // Save audit results to database for persistence across browser contexts
    try {
      await db.insert(systemAuditCache)
        .values({
          id: "latest",
          results: results,
          summary: summary,
          runAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: systemAuditCache.id,
          set: {
            results: results,
            summary: summary,
            runAt: new Date(),
            updatedAt: new Date(),
          },
        });
    } catch (saveError) {
      console.error("Failed to save audit to database:", saveError);
      // Continue even if save fails
    }
    
    return NextResponse.json(auditPayload);
  } catch (error) {
    console.error("Audit error:", error);
    return NextResponse.json({ error: "Failed to run audit" }, { status: 500 });
  }
}
