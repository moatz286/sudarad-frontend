/**
 * Emotion style caches for MUI components, needed because MUI's CSS-in-JS
 * doesn't auto-flip for RTL the way Tailwind's logical utilities do.
 * `cacheLtr` is the default; `cacheRtl` runs the `stylis-plugin-rtl`
 * transform so MUI components render mirrored when the app is in Arabic.
 * Consumers pick one based on the current language and wrap MUI's
 * `<CacheProvider>` with it.
 */
import createCache from '@emotion/cache';
import rtlPlugin from 'stylis-plugin-rtl';
import { prefixer } from 'stylis';

export const cacheLtr = createCache({ key: 'mui-ltr' });

export const cacheRtl = createCache({
  key: 'mui-rtl',
  stylisPlugins: [prefixer, rtlPlugin],
});
