// Barrel exports (kept minimal; each module exports its own surface)
export { callLLM, LLMUnavailableError } from "./llm";
export type { CallLLMOptions } from "./llm";

export { extractSchema, matchSchema, explainSchema, substituteSchema, scheduleSchema, medicineLineSchema, taskSchemas } from "./schemas";
export type { MedicineLine, ExtractResult, MatchItem, MatchResult, Explanation, Substitute, ScheduleResult, TaskName } from "./schemas";

export { matchBrand, matchAll, findJanAushadhi, normalize } from "./matcher";

export { t, setLang, getLang, allKeys } from "./i18n";
export type { Lang } from "./i18n";

export { buyLinkFor, janAushadhiSearchLink } from "./buyLinks";

export { buildScheduleItem, buildSchedule } from "./schedule";
export type { ScheduleInput, ScheduleDay } from "./schedule";
