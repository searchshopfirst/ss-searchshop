import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  LayoutGrid,
  Heart,
  Users,
  UserPlus,
  UserMinus,
  Eye,
  Lock,
  Share2,
  Calendar,
  Check,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { UserBoard } from "@/lib/db/schema";
import Footer from "@/components/Footer";

interface PublicProfileProps {
  username?: string;
}

interface ProfileData {
  user: {
    id: number;
    username: string;
    displayName: string | null;
    bio: string | null;
    isPublicProfile: boolean;
    followerCount: number;
    followingCount: number;
    boardCount: number;
    createdAt: string | null;
  };
  boards: UserBoard[];
  isFollowing: boolean;
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-start gap-6">
            <Skeleton className="w-24 h-24 rounded-full" />
            <div className="flex-1 space-y-4">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-16 w-full" />
              <div className="flex gap-6">
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-20" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-0">
              <Skeleton className="aspect-video w-full" />
              <div className="p-4 space-y-2">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function BoardCard({ board }: { board: UserBoard }) {
  const [, setLocation] = useLocation();

  return (
    <Card
      className="group cursor-pointer hover-elevate overflow-hidden"
      onClick={() => setLocation(`/boards/${board.id}`)}
      data-testid={`card-board-${board.id}`}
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
            <div className="w-full h-full flex items-center justify-center">
              <LayoutGrid className="w-12 h-12 text-muted-foreground/50" />
            </div>
          )}
          {board.visibility !== "public" && (
            <Badge className="absolute top-2 right-2" variant="secondary">
              <Lock className="w-3 h-3 mr-1" />
              Private
            </Badge>
          )}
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
          <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Eye className="w-4 h-4" />
              {board.viewCount || 0}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="w-4 h-4" />
              {board.likeCount || 0}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function PublicProfile({ username }: PublicProfileProps) {
  const { user: currentUser } = useUser();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [linkCopied, setLinkCopied] = useState(false);

  const { data: profile, isLoading, error } = useQuery<ProfileData>({
    queryKey: ["/api/profile", username],
    queryFn: async () => {
      const res = await fetch(`/api/profile/${username}`);
      if (!res.ok) {
        throw new Error("Profile not found");
      }
      return res.json();
    },
    enabled: !!username,
  });

  const followMutation = useMutation({
    mutationFn: async () => {
      if (!profile) return;
      await apiRequest("POST", `/api/users/${profile.user.id}/follow`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile", username] });
      toast({
        title: "Following",
        description: `You are now following ${profile?.user.displayName || profile?.user.username}`,
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to follow user",
      });
    },
  });

  const unfollowMutation = useMutation({
    mutationFn: async () => {
      if (!profile) return;
      await apiRequest("DELETE", `/api/users/${profile.user.id}/follow`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile", username] });
      toast({
        title: "Unfollowed",
        description: `You are no longer following ${profile?.user.displayName || profile?.user.username}`,
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to unfollow user",
      });
    },
  });

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
      toast({
        title: "Link copied",
        description: "Profile link copied to clipboard",
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to copy link",
      });
    }
  };

  const isOwnProfile = currentUser?.id === profile?.user.id;

  if (error) {
    return (
      <div className="min-h-screen flex flex-col">
        <main className="flex-1 container mx-auto px-4 py-8">
          <Card className="max-w-md mx-auto">
            <CardContent className="p-8 text-center">
              <Users className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">Profile Not Found</h2>
              <p className="text-muted-foreground mb-4">
                This user doesn't exist or their profile is private.
              </p>
              <Button onClick={() => setLocation("/")}>Go Home</Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const publicBoards = profile?.boards.filter((b) => b.visibility === "public") || [];

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 container mx-auto px-4 py-8">
        {isLoading ? (
          <ProfileSkeleton />
        ) : profile ? (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row items-start gap-6">
                  <Avatar className="w-24 h-24 border-2 border-primary/20">
                    <AvatarImage
                      src={`https://api.dicebear.com/7.x/initials/svg?seed=${profile.user.displayName || profile.user.username}`}
                      alt={profile.user.displayName || profile.user.username}
                    />
                    <AvatarFallback className="text-2xl">
                      {(profile.user.displayName || profile.user.username).slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-4">
                      <div>
                        <h1
                          className="text-2xl font-bold"
                          data-testid="text-profile-name"
                        >
                          {profile.user.displayName || profile.user.username}
                        </h1>
                        <p className="text-muted-foreground">
                          @{profile.user.username}
                        </p>
                      </div>
                      <div className="flex gap-2 sm:ml-auto">
                        {isOwnProfile ? (
                          <Button
                            variant="outline"
                            onClick={() => setLocation("/account")}
                            data-testid="button-edit-profile"
                          >
                            Edit Profile
                          </Button>
                        ) : currentUser ? (
                          profile.isFollowing ? (
                            <Button
                              variant="outline"
                              onClick={() => unfollowMutation.mutate()}
                              disabled={unfollowMutation.isPending}
                              data-testid="button-unfollow"
                            >
                              <UserMinus className="w-4 h-4 mr-2" />
                              Unfollow
                            </Button>
                          ) : (
                            <Button
                              onClick={() => followMutation.mutate()}
                              disabled={followMutation.isPending}
                              data-testid="button-follow"
                            >
                              <UserPlus className="w-4 h-4 mr-2" />
                              Follow
                            </Button>
                          )
                        ) : null}
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={handleShare}
                          data-testid="button-share-profile"
                        >
                          {linkCopied ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Share2 className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {profile.user.bio && (
                      <p
                        className="text-muted-foreground mb-4"
                        data-testid="text-profile-bio"
                      >
                        {profile.user.bio}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-6 text-sm">
                      <div className="flex items-center gap-2">
                        <LayoutGrid className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold">{profile.user.boardCount}</span>
                        <span className="text-muted-foreground">Boards</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold">{profile.user.followerCount}</span>
                        <span className="text-muted-foreground">Followers</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold">{profile.user.followingCount}</span>
                        <span className="text-muted-foreground">Following</span>
                      </div>
                      {profile.user.createdAt && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          Joined {formatDistanceToNow(new Date(profile.user.createdAt), { addSuffix: true })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Separator />

            <div>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <LayoutGrid className="w-5 h-5" />
                Boards
                <Badge variant="secondary" className="ml-2">
                  {publicBoards.length}
                </Badge>
              </h2>

              {publicBoards.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <LayoutGrid className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      {isOwnProfile
                        ? "You haven't created any public boards yet."
                        : "This user hasn't created any public boards yet."}
                    </p>
                    {isOwnProfile && (
                      <Button
                        className="mt-4"
                        onClick={() => setLocation("/boards")}
                        data-testid="button-create-board"
                      >
                        Create Your First Board
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {publicBoards.map((board) => (
                    <BoardCard key={board.id} board={board} />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
