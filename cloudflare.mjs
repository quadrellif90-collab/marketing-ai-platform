import html from './src/studio-native.html';
import css from './src/studio-native.css';
import { readerAssets } from './cloud-assets/catalog-reader-assets.generated.mjs';
import { nativeStudio, setStudioAssets } from './src/studio-native.mjs';
import { nativeMcp } from './src/native-mcp.mjs';
import { setCatalogReaderAssets } from './src/catalog-readers.mjs';
import { observeStudio, readinessPath, studioReadiness } from './src/studio-diagnostics.mjs';
import { studioHandoff } from './src/studio-handoff.mjs';
import { canonicalOrigin } from './src/canonical.mjs';
import { pwaAsset } from './src/presentation.mjs';

setStudioAssets({ html, css });
setCatalogReaderAssets(readerAssets);

const releaseVersion = '0.6.0';
const noStore = { 'cache-control': 'no-store' };
const mcpToken = /^[0-9a-f]{64}$/;

// Cloudflare Worker for Studio55: static assets come from the ASSETS binding,
// everything under /laboratorio/ and /health is handled here.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const revision = env.APP_REVISION ?? 'local';
    const diagnostics = observeStudio(url.pathname, revision, { DB: env.DB });
    const done = async response => {
      const completed = diagnostics.complete(response);
      await diagnostics.settle();
      return completed;
    };
    try {
      if (url.pathname === '/health' && ['GET', 'HEAD'].includes(request.method)) {
        return await done(Response.json({ status: 'ok', version: releaseVersion, revision }, { headers: noStore }));
      }
      if (url.pathname === readinessPath) return await done(await studioReadiness(request, env));
      if (url.pathname === '/mcp') {
        return await done(await nativeMcp(request,
          (path, token) => nativeStudio(new Request(url.origin + '/laboratorio/api/' + path), env, undefined, token, diagnostics),
          { tokenPattern: mcpToken }));
      }
      if (['GET', 'HEAD'].includes(request.method) && ['/icon-192.png', '/icon-512.png', '/manifest.webmanifest'].includes(url.pathname)) {
        const asset = pwaAsset(url.pathname, revision);
        if (asset) return await done(asset);
      }
      const handoff = studioHandoff(request, canonicalOrigin);
      if (handoff) return await done(handoff);
      const result = await nativeStudio(request, env, undefined, undefined, diagnostics);
      if (result) return await done(result);
      if (env.ASSETS) {
        const asset = await env.ASSETS.fetch(request);
        if (asset && asset.status !== 404) return asset;
      }
      return await done(Response.json({ error: 'Pagina non trovata.' }, { status: 404, headers: noStore }));
    } catch {
      return await done(Response.json({ error: 'Servizio temporaneamente non disponibile. Riprova tra poco.' }, { status: 503, headers: noStore }));
    }
  }
};
