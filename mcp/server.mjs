import { readFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createCalculator, DEFAULT_CONDITIONS, validateConditions } from '../site/assets/calculator.js';

const api = new URL('../site/api/v1/', import.meta.url);
const [areas, crashes] = await Promise.all(['areas.json', 'crashes.json'].map(async name => (
  JSON.parse(await readFile(new URL(name, api), 'utf8'))
)));
const calc = createCalculator(areas, crashes);
const server = new McpServer({ name: 'school-area-crash-cards', version: '1.0.0' });
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const areaId = z.string().regex(/^(es|jh):37201:[A-Z0-9]+$/).describe('学区 ID。list_areas から取得。');
const year = z.number().int().min(1900).max(9999);
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const conditions = z.object({
  years: z.object({ from: year, to: year }).strict().describe('事故の発生年。両端を含む。'),
  weekdays_only: z.boolean().describe('true は月〜金かつ祝日当日以外。'),
  time_bands: z.array(z.object({
    id: z.string().min(1),
    start: z.string().regex(time),
    end: z.string().regex(/^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/),
  }).strict()).describe('日本時間。開始を含み、終了を含まない。日をまたぐ時間帯は分割。'),
  modes: z.array(z.enum(['ped', 'bicycle', 'ebike'])).describe('歩行者、自転車、駆動補助機付自転車。'),
}).strict().optional().describe('省略時は2025年発生・平日・朝07:00–09:00と夕14:00–18:00・3形態。');

function respond(operation) {
  try {
    const value = operation();
    return { structuredContent: value, content: [{ type: 'text', text: JSON.stringify(value) }] };
  } catch (error) {
    return { isError: true, content: [{ type: 'text', text: error.message }] };
  }
}

server.registerTool('list_areas', {
  description: '高松市の2023年度学区の学校名・学校コード・学区 ID を返す。List school areas in Takamatsu.',
  inputSchema: z.object({ kind: z.enum(['es', 'jh']).optional().describe('es=小学校区、jh=中学校区。省略時は両方。') }).strict(),
  annotations,
}, ({ kind }) => respond(() => calc.listAreas(kind)));

server.registerTool('area_card', {
  description: '学区と条件から事故地点・確定件数・市全体の割当保留・出典・根拠 ID を返す。Read one inspection card.',
  inputSchema: z.object({ area_id: areaId, conditions }).strict(),
  annotations,
}, ({ area_id, conditions: selected = DEFAULT_CONDITIONS }) => respond(() => {
  validateConditions(selected);
  return calc.card(area_id, selected);
}));

server.registerTool('compare_areas', {
  description: '指定学区の事故件数と内訳を同条件で返す。Compare counts without summing across school levels.',
  inputSchema: z.object({ area_ids: z.array(areaId).min(2).max(areas.areas.length), conditions }).strict(),
  annotations,
}, ({ area_ids, conditions: selected = DEFAULT_CONDITIONS }) => respond(() => {
  if (new Set(area_ids).size !== area_ids.length) throw new Error('学区 ID の重複があります。');
  validateConditions(selected);
  return calc.compare(area_ids, selected);
}));

await server.connect(new StdioServerTransport());
