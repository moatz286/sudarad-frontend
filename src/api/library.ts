import api from './axios';

export interface LibraryPost {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  category?: string;
  tags: string[];
  isPinned: boolean;
  isPublished: boolean;
  createdAt: string;
  author: { firstName: string; lastName: string };
}

export interface QuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
  order: number;
}

export interface LibraryQuestion {
  id: string;
  question: string;
  explanation?: string;
  imageUrl?: string;
  category: string;
  difficulty: string;
  tags: string[];
  isPremium: boolean;
  createdAt: string;
  options: QuestionOption[];
}

export interface LibraryMindMap {
  id: string;
  title: string;
  description?: string;
  data: any;
  category?: string;
  coverUrl?: string;
  isPremium: boolean;
  createdAt: string;
}

export interface LibrarySubscription {
  id: string;
  userId: string;
  plan: 'MONTHLY' | 'YEARLY';
  isActive: boolean;
  startsAt: string;
  expiresAt: string;
}

export const libraryApi = {
  getPosts: (category?: string) =>
    api.get<LibraryPost[]>('/teaching-library/posts', { params: category ? { category } : {} }).then(r => {
      const d = r.data as any;
      return (d?.data ?? d) as LibraryPost[];
    }),

  getQuestions: (category?: string) =>
    api.get<LibraryQuestion[]>('/teaching-library/questions', { params: category ? { category } : {} }).then(r => {
      const d = r.data as any;
      return (d?.data ?? d) as LibraryQuestion[];
    }),

  getMindMaps: (category?: string) =>
    api.get<LibraryMindMap[]>('/teaching-library/mind-maps', { params: category ? { category } : {} }).then(r => {
      const d = r.data as any;
      return (d?.data ?? d) as LibraryMindMap[];
    }),

  getSubscription: () =>
    api.get<LibrarySubscription | null>('/teaching-library/subscription').then(r => {
      const d = r.data as any;
      return (d?.data ?? d) as LibrarySubscription | null;
    }),

  subscribe: (plan: 'MONTHLY' | 'YEARLY') =>
    api.post('/teaching-library/subscription', { plan }).then(r => r.data),
};
