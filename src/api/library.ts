import api from './axios';
import type { MindMapNode } from '../components/common/MindMapBuilder';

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
  data: MindMapNode;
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

export type LibraryPostInput = Partial<Omit<LibraryPost, 'id' | 'createdAt' | 'author'>>;
export type LibraryQuestionInput = Partial<Omit<LibraryQuestion, 'id' | 'createdAt' | 'options'>> & {
  options?: Omit<QuestionOption, 'id'>[];
};
export type LibraryMindMapInput = Partial<Omit<LibraryMindMap, 'id' | 'createdAt'>>;

const extract = <T,>(payload: unknown): T =>
  (payload && typeof payload === 'object' && 'data' in payload ? (payload as { data: T }).data : payload) as T;

export const libraryApi = {
  getPosts: (category?: string) =>
    api.get<LibraryPost[]>('/teaching-library/posts', { params: category ? { category } : {} })
      .then(r => extract<LibraryPost[]>(r.data)),

  getQuestions: (category?: string) =>
    api.get<LibraryQuestion[]>('/teaching-library/questions', { params: category ? { category } : {} })
      .then(r => extract<LibraryQuestion[]>(r.data)),

  getMindMaps: (category?: string) =>
    api.get<LibraryMindMap[]>('/teaching-library/mind-maps', { params: category ? { category } : {} })
      .then(r => extract<LibraryMindMap[]>(r.data)),

  getSubscription: () =>
    api.get<LibrarySubscription | null>('/teaching-library/subscription')
      .then(r => extract<LibrarySubscription | null>(r.data)),

  // Subscriptions are now granted only via paymentsApi.initiateLibrarySubscriptionPayment
  // (see LibraryPage.tsx) — there is no free-subscribe endpoint anymore.

  // Admin CRUD
  createPost: (data: LibraryPostInput) => api.post('/teaching-library/posts', data).then(r => r.data),
  updatePost: (id: string, data: LibraryPostInput) => api.patch(`/teaching-library/posts/${id}`, data).then(r => r.data),
  deletePost: (id: string) => api.delete(`/teaching-library/posts/${id}`).then(r => r.data),

  createQuestion: (data: LibraryQuestionInput) => api.post('/teaching-library/questions', data).then(r => r.data),
  updateQuestion: (id: string, data: LibraryQuestionInput) => api.patch(`/teaching-library/questions/${id}`, data).then(r => r.data),
  deleteQuestion: (id: string) => api.delete(`/teaching-library/questions/${id}`).then(r => r.data),

  createMindMap: (data: LibraryMindMapInput) => api.post('/teaching-library/mind-maps', data).then(r => r.data),
  updateMindMap: (id: string, data: LibraryMindMapInput) => api.patch(`/teaching-library/mind-maps/${id}`, data).then(r => r.data),
  deleteMindMap: (id: string) => api.delete(`/teaching-library/mind-maps/${id}`).then(r => r.data),
};
