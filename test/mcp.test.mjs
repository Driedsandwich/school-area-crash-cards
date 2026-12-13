import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createCalculator, DEFAULT_CONDITIONS } from '../site/assets/calculator.js';

const es = 'es:37201:B137220100014';
const jh = 'jh:37201:C137220100030';
const api = new URL('../site/api/v1/', import.meta.url);
const fromApi = async name => JSON.parse(await readFile(new URL(name, api), 'utf8'));
let client, calculator;

beforeAll(async () => {
  const [areas, crashes] = await Promise.all([fromApi('areas.json'), fromApi('crashes.json')]);
  calculator = createCalculator(areas, crashes);
  client = new Client({ name: 'crash-cards-stdio-test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../mcp/server.mjs', import.meta.url))],
  });
  await client.connect(transport);
}, 20_000);

afterAll(async () => client?.close());

test('stdio announces the three requested read-only tools', async () => {
  const { tools } = await client.listTools();
  expect(tools.map(tool => tool.name)).toEqual(['list_areas', 'area_card', 'compare_areas']);
  expect(tools.every(tool => tool.annotations.readOnlyHint && !tool.annotations.openWorldHint)).toBe(true);
});

test('list_areas returns real junior high school codes and source evidence', async () => {
  const result = await client.callTool({ name: 'list_areas', arguments: { kind: 'jh' } });
  expect(result.isError).toBeFalsy();
  expect(result.structuredContent).toEqual(calculator.listAreas('jh'));
  expect(result.structuredContent.areas).toHaveLength(22);
});

test('area_card default matches the published static card over stdio', async () => {
  const result = await client.callTool({ name: 'area_card', arguments: { area_id: es } });
  expect(result.isError).toBeFalsy();
  expect(result.structuredContent).toEqual(await fromApi(`cards/${es}.json`));
  expect(JSON.parse(result.content[0].text)).toEqual(result.structuredContent);
});

test('compare_areas honors custom conditions and retains school-level gaps', async () => {
  const conditions = { ...DEFAULT_CONDITIONS, time_bands: DEFAULT_CONDITIONS.time_bands.slice(0, 1), modes: ['ped'] };
  const result = await client.callTool({
    name: 'compare_areas', arguments: { area_ids: [es, jh], conditions },
  });
  expect(result.isError).toBeFalsy();
  expect(result.structuredContent).toEqual(calculator.compare([es, jh], conditions));
  expect(Object.keys(result.structuredContent.gaps_by_kind)).toEqual(['es', 'jh']);
});

test('incorrect time ranges and repeated area IDs return tool errors', async () => {
  const conditions = { ...DEFAULT_CONDITIONS, time_bands: [{ id: 'reverse', start: '09:00', end: '07:00' }] };
  const badTime = await client.callTool({ name: 'area_card', arguments: { area_id: es, conditions } });
  const repeated = await client.callTool({ name: 'compare_areas', arguments: { area_ids: [es, es] } });
  expect(badTime.isError).toBe(true);
  expect(repeated.isError).toBe(true);
});
