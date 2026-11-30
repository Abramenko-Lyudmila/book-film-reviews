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
