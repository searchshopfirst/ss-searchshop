import { useState, useEffect } from "react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Star,
  ThumbsUp,
  Search,
  Filter,
  CheckCircle,
  MapPin,
  Calendar,
  TrendingUp
} from "lucide-react";
import DynamicMainHero from "@/components/DynamicMainHero";

// Sample data - in production this would come from an API
const dealerReviews = [
  {
    id: "1",
    dealerName: "Sunshine RV Sales",
    location: "Phoenix, AZ",
    rating: 4.8,
    reviewCount: 324,
    reviews: [
      {
        id: "d1",
        author: "Michael R.",
        rating: 5,
        date: "2024-10-15",
        verified: true,
        title: "Outstanding service from start to finish",
        content: "The team at Sunshine RV Sales made buying my first RV an absolute pleasure. They were patient, knowledgeable, and never pressured us. The financing process was smooth, and they went above and beyond to ensure we were comfortable with our purchase.",
        helpful: 24,
        purchasedVehicle: "2023 Thor Challenger"
      },
      {
        id: "d2",
        author: "Sarah M.",
        rating: 5,
        date: "2024-10-02",
        verified: true,
        title: "Best RV dealer in Arizona",
        content: "After visiting 5 different dealers, Sunshine RV Sales stood out. Their inventory was well-maintained, prices were competitive, and the staff actually listened to what we needed. Highly recommend!",
        helpful: 18,
        purchasedVehicle: "2022 Airstream Flying Cloud"
      },
      {
        id: "d3",
        author: "John D.",
        rating: 4,
        date: "2024-09-28",
        verified: false,
        title: "Great experience, minor hiccup",
        content: "Overall very happy with the purchase. There was a small delay in getting the paperwork finalized, but they stayed late to make sure everything was done right. Would buy from them again.",
        helpful: 12,
        purchasedVehicle: null
      }
    ]
  },
  {
    id: "2",
    dealerName: "Premier RV Center",
    location: "Dallas, TX",
    rating: 4.6,
    reviewCount: 218,
    reviews: [
      {
        id: "d4",
        author: "Jennifer L.",
        rating: 5,
        date: "2024-10-20",
        verified: true,
        title: "Exceeded expectations",
        content: "I was nervous about such a big purchase, but the team made me feel comfortable every step of the way. They explained everything clearly and gave me a fair price for my trade-in.",
        helpful: 31,
        purchasedVehicle: "2024 Grand Design Reflection"
      }
    ]
  }
];

const rvReviews = [
  {
    id: "1",
    make: "Airstream",
    model: "Flying Cloud",
    year: 2023,
    rating: 4.7,
    reviewCount: 156,
    reviews: [
      {
        id: "r1",
        author: "Mike Thompson",
        rating: 5,
        date: "2024-10-10",
        verified: true,
        title: "Worth every penny",
        content: "After 6 months and 5,000 miles, our Airstream has exceeded all expectations. The build quality is exceptional, and the layout is perfect for full-time living. Fuel economy is better than expected too.",
        helpful: 45,
        mileage: 5000,
        ownership: "6 months"
      },
      {
        id: "r2",
        author: "Linda K.",
        rating: 4,
        date: "2024-09-15",
        verified: true,
        title: "Beautiful but pricey",
        content: "Absolutely love the design and quality. Only downside is the price point and some features that should be standard are optional upgrades.",
        helpful: 28,
        mileage: 2500,
        ownership: "3 months"
      }
    ]
  },
  {
    id: "2",
    make: "Thor",
    model: "Challenger",
    year: 2024,
    rating: 4.5,
    reviewCount: 203,
    reviews: [
      {
        id: "r3",
        author: "Robert P.",
        rating: 5,
        date: "2024-10-18",
        verified: true,
        title: "Perfect family Class A",
        content: "Great value for a Class A motorhome. Plenty of space for our family of 4, drives smoothly, and the build quality has been solid. The bunks are a hit with the kids!",
        helpful: 52,
        mileage: 3200,
        ownership: "4 months"
      }
    ]
  }
];

export default function Reviews() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRating, setSelectedRating] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [activeTab, setActiveTab] = useState("dealers");

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            className={`w-4 h-4 ${
              i < Math.floor(rating)
                ? "fill-yellow-400 text-yellow-400"
                : i < rating
                ? "fill-yellow-400 text-yellow-400 opacity-50"
                : "text-muted-foreground/30"
            }`}
          />
        ))}
        <span className="ml-1 text-sm font-medium">{rating.toFixed(1)}</span>
      </div>
    );
  };

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="reviews-legacy"
          fallbackTitle="Reviews & Ratings"
          fallbackSubtitle="Real feedback from real vehicle buyers and owners."
        />

      {/* Breadcrumb */}
      <div className="max-w-screen-2xl mx-auto px-4 py-4">
        <nav className="text-sm text-muted-foreground" data-testid="breadcrumb-nav">
          <a href="/" className="hover:text-foreground">Home</a>
          <span className="mx-2">/</span>
          <span className="text-foreground">Reviews & Ratings</span>
        </nav>
      </div>

      <div className="max-w-screen-2xl mx-auto px-4 py-6 space-y-8">
        {/* Stats Overview */}
        <div className="grid md:grid-cols-4 gap-6">
          <Card data-testid="card-stat-0">
            <CardHeader className="pb-3">
              <CardDescription>Total Reviews</CardDescription>
              <CardTitle className="text-3xl">8,542</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <TrendingUp className="w-4 h-4 text-green-500" />
                <span>+12% this month</span>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-stat-1">
            <CardHeader className="pb-3">
              <CardDescription>Average Rating</CardDescription>
              <CardTitle className="text-3xl">4.6</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < 4 ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"
                    }`}
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-stat-2">
            <CardHeader className="pb-3">
              <CardDescription>Verified Purchases</CardDescription>
              <CardTitle className="text-3xl">6,891</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>80.7% verified</span>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-stat-3">
            <CardHeader className="pb-3">
              <CardDescription>Dealers Rated</CardDescription>
              <CardTitle className="text-3xl">342</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Across 48 states
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs for Dealers vs RVs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2" data-testid="tabs-review-type">
            <TabsTrigger value="dealers" data-testid="tab-dealers">Dealer Reviews</TabsTrigger>
            <TabsTrigger value="rvs" data-testid="tab-rvs">RV Reviews</TabsTrigger>
          </TabsList>

          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search reviews..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                      data-testid="input-search-reviews"
                    />
                  </div>
                </div>
                <div>
                  <Select value={selectedRating} onValueChange={setSelectedRating}>
                    <SelectTrigger data-testid="select-rating-filter">
                      <SelectValue placeholder="Filter by rating" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Ratings</SelectItem>
                      <SelectItem value="5">5 Stars</SelectItem>
                      <SelectItem value="4">4+ Stars</SelectItem>
                      <SelectItem value="3">3+ Stars</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger data-testid="select-sort-by">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recent">Most Recent</SelectItem>
                      <SelectItem value="helpful">Most Helpful</SelectItem>
                      <SelectItem value="highest">Highest Rated</SelectItem>
                      <SelectItem value="lowest">Lowest Rated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Dealer Reviews Tab */}
          <TabsContent value="dealers" className="space-y-6">
            {dealerReviews.map((dealer, dealerIndex) => (
              <Card key={dealer.id} data-testid={`card-dealer-${dealerIndex}`}>
                <CardHeader>
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                      <CardTitle className="text-2xl">{dealer.dealerName}</CardTitle>
                      <div className="flex items-center gap-4 mt-2 text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          <span className="text-sm">{dealer.location}</span>
                        </div>
                        <span className="text-sm">{dealer.reviewCount} reviews</span>
                      </div>
                    </div>
                    <div className="text-left md:text-right">
                      {renderStars(dealer.rating)}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Rating Distribution */}
                  <div className="bg-muted/20 p-4 rounded-lg">
                    <h4 className="font-semibold mb-3">Rating Distribution</h4>
                    <div className="space-y-2">
                      {[5, 4, 3, 2, 1].map((stars) => {
                        const percentage = stars === 5 ? 75 : stars === 4 ? 20 : 5;
                        return (
                          <div key={stars} className="flex items-center gap-3">
                            <span className="text-sm w-12">{stars} stars</span>
                            <Progress value={percentage} className="flex-1" />
                            <span className="text-sm text-muted-foreground w-12 text-right">
                              {percentage}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Individual Reviews */}
                  <div className="space-y-4">
                    {dealer.reviews.map((review, reviewIndex) => (
                      <div
                        key={review.id}
                        className="border-t pt-4 first:border-t-0 first:pt-0"
                        data-testid={`review-${dealerIndex}-${reviewIndex}`}
                      >
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold">{review.author}</span>
                              {review.verified && (
                                <Badge variant="secondary" className="gap-1 text-xs">
                                  <CheckCircle className="w-3 h-3" />
                                  Verified Purchase
                                </Badge>
                              )}
                            </div>
                            {renderStars(review.rating)}
                          </div>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Calendar className="w-4 h-4" />
                            {new Date(review.date).toLocaleDateString()}
                          </div>
                        </div>
                        <h4 className="font-semibold mb-2">{review.title}</h4>
                        <p className="text-muted-foreground mb-3">{review.content}</p>
                        {review.purchasedVehicle && (
                          <p className="text-sm text-muted-foreground mb-2">
                            Purchased: <span className="font-medium">{review.purchasedVehicle}</span>
                          </p>
                        )}
                        <div className="flex items-center gap-4">
                          <Button variant="ghost" size="sm" className="gap-2" data-testid={`button-helpful-${dealerIndex}-${reviewIndex}`}>
                            <ThumbsUp className="w-4 h-4" />
                            Helpful ({review.helpful})
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button variant="outline" className="w-full" data-testid={`button-view-all-${dealerIndex}`}>
                    View All {dealer.reviewCount} Reviews
                  </Button>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* RV Reviews Tab */}
          <TabsContent value="rvs" className="space-y-6">
            {rvReviews.map((rv, rvIndex) => (
              <Card key={rv.id} data-testid={`card-rv-${rvIndex}`}>
                <CardHeader>
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                      <CardTitle className="text-2xl">
                        {rv.year} {rv.make} {rv.model}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {rv.reviewCount} owner reviews
                      </p>
                    </div>
                    <div className="text-left md:text-right">
                      {renderStars(rv.rating)}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Rating Distribution */}
                  <div className="bg-muted/20 p-4 rounded-lg">
                    <h4 className="font-semibold mb-3">Rating Distribution</h4>
                    <div className="space-y-2">
                      {[5, 4, 3, 2, 1].map((stars) => {
                        const percentage = stars === 5 ? 65 : stars === 4 ? 25 : 10;
                        return (
                          <div key={stars} className="flex items-center gap-3">
                            <span className="text-sm w-12">{stars} stars</span>
                            <Progress value={percentage} className="flex-1" />
                            <span className="text-sm text-muted-foreground w-12 text-right">
                              {percentage}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Individual Reviews */}
                  <div className="space-y-4">
                    {rv.reviews.map((review, reviewIndex) => (
                      <div
                        key={review.id}
                        className="border-t pt-4 first:border-t-0 first:pt-0"
                        data-testid={`rv-review-${rvIndex}-${reviewIndex}`}
                      >
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold">{review.author}</span>
                              {review.verified && (
                                <Badge variant="secondary" className="gap-1 text-xs">
                                  <CheckCircle className="w-3 h-3" />
                                  Verified Owner
                                </Badge>
                              )}
                            </div>
                            {renderStars(review.rating)}
                          </div>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Calendar className="w-4 h-4" />
                            {new Date(review.date).toLocaleDateString()}
                          </div>
                        </div>
                        <h4 className="font-semibold mb-2">{review.title}</h4>
                        <p className="text-muted-foreground mb-3">{review.content}</p>
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-2">
                          <span>Ownership: {review.ownership}</span>
                          <span>Miles Driven: {review.mileage.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <Button variant="ghost" size="sm" className="gap-2" data-testid={`button-rv-helpful-${rvIndex}-${reviewIndex}`}>
                            <ThumbsUp className="w-4 h-4" />
                            Helpful ({review.helpful})
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button variant="outline" className="w-full" data-testid={`button-view-all-rv-${rvIndex}`}>
                    View All {rv.reviewCount} Reviews
                  </Button>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>

        {/* CTA Section */}
        <Card className="bg-primary/5">
          <CardContent className="py-6 text-center">
            <h2 className="text-2xl font-bold mb-2">Have an RV Experience to Share?</h2>
            <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
              Help fellow RV enthusiasts make informed decisions by sharing your dealer or ownership experience
            </p>
            <Button data-testid="button-write-review">
              Write a Review
            </Button>
          </CardContent>
        </Card>
      </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
