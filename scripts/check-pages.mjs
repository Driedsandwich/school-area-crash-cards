import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { server, url } = await serve();

async function get(address, contentType, status = 200) {
  const target = new URL(address, url);
  assert.ok(target.href.startsWith(url), target.href);
  const response = await fetch(target, { redirect: 'error' });
  assert.equal(response.status, status, target.pathname);
  assert.equal(response.headers.get('content-type')?.split(';')[0], contentType, target.pathname);
  return response;
}

try {
  const apiIndex = new URL('api/v1/index.json', url);
  const [home, index, llms, openapi] = await Promise.all([
    get('', 'text/html').then(response => response.text()),
    get(apiIndex, 'application/json').then(response => response.json()),
    get('llms.txt', 'text/plain').then(response => response.text()),
    get('openapi.json', 'application/json').then(response => response.json()),
  ]);
  assert.match(home, /歩行者・自転車事故カルテ/);
  assert.equal(openapi.openapi, '3.1.0');
  const publishedApi = new URL(`${openapi.servers[0].url}/`);
  const publishedRoot = new URL('../../', publishedApi);
  assert.equal(publishedRoot.protocol, 'https:');
  assert.equal(publishedRoot.pathname, new URL(url).pathname);
  const localMime = path => path.endsWith('.json') ? 'application/json' : path.endsWith('.txt') ? 'text/plain' : 'text/html';

  const indexLinks = [...Object.values(index.endpoints), ...Object.values(index.cards), ...Object.values(index.documentation)];
  for (const link of indexLinks) await get(new URL(link, apiIndex), localMime(link));

  let cardRequests = 0;
  for (const [areaId, link] of Object.entries(index.cards)) {
    assert.ok(areaId.includes(':'));
    assert.ok(link.includes(areaId));
    const cards = await Promise.all([link, link.replaceAll(':', '%3A')].map(async path => (
      (await get(new URL(path, apiIndex), 'application/json')).json()
    )));
    assert.equal(cards[0].area.area_id, areaId);
    assert.deepEqual(cards[1], cards[0]);
    cardRequests += cards.length;
  }

  const openapiPaths = Object.entries(openapi.paths);
  let openapiUrls = 0;
  for (const [path, operations] of openapiPaths) {
    assert.deepEqual(Object.keys(operations), ['get']);
    const paths = path.includes('{area_id}')
      ? Object.keys(index.cards).map(id => path.replace('{area_id}', id)) : [path];
    for (const concrete of paths) {
      await (await get(new URL(`api/v1${concrete}`, url), 'application/json')).json();
      openapiUrls++;
    }
  }

  const llmsLinks = [...llms.matchAll(/^\s*- \[[^\]]+\]\((https:\/\/[^)]+)\)/gm)].map(([, link]) => link);
  assert.ok(llmsLinks.includes(publishedRoot.href));
  for (const link of llmsLinks) {
    assert.ok(link.startsWith(publishedRoot.href), link);
    await get(link.slice(publishedRoot.href.length), localMime(link));
  }

  const missingPaths = ['api/v1/cards/unknown.json', 'missing/deep/path/'];
  const custom404 = await (await get('404.html', 'text/html')).text();
  const returnPath = custom404.match(/href="([^"]+)">作品のトップへ戻る<\/a>/)?.[1];
  assert.ok(returnPath);
  const mime404 = { stylesheet: 'text/css', icon: 'image/svg+xml' };
  const assets404 = [...custom404.matchAll(/<link rel="(stylesheet|icon)"[^>]+href="([^"]+)"/g)];
  assert.ok(assets404.some(([, rel]) => rel === 'stylesheet') && assets404.some(([, rel]) => rel === 'icon'));
  for (const path of missingPaths) {
    const response = await get(path, 'text/html', 404);
    assert.equal(await response.text(), custom404);
    const returnUrl = new URL(returnPath, response.url);
    assert.equal(returnUrl.href, url);
    assert.equal(await (await get(returnUrl, 'text/html')).text(), home);
    for (const [, rel, href] of assets404) await get(new URL(href, response.url), mime404[rel]);
  }

  console.log(JSON.stringify({
    base_path: new URL(url).pathname,
    index_links_checked: indexLinks.length,
    card_urls_checked: cardRequests,
    openapi_paths_checked: openapiPaths.length,
    openapi_urls_checked: openapiUrls,
    llms_links_checked: llmsLinks.length,
    custom_404_paths_checked: missingPaths.length,
    return_path: returnPath,
  }, null, 2));
} finally {
  await new Promise(resolve => server.close(resolve));
}
