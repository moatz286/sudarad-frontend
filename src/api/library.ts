/**
 * Client for the "Teaching Library" feature — a paid subscription area for
 * radiologists offering study posts, quiz questions, and interactive mind
 * maps. `libraryApi.get*` calls are public reads (optionally scoped to
 * `category`); the `create*`/`update*`/`delete*` calls are admin-only CRUD
 * used by the content-management screens.
 */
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

/** A real completed case pinned to one node of a mind map. Readers get the curator's teaching summary (`note`) — never the report text — and the study carries no patient identity fields. */
export interface MindMapCaseStudy {
  id: string;
  studyInstanceUID: string;
  modality: string;
  modalitySubtype?: string | null;
  description?: string | null;
  isTumorCase?: boolean;
  completedAt?: string | null;
  center?: { name: string } | null;
}

export interface MindMapCase {
  id: string;
  nodeId: string;
  /** The curator's teaching summary shown to readers. */
  note: string | null;
  createdAt: string;
  study: MindMapCaseStudy;
}

/** One hit of the curator's keyword search. Includes the report text so the curator can write a summary — curators only, never sent to readers. */
export interface AdminSearchStudy extends MindMapCaseStudy {
  reports: { id: string; content?: string | null; impression?: string | null }[];
  mindMapCases: { id: string; mindMapId: string; nodeId: string }[];
}

export interface LibrarySubscription {
  id: string;
  userId: string;
  plan: 'MONTHLY' | 'YEARLY';
  isActive: boolean;
  startsAt: string;
  expiresAt: string;
}

/** A study as projected by the teaching-library module — deliberately omits patient PII. */
export interface TeachingCaseStudy {
  id: string;
  studyInstanceUID: string;
  modality: string;
  modalitySubtype?: string;
  description?: string;
  isTumorCase: boolean;
  isUrgent: boolean;
  status: string;
  completedAt?: string;
  createdAt: string;
  reports: { id: string; content: string; impression?: string }[];
  center?: { name: string };
}

export interface TeachingFavorite {
  id: string;
  studyId: string;
  radiologistId: string;
  notes?: string;
  releasedToLibrary: boolean;
  releasedAt?: string | null;
  createdAt: string;
  study: TeachingCaseStudy;
  radiologist?: { user: { firstName: string; lastName: string } };
}

export type LibraryPostInput = Partial<Omit<LibraryPost, 'id' | 'createdAt' | 'author'>>;
export type LibraryQuestionInput = Partial<Omit<LibraryQuestion, 'id' | 'createdAt' | 'options'>> & {
  options?: Omit<QuestionOption, 'id'>[];
};
export type LibraryMindMapInput = Partial<Omit<LibraryMindMap, 'id' | 'createdAt'>>;

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extract = <T,>(payload: unknown): T =>
  (payload && typeof payload === 'object' && 'data' in payload ? (payload as { data: T }).data : payload) as T;

export const libraryApi = {
  /** Fetches published teaching posts, optionally filtered by category. */
  getPosts: (category?: string) =>
    api.get<LibraryPost[]>('/teaching-library/posts', { params: category ? { category } : {} })
      .then(r => extract<LibraryPost[]>(r.data)),

  /** Fetches quiz questions (with answer options); premium questions are included but the frontend gates rendering their content based on `getSubscription`. */
  getQuestions: (category?: string) =>
    api.get<LibraryQuestion[]>('/teaching-library/questions', { params: category ? { category } : {} })
      .then(r => extract<LibraryQuestion[]>(r.data)),

  getMindMaps: (category?: string) =>
    api.get<LibraryMindMap[]>('/teaching-library/mind-maps', { params: category ? { category } : {} })
      .then(r => extract<LibraryMindMap[]>(r.data)),

  /** Fetches the 50 most recent public teaching cases (bookmarked studies shared by any radiologist). */
  getPublicCases: () =>
    api.get<TeachingFavorite[]>('/teaching-library/public')
      .then(r => extract<TeachingFavorite[]>(r.data)),

  /** Fetches the caller's own bookmarked (teaching-favorite) studies — radiologist-only. */
  getMyFavorites: () =>
    api.get<TeachingFavorite[]>('/teaching-library/favorites')
      .then(r => extract<TeachingFavorite[]>(r.data)),

  /** Bookmarks a completed study into the caller's teaching favorites — radiologist-only. */
  addFavorite: (studyId: string, notes?: string) =>
    api.post<TeachingFavorite>('/teaching-library/favorites', { studyId, notes })
      .then(r => extract<TeachingFavorite>(r.data)),

  /** Updates the notes on one of the caller's own teaching favorites. */
  updateFavorite: (id: string, notes: string) =>
    api.patch<TeachingFavorite>(`/teaching-library/favorites/${id}`, { notes })
      .then(r => extract<TeachingFavorite>(r.data)),

  /**
   * Releases a bookmark into the public teaching library, or takes it back to
   * private. true = visible to everyone; false = private to this radiologist.
   */
  setFavoriteReleased: (id: string, released: boolean) =>
    api.patch<TeachingFavorite>(`/teaching-library/favorites/${id}/release`, { released })
      .then(r => extract<TeachingFavorite>(r.data)),

  /** Removes one of the caller's own teaching favorites by its favorite id. */
  removeFavorite: (id: string) =>
    api.delete(`/teaching-library/favorites/${id}`).then(r => r.data),

  /** Fetches the current user's library subscription, or `null` if they've never subscribed. */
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

  /** Curator search: studies/reports matching a word (e.g. "GBM", "TB"), most recent first. */
  adminSearch: (q: string, limit = 25) =>
    api.get<AdminSearchStudy[]>('/teaching-library/admin/search', { params: { q, limit } })
      .then(r => extract<AdminSearchStudy[]>(r.data)),
  /** Cases pinned to a mind map (403 for a premium map without a subscription). */
  getMindMapCases: (mindMapId: string, nodeId?: string) =>
    api.get<MindMapCase[]>(`/teaching-library/mind-maps/${mindMapId}/cases`, { params: nodeId ? { nodeId } : {} })
      .then(r => extract<MindMapCase[]>(r.data)),
  linkMindMapCase: (mindMapId: string, body: { nodeId: string; studyId: string; note: string }) =>
    api.post(`/teaching-library/mind-maps/${mindMapId}/cases`, body).then(r => r.data),
  unlinkMindMapCase: (mindMapId: string, caseId: string) =>
    api.delete(`/teaching-library/mind-maps/${mindMapId}/cases/${caseId}`).then(r => r.data),
  createMindMap: (data: LibraryMindMapInput) => api.post('/teaching-library/mind-maps', data).then(r => r.data),
  updateMindMap: (id: string, data: LibraryMindMapInput) => api.patch(`/teaching-library/mind-maps/${id}`, data).then(r => r.data),
  deleteMindMap: (id: string) => api.delete(`/teaching-library/mind-maps/${id}`).then(r => r.data),
};
