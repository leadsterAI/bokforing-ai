// One Swedish line per v1 endpoint, keyed "METHOD path" as in DocsApi's ENDPOINTS (paths after
// /api/v1). Written from the summaries in the app's OpenAPI spec (public/api/v1/openapi.json).
import { SUMMARIES_1 } from './part1'
import { SUMMARIES_2 } from './part2'
import { SUMMARIES_3 } from './part3'

export const SUMMARIES: Record<string, string> = { ...SUMMARIES_1, ...SUMMARIES_2, ...SUMMARIES_3 }
