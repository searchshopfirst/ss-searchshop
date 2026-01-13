"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { SiGoogle, SiApple } from "./types";
import { signIn } from "next-auth/react";

interface AuthSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  authMode: 'login' | 'signup';
  setAuthMode: (mode: 'login' | 'signup') => void;
  loginUsername: string;
  setLoginUsername: (value: string) => void;
  loginPassword: string;
  setLoginPassword: (value: string) => void;
  signupPassword: string;
  setSignupPassword: (value: string) => void;
  signupEmail: string;
  setSignupEmail: (value: string) => void;
  onLogin: (e: React.FormEvent) => void;
  onSignup: (e: React.FormEvent) => void;
  isLoggingIn: boolean;
  isSigningUp: boolean;
}

export function AuthSheet({
  open,
  onOpenChange,
  authMode,
  setAuthMode,
  loginUsername,
  setLoginUsername,
  loginPassword,
  setLoginPassword,
  signupPassword,
  setSignupPassword,
  signupEmail,
  setSignupEmail,
  onLogin,
  onSignup,
  isLoggingIn,
  isSigningUp,
}: AuthSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:w-[400px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Welcome to Searchshop</SheetTitle>
          <SheetDescription>
            Sign in to save vehicles and get personalized recommendations
          </SheetDescription>
        </SheetHeader>

        <Tabs value={authMode} onValueChange={(v) => setAuthMode(v as 'login' | 'signup')} className="mt-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login" data-testid="tab-login">Sign In</TabsTrigger>
            <TabsTrigger value="signup" data-testid="tab-signup">Sign Up</TabsTrigger>
          </TabsList>

          <TabsContent value="login" className="mt-6">
            <div className="space-y-4">
              <div className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full gap-3"
                  onClick={() => signIn('google', { callbackUrl: window.location.href })}
                  data-testid="button-google-signin"
                >
                  <SiGoogle className="w-5 h-5" />
                  Continue with Google
                </Button>
                <Button
                  variant="outline"
                  className="w-full gap-3"
                  onClick={() => signIn('apple', { callbackUrl: window.location.href })}
                  data-testid="button-apple-signin"
                >
                  <SiApple className="w-5 h-5" />
                  Continue with Apple
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">
                    Or continue with
                  </span>
                </div>
              </div>

              <form onSubmit={onLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="Enter your email"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    required
                    data-testid="input-login-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Password</Label>
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    data-testid="input-login-password"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={isLoggingIn}
                  data-testid="button-submit-login"
                >
                  {isLoggingIn ? "Signing in..." : "Sign In"}
                </Button>
              </form>
              <SheetClose asChild>
                <Button 
                  type="button"
                  variant="outline"
                  className="w-full"
                  data-testid="button-cancel-login"
                >
                  Cancel
                </Button>
              </SheetClose>
            </div>
          </TabsContent>

          <TabsContent value="signup" className="mt-6">
            <div className="space-y-4">
              <div className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full gap-3"
                  onClick={() => signIn('google', { callbackUrl: window.location.href })}
                  data-testid="button-google-signup"
                >
                  <SiGoogle className="w-5 h-5" />
                  Sign up with Google
                </Button>
                <Button
                  variant="outline"
                  className="w-full gap-3"
                  onClick={() => signIn('apple', { callbackUrl: window.location.href })}
                  data-testid="button-apple-signup"
                >
                  <SiApple className="w-5 h-5" />
                  Sign up with Apple
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">
                    Or sign up with
                  </span>
                </div>
              </div>

              <form onSubmit={onSignup} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="your.email@example.com"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    required
                    data-testid="input-signup-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="Choose a secure password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    required
                    data-testid="input-signup-password"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={isSigningUp}
                  data-testid="button-submit-signup"
                >
                  {isSigningUp ? "Creating account..." : "Create Account"}
                </Button>
              </form>
              <SheetClose asChild>
                <Button 
                  type="button"
                  variant="outline"
                  className="w-full"
                  data-testid="button-cancel-signup"
                >
                  Cancel
                </Button>
              </SheetClose>
            </div>
          </TabsContent>
        </Tabs>

        <Separator className="my-6" />

        <div className="space-y-4 text-sm text-muted-foreground">
          <div>
            <h4 className="font-semibold text-foreground mb-2">Why create an account?</h4>
            <ul className="space-y-1 ml-4 list-disc">
              <li>Save and compare vehicles</li>
              <li>Get personalized recommendations</li>
              <li>Track price changes</li>
              <li>Connect with dealers easily</li>
            </ul>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
