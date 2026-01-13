import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Footer from "@/components/Footer";
import {
  LayoutGrid,
  Heart,
  Eye,
  Users,
  TrendingUp,
  Star,
  ChevronRight,
  FolderHeart,
} from "lucide-react";
import type { UserBoard } from "@/lib/db/schema";

interface BoardWithUser extends UserBoard {
  user: {
    id: number;
    username: string;
    displayName: string | null;
    profileSlug: string | null;
    profileImageUrl: string | null;
    bio: string | null;
    followerCount: number;
  };
  itemCount: number;
}

interface ProfileData {
  id: number;
  username: string;
  displayName: string | null;
  profileSlug: string | null;
  profileImageUrl: string | null;
  bio: string | null;
  followerCount: number;
  boardCount: number;
}

function BoardCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Skeleton className="aspect-video w-full" />
        <div className="p-4 space-y-2">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex items-center gap-2 pt-2">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ProfileCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-16 w-16 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BoardCard({ board }: { board: BoardWithUser }) {
  const [, setLocation] = useLocation();

  return (
    <Card
      className="group cursor-pointer hover-elevate overflow-hidden"
      onClick={() => setLocation(`/boards/${board.id}`)}
      data-testid={`card-discover-board-${board.id}`}
    >
      <CardContent className="p-0">
        <div className="aspect-video relative overflow-hidden bg-muted">
          {board.coverImageUrl ? (
            <img
              src={board.coverImageUrl}
              alt={board.name}
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
              <LayoutGrid className="w-12 h-12 text-primary/40" />
            </div>
          )}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
            <div className="flex items-center gap-3 text-white/90 text-xs">
              <span className="flex items-center gap-1">
                <LayoutGrid className="w-3.5 h-3.5" />
                {board.itemCount} {board.itemCount === 1 ? 'item' : 'items'}
              </span>
              <span className="flex items-center gap-1">
                <Heart className="w-3.5 h-3.5" />
                {board.likeCount || 0}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {board.viewCount || 0}
              </span>
            </div>
          </div>
        </div>
        <div className="p-4">
          <h3 className="font-semibold text-lg line-clamp-1" data-testid={`text-board-name-${board.id}`}>
            {board.name}
          </h3>
          {board.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {board.description}
            </p>
          )}
          <div
            className="flex items-center gap-2 mt-3 pt-3 border-t cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              setLocation(`/profile/${board.user.profileSlug || board.user.username}`);
            }}
          >
            <Avatar className="h-8 w-8">
              <AvatarImage src={board.user.profileImageUrl || undefined} />
              <AvatarFallback>
                {(board.user.displayName || board.user.username).charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {board.user.displayName || board.user.username}
              </p>
              <p className="text-xs text-muted-foreground">
                {board.user.followerCount} {board.user.followerCount === 1 ? 'follower' : 'followers'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ProfileCard({ profile }: { profile: ProfileData }) {
  const [, setLocation] = useLocation();

  return (
    <Card
      className="group cursor-pointer hover-elevate"
      onClick={() => setLocation(`/profile/${profile.profileSlug || profile.username}`)}
      data-testid={`card-discover-profile-${profile.id}`}
    >
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={profile.profileImageUrl || undefined} />
            <AvatarFallback className="text-lg">
              {(profile.displayName || profile.username).charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-lg truncate">
              {profile.displayName || profile.username}
            </h3>
            <p className="text-sm text-muted-foreground">
              @{profile.username}
            </p>
            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {profile.followerCount} {profile.followerCount === 1 ? 'follower' : 'followers'}
              </span>
              <span className="flex items-center gap-1">
                <LayoutGrid className="w-3.5 h-3.5" />
                {profile.boardCount} {profile.boardCount === 1 ? 'collection' : 'collections'}
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
        </div>
        {profile.bio && (
          <p className="text-sm text-muted-foreground line-clamp-2 mt-4 pt-4 border-t">
            {profile.bio}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default function CollectionsDiscover() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("collections");

  const { data: boardsData, isLoading: boardsLoading } = useQuery<{ boards: BoardWithUser[] }>({
    queryKey: ["/api/discover/boards"],
  });

  const { data: profilesData, isLoading: profilesLoading } = useQuery<{ profiles: ProfileData[] }>({
    queryKey: ["/api/discover/profiles"],
  });

  const boards = boardsData?.boards || [];
  const profiles = profilesData?.profiles || [];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10">
                <FolderHeart className="w-7 h-7 text-primary" />
              </div>
              <div>
                <h1 className="text-3xl font-bold" data-testid="collections-discover-title">Discover Collections</h1>
                <p className="text-muted-foreground">
                  Explore what others are saving and find inspiration
                </p>
              </div>
            </div>
            <Button onClick={() => setLocation('/boards')} data-testid="button-my-collections">
              My Collections
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="collections" className="gap-2" data-testid="tab-collections">
              <LayoutGrid className="w-4 h-4" />
              Collections
            </TabsTrigger>
            <TabsTrigger value="collectors" className="gap-2" data-testid="tab-collectors">
              <Users className="w-4 h-4" />
              Collectors
            </TabsTrigger>
          </TabsList>

          <TabsContent value="collections" className="mt-0">
            <div className="flex items-center gap-2 mb-6">
              <TrendingUp className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-semibold">Trending Collections</h2>
            </div>

            {boardsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, i) => (
                  <BoardCardSkeleton key={i} />
                ))}
              </div>
            ) : boards.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16">
                  <LayoutGrid className="w-16 h-16 text-muted-foreground/50 mb-4" />
                  <h3 className="text-xl font-semibold mb-2">No public collections yet</h3>
                  <p className="text-muted-foreground text-center max-w-md mb-6">
                    Be the first to create and share a public collection! Start saving your favorite vehicles and make your collection public for others to discover.
                  </p>
                  <Button onClick={() => setLocation('/boards')}>
                    Create a Collection
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {boards.map((board) => (
                  <BoardCard key={board.id} board={board} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="collectors" className="mt-0">
            <div className="flex items-center gap-2 mb-6">
              <Star className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-semibold">Featured Collectors</h2>
            </div>

            {profilesLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <ProfileCardSkeleton key={i} />
                ))}
              </div>
            ) : profiles.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16">
                  <Users className="w-16 h-16 text-muted-foreground/50 mb-4" />
                  <h3 className="text-xl font-semibold mb-2">No public collectors yet</h3>
                  <p className="text-muted-foreground text-center max-w-md mb-6">
                    Create a public profile and start sharing your vehicle collections with the community!
                  </p>
                  <Button onClick={() => setLocation('/account')}>
                    Set Up Profile
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {profiles.map((profile) => (
                  <ProfileCard key={profile.id} profile={profile} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
}
