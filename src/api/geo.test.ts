import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { autocompleteAddress, getPlace, reverseGeocode } from './geo';

describe('geo api', () => {
  let mock: MockAdapter;
  beforeEach(() => { mock = new MockAdapter(api); });
  afterEach(() => mock.restore());

  it('autocomplete sends query, session token and language, unwraps the envelope', async () => {
    mock.onGet('/geo/autocomplete').reply((cfg) => {
      expect(cfg.params).toEqual({ q: 'khar', sessionToken: 's1', language: 'en' });
      return [200, { data: [{ placeId: 'p', text: 'Khartoum', mainText: 'Khartoum', secondaryText: '' }] }];
    });
    expect((await autocompleteAddress('khar', 's1', 'en'))[0].placeId).toBe('p');
  });

  it('getPlace url-encodes the place id', async () => {
    mock.onGet('/geo/place/a%2Fb').reply(200, { address: 'X', latitude: 1, longitude: 2 });
    expect((await getPlace('a/b', 's1', 'ar')).latitude).toBe(1);
  });

  it('reverseGeocode passes coordinates', async () => {
    mock.onGet('/geo/reverse').reply((cfg) => {
      expect(cfg.params).toMatchObject({ lat: 15.5, lng: 32.5 });
      return [200, { address: 'Street', latitude: 15.5, longitude: 32.5 }];
    });
    expect((await reverseGeocode(15.5, 32.5, 'en')).address).toBe('Street');
  });
});
