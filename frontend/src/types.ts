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

export interface WorkDetails extends WorkItem {
  description: string | null;
  genres: string[];
  authors: string[];
}

export interface ReviewItem {
  id: number;
  author: string;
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
