export interface WorkItem {
  id: number;
  kind: 'book' | 'film';
  title: string;
  year: number | null;
  avgRating: number;
  ratingsCount: number;
}

export interface WorkListResponse {
  items: WorkItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface User {
  id: number;
  email: string;
  username: string;
  role: 'reader' | 'editor' | 'admin';
}

export type ShelfStatus = 'read' | 'reading' | 'want_to_read';

export interface WorkDetails extends WorkItem {
  myRating: number | null; // оцінка поточного користувача
  myShelf: ShelfStatus | null; // у якому списку твір у поточного користувача
  description: string | null;
  genres: string[];
  authors: string[];
}

export interface ReviewItem {
  id: number;
  author: string;
  authorId: number;
  hasSpoilers: boolean;
  body: string | null; // null, поки спойлер не розкрито
  createdAt: string;
}

export interface ReviewListResponse {
  items: ReviewItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Genre {
  id: number;
  name: string;
}

export interface ShelfItem extends WorkItem {
  status: ShelfStatus;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Profile {
  id: number;
  username: string;
  createdAt: string;
  reviewsCount: number;
  ratingsCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
}

export interface UserReview {
  id: number;
  workId: number;
  workTitle: string;
  hasSpoilers: boolean;
  body: string | null;
  createdAt: string;
}

export interface FeedItem {
  type: 'review' | 'rating';
  id: number;
  userId: number;
  username: string;
  workId: number;
  workTitle: string;
  score: number | null;
  hasSpoilers: boolean;
  body: string | null;
  createdAt: string;
}

export interface CollectionSummary {
  id: number;
  title: string;
  description: string | null;
  isPublic: boolean;
  ownerId: number;
  ownerName: string;
  worksCount: number;
  createdAt: string;
}

export interface CollectionWork extends WorkItem {
  position: number;
}

export interface CollectionDetail extends CollectionSummary {
  works: CollectionWork[];
}

export interface Author {
  id: number;
  name: string;
}

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  role: 'reader' | 'editor' | 'admin';
  createdAt: string;
}

export interface ActivityReport {
  days: number;
  totals: { users: number; works: number; ratings: number; reviews: number; hiddenReviews: number };
  daily: { day: string; users: number; ratings: number; reviews: number }[];
  topWorks: { id: number; title: string; ratingsCount: number; avgRating: number }[];
  topReviewers: { id: number; username: string; reviews: number }[];
}
