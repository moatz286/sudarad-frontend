import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { libraryApi } from './library';

describe('libraryApi', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('public reads (extract envelope)', () => {
    it('getPosts hits the posts endpoint with no params when no category is given', async () => {
      mock.onGet('/teaching-library/posts').reply((config) => {
        expect(config.params).toEqual({});
        return [200, { data: [{ id: 'post-1' }] }];
      });

      const result = await libraryApi.getPosts();

      expect(result).toEqual([{ id: 'post-1' }]);
    });

    it('getPosts forwards the category filter as a query param', async () => {
      mock.onGet('/teaching-library/posts').reply((config) => {
        expect(config.params).toEqual({ category: 'chest' });
        return [200, { data: [{ id: 'post-1', category: 'chest' }] }];
      });

      const result = await libraryApi.getPosts('chest');

      expect(result).toEqual([{ id: 'post-1', category: 'chest' }]);
    });

    it('getPosts returns a bare-array response as-is (no envelope)', async () => {
      mock.onGet('/teaching-library/posts').reply(200, [{ id: 'post-2' }]);

      const result = await libraryApi.getPosts();

      expect(result).toEqual([{ id: 'post-2' }]);
    });

    it('getQuestions hits the questions endpoint and forwards category', async () => {
      mock.onGet('/teaching-library/questions').reply((config) => {
        expect(config.params).toEqual({ category: 'msk' });
        return [200, { data: [{ id: 'q1', category: 'msk' }] }];
      });

      const result = await libraryApi.getQuestions('msk');

      expect(result).toEqual([{ id: 'q1', category: 'msk' }]);
    });

    it('getMindMaps hits the mind-maps endpoint and forwards category', async () => {
      mock.onGet('/teaching-library/mind-maps').reply((config) => {
        expect(config.params).toEqual({ category: 'neuro' });
        return [200, { data: [{ id: 'mm1' }] }];
      });

      const result = await libraryApi.getMindMaps('neuro');

      expect(result).toEqual([{ id: 'mm1' }]);
    });

    it('getMindMaps with no category sends empty params', async () => {
      mock.onGet('/teaching-library/mind-maps').reply((config) => {
        expect(config.params).toEqual({});
        return [200, { data: [] }];
      });

      const result = await libraryApi.getMindMaps();

      expect(result).toEqual([]);
    });

    it('getPublicCases GETs the public endpoint and unwraps the envelope', async () => {
      mock.onGet('/teaching-library/public').reply(200, { data: [{ id: 'fav-1' }] });

      const result = await libraryApi.getPublicCases();

      expect(result).toEqual([{ id: 'fav-1' }]);
    });

    it('getMyFavorites GETs the favorites endpoint and unwraps the envelope', async () => {
      mock.onGet('/teaching-library/favorites').reply(200, { data: [{ id: 'fav-2' }] });

      const result = await libraryApi.getMyFavorites();

      expect(result).toEqual([{ id: 'fav-2' }]);
    });

    it('getSubscription unwraps a present subscription', async () => {
      mock.onGet('/teaching-library/subscription').reply(200, {
        data: { id: 'sub-1', plan: 'MONTHLY', isActive: true },
      });

      const result = await libraryApi.getSubscription();

      expect(result).toEqual({ id: 'sub-1', plan: 'MONTHLY', isActive: true });
    });

    it('getSubscription returns null as-is when the user has never subscribed', async () => {
      mock.onGet('/teaching-library/subscription').reply(200, null);

      const result = await libraryApi.getSubscription();

      expect(result).toBeNull();
    });
  });

  describe('favorites mutations', () => {
    it('addFavorite POSTs the studyId and notes and unwraps the response', async () => {
      mock.onPost('/teaching-library/favorites').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ studyId: 'study-1', notes: 'Interesting case' });
        return [201, { data: { id: 'fav-3', studyId: 'study-1', notes: 'Interesting case' } }];
      });

      const result = await libraryApi.addFavorite('study-1', 'Interesting case');

      expect(result).toEqual({ id: 'fav-3', studyId: 'study-1', notes: 'Interesting case' });
    });

    it('addFavorite sends undefined notes when omitted', async () => {
      mock.onPost('/teaching-library/favorites').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ studyId: 'study-2' });
        return [201, { data: { id: 'fav-4', studyId: 'study-2' } }];
      });

      await libraryApi.addFavorite('study-2');
    });

    it('removeFavorite DELETEs by favorite id and returns the raw response body', async () => {
      mock.onDelete('/teaching-library/favorites/fav-1').reply(200, { success: true });

      const result = await libraryApi.removeFavorite('fav-1');

      expect(result).toEqual({ success: true });
    });
  });

  describe('admin CRUD (raw passthrough, no envelope unwrapping)', () => {
    it('createPost POSTs the payload and returns the raw response body', async () => {
      mock.onPost('/teaching-library/posts').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ title: 'New post', content: 'Body' });
        return [201, { data: { id: 'post-3', title: 'New post', content: 'Body' } }];
      });

      const result = await libraryApi.createPost({ title: 'New post', content: 'Body' });

      expect(result).toEqual({ data: { id: 'post-3', title: 'New post', content: 'Body' } });
    });

    it('updatePost PATCHes the post by id', async () => {
      mock.onPatch('/teaching-library/posts/post-3').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ isPublished: true });
        return [200, { data: { id: 'post-3', isPublished: true } }];
      });

      const result = await libraryApi.updatePost('post-3', { isPublished: true });

      expect(result).toEqual({ data: { id: 'post-3', isPublished: true } });
    });

    it('deletePost DELETEs the post by id', async () => {
      mock.onDelete('/teaching-library/posts/post-3').reply(200, { success: true });

      const result = await libraryApi.deletePost('post-3');

      expect(result).toEqual({ success: true });
    });

    it('createQuestion POSTs to the questions endpoint', async () => {
      mock.onPost('/teaching-library/questions').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ question: 'What is this finding?', category: 'chest' });
        return [201, { data: { id: 'q-2' } }];
      });

      const result = await libraryApi.createQuestion({ question: 'What is this finding?', category: 'chest' });

      expect(result).toEqual({ data: { id: 'q-2' } });
    });

    it('updateQuestion PATCHes the question by id', async () => {
      mock.onPatch('/teaching-library/questions/q-2').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ isPremium: true });
        return [200, { data: { id: 'q-2', isPremium: true } }];
      });

      const result = await libraryApi.updateQuestion('q-2', { isPremium: true });

      expect(result).toEqual({ data: { id: 'q-2', isPremium: true } });
    });

    it('deleteQuestion DELETEs the question by id', async () => {
      mock.onDelete('/teaching-library/questions/q-2').reply(200, { success: true });

      const result = await libraryApi.deleteQuestion('q-2');

      expect(result).toEqual({ success: true });
    });

    it('createMindMap POSTs to the mind-maps endpoint', async () => {
      mock.onPost('/teaching-library/mind-maps').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ title: 'Stroke workup' });
        return [201, { data: { id: 'mm-2' } }];
      });

      const result = await libraryApi.createMindMap({ title: 'Stroke workup' });

      expect(result).toEqual({ data: { id: 'mm-2' } });
    });

    it('updateMindMap PATCHes the mind map by id', async () => {
      mock.onPatch('/teaching-library/mind-maps/mm-2').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ isPremium: false });
        return [200, { data: { id: 'mm-2', isPremium: false } }];
      });

      const result = await libraryApi.updateMindMap('mm-2', { isPremium: false });

      expect(result).toEqual({ data: { id: 'mm-2', isPremium: false } });
    });

    it('deleteMindMap DELETEs the mind map by id', async () => {
      mock.onDelete('/teaching-library/mind-maps/mm-2').reply(200, { success: true });

      const result = await libraryApi.deleteMindMap('mm-2');

      expect(result).toEqual({ success: true });
    });
  });
});
