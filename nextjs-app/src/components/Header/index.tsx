"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { signOut } from "next-auth/react";
import { Menu, MapPin, Heart, Phone, HelpCircle, Sparkles, Globe, MessageCircle, Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser } from "@/hooks/use-user";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import logoUrl from "@assets/2024newlogo@2x_1761498247150.png";
import { useLocation } from "@/contexts/location-context";
import ZipCodeModal from "@/components/ZipCodeModal";
import { DesktopNavigation } from "./DesktopNavigation";
import { MobileMenu } from "./MobileMenu";
import { AuthSheet } from "./AuthSheet";
import { UserMenu } from "./UserMenu";
import { WelcomeModal } from "@/components/WelcomeModal";

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const { user, isLoading } = useUser();
  const { toast } = useToast();
  const [showZipCodeModal, setShowZipCodeModal] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [welcomeEmail, setWelcomeEmail] = useState("");
  const [mounted, setMounted] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState<'en' | 'es' | 'fr'>('en');
  
  const languages = [
    { code: 'en', label: 'English', flag: '🇺🇸' },
    { code: 'es', label: 'Español', flag: '🇪🇸' },
    { code: 'fr', label: 'Français', flag: '🇫🇷' },
  ] as const;
  
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleOpenAuthSheet = (event: Event) => {
      const customEvent = event as CustomEvent<{ mode?: 'login' | 'signup' }>;
      setAuthMode(customEvent.detail?.mode || 'signup');
      setAuthSheetOpen(true);
    };

    window.addEventListener('open-auth-sheet', handleOpenAuthSheet);
    return () => {
      window.removeEventListener('open-auth-sheet', handleOpenAuthSheet);
    };
  }, []);

  // Location data from context - updated instantly by ZipCodeModal
  const { displayText: locationDisplayText } = useLocation();
  
  const { data: savedVehicles = [] } = useQuery<any[]>({
    queryKey: ["/api/account/saved-vehicles"],
    enabled: !!user,
  });
  
  const hasSavedVehicles = savedVehicles.length > 0;
  
  const isHomePage = pathname === '/' || pathname === '/categories';
  const currentVertical = (pathname || '').split('/')[1] || 'rv';

  const loginMutation = useMutation({
    mutationFn: async (data: { username: string; password: string }) => {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: data.username,
          password: data.password,
        }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Invalid credentials");
      }
      
      const result = await response.json();
      
      if (result.token) {
        localStorage.setItem('auth-token', result.token);
      }
      
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setAuthSheetOpen(false);
      toast({
        title: "Success",
        description: "Logged in successfully!",
      });
      window.location.reload();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Invalid credentials. Please try again.",
        variant: "destructive",
      });
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (data: { password: string; email: string }) => {
      return await apiRequest("POST", "/api/auth/register", data);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setAuthSheetOpen(false);
      setWelcomeEmail(variables.email);
      setShowWelcomeModal(true);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create account. Email may already be registered.",
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      localStorage.removeItem('auth-token');
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      await signOut({ redirect: false });
    },
    onSuccess: () => {
      queryClient.clear();
      window.location.href = "/";
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to logout. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ username: loginUsername, password: loginPassword });
  };

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    signupMutation.mutate({ 
      password: signupPassword,
      email: signupEmail
    });
  };

  useEffect(() => {
    if (!authSheetOpen) {
      setLoginUsername("");
      setLoginPassword("");
      setSignupPassword("");
      setSignupEmail("");
    }
  }, [authSheetOpen]);

  const displayLocation = () => {
    return locationDisplayText;
  };

  return (
    <>
      <div className="fixed top-0 left-0 right-0 z-50 h-1" style={{ background: 'linear-gradient(90deg, hsl(206, 80%, 45%) 0%, hsl(206, 80%, 35%) 100%)' }} />
      <header className="fixed top-1 left-0 right-0 z-50 w-full bg-background pt-[env(safe-area-inset-top)]">
        {/* Top Utility Bar - Hidden on mobile */}
        <div className="hidden lg:block border-b border-border/50" style={{ background: 'linear-gradient(180deg, hsl(206, 60%, 97%) 0%, hsl(206, 40%, 95%) 100%)' }}>
          <div className="mx-auto px-4 md:px-8 flex items-center justify-between h-9" style={{ maxWidth: '1800px' }}>
            {/* Left side - Vertical Links */}
            <nav className="flex items-center gap-0.5">
              {[
                { key: 'rv', label: 'RVs', href: '/rv' },
                { key: 'boat', label: 'Boats', href: '/boat' },
                { key: 'auto', label: 'Autos', href: '/auto' },
                { key: 'cycle', label: 'Motorcycles', href: '/cycle' },
                { key: 'atv', label: 'ATVs', href: '/atv' },
                { key: 'snowmobile', label: 'Snowmobiles', href: '/snowmobile' },
              ].map((v) => (
                <a 
                  key={v.key}
                  href={v.href} 
                  className={`text-xs font-medium px-3 py-1 rounded-full transition-colors ${
                    currentVertical === v.key 
                      ? 'bg-primary text-white hover:bg-primary/90' 
                      : 'text-muted-foreground hover:text-primary hover:bg-primary/10'
                  }`}
                  data-testid={`link-top-${v.key}`}
                >
                  {v.label}
                </a>
              ))}
            </nav>
            
            {/* Right side - Location, Saved, Help, Sign In */}
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowZipCodeModal(true)}
                className="flex items-center gap-1.5 h-auto py-1 px-2 text-xs text-muted-foreground hover:text-foreground transition-colors no-default-hover-elevate no-default-active-elevate"
                data-testid="button-utility-location"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span suppressHydrationWarning className="inline-block">{displayLocation() || "..."}</span>
              </Button>
              
              <span className="text-border">|</span>
              
              <a
                href="/saved"
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                data-testid="button-utility-favorites"
              >
                <Heart className={`w-3.5 h-3.5 ${hasSavedVehicles ? 'fill-red-500 text-red-500' : ''}`} />
                <span className={hasSavedVehicles ? 'text-red-500' : ''}>
                  Saved{hasSavedVehicles ? ` (${savedVehicles.length})` : ''}
                </span>
              </a>
              
              <span className="text-border">|</span>
              
              <a 
                href="/help" 
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                data-testid="link-help"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Help</span>
              </a>
              
              <span className="text-border">|</span>
              
              <UserMenu
                user={user}
                isLoading={isLoading}
                hasSavedVehicles={hasSavedVehicles}
                onOpenAuth={() => {
                  setAuthMode('login');
                  setAuthSheetOpen(true);
                }}
                onLogout={() => logoutMutation.mutate()}
                isLoggingOut={logoutMutation.isPending}
                compact={true}
              />
            </div>
          </div>
        </div>
        
        {/* Main Navigation Bar */}
        <div className="bg-background" style={{ borderBottom: '1px solid #e8ecef' }}>
          <div className="mx-auto px-4 md:px-8" style={{ maxWidth: '1800px' }}>
            <div className="flex items-center justify-between h-14 gap-4">
              <div className="flex items-center gap-4 xl:gap-10" style={{ contain: 'layout' }}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(true)}
                  data-testid="button-mobile-menu"
                  className="xl:hidden h-9 w-9"
                >
                  <Menu className="w-6 h-6" />
                </Button>
                <a href="/" className="flex items-center" data-testid="link-home">
                  <Image 
                    src={logoUrl} 
                    alt="Searchshop" 
                    width={160}
                    height={20}
                    priority
                    style={{ height: "auto" }}
                    className="h-[1.2rem] w-[160px] max-w-[160px] object-contain" 
                  />
                </a>
                <DesktopNavigation 
                  isHomePage={isHomePage}
                  currentVertical={currentVertical}
                  pathname={pathname || ''}
                />
              </div>
              
              {/* Mobile/Tablet utility icons - shown when utility bar is hidden */}
              <div className="flex xl:hidden items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowZipCodeModal(true)}
                  className="h-9 w-9"
                  data-testid="button-header-location"
                >
                  <MapPin className="w-5 h-5" />
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    window.location.href = "/saved";
                  }}
                  className="relative flex items-center gap-1.5 px-2"
                  data-testid="button-favorites"
                >
                  <Heart 
                    className={`w-5 h-5 ${hasSavedVehicles ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`}
                  />
                  {hasSavedVehicles && (
                    <span 
                      className="text-sm font-semibold text-red-500"
                      data-testid="badge-saved-count"
                    >
                      {savedVehicles.length}
                    </span>
                  )}
                </Button>

                <UserMenu
                  user={user}
                  isLoading={isLoading}
                  hasSavedVehicles={hasSavedVehicles}
                  onOpenAuth={() => {
                    setAuthMode('login');
                    setAuthSheetOpen(true);
                  }}
                  onLogout={() => logoutMutation.mutate()}
                  isLoggingOut={logoutMutation.isPending}
                />
              </div>
            </div>
          </div>
        </div>

        <MobileMenu
          open={mobileMenuOpen}
          onOpenChange={setMobileMenuOpen}
          currentVertical={currentVertical}
          user={user}
          isLoading={isLoading}
          hasSavedVehicles={hasSavedVehicles}
          savedVehiclesCount={savedVehicles.length}
          onOpenAuth={() => {
            setAuthMode('login');
            setAuthSheetOpen(true);
          }}
          onLogout={() => logoutMutation.mutate()}
          isLoggingOut={logoutMutation.isPending}
        />

        <AuthSheet
          open={authSheetOpen}
          onOpenChange={setAuthSheetOpen}
          authMode={authMode}
          setAuthMode={setAuthMode}
          loginUsername={loginUsername}
          setLoginUsername={setLoginUsername}
          loginPassword={loginPassword}
          setLoginPassword={setLoginPassword}
          signupPassword={signupPassword}
          setSignupPassword={setSignupPassword}
          signupEmail={signupEmail}
          setSignupEmail={setSignupEmail}
          onLogin={handleLogin}
          onSignup={handleSignup}
          isLoggingIn={loginMutation.isPending}
          isSigningUp={signupMutation.isPending}
        />
      </header>
      
      <ZipCodeModal
        onZipCodeSet={() => {}} 
        open={showZipCodeModal}
        onOpenChange={(open) => setShowZipCodeModal(open)}
      />
      
      <WelcomeModal
        open={showWelcomeModal}
        onOpenChange={setShowWelcomeModal}
        userEmail={welcomeEmail}
      />
    </>
  );
}
