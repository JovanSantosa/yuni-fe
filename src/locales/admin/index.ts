import { commonLocales } from "./common";
import { opsLocales } from "./ops";
import { inventoryLocales } from "./inventory";
import { systemLocales } from "./system";

export type AdminLocaleKey = keyof typeof commonLocales;

export const adminMessagesMap = {
  id: {
    ...commonLocales.id,
    ...opsLocales.id,
    ...inventoryLocales.id,
    ...systemLocales.id,
  },
  en: {
    ...commonLocales.en,
    ...opsLocales.en,
    ...inventoryLocales.en,
    ...systemLocales.en,
  },
  "zh-TW": {
    ...commonLocales["zh-TW"],
    ...opsLocales["zh-TW"],
    ...inventoryLocales["zh-TW"],
    ...systemLocales["zh-TW"],
  },
  vi: {
    ...commonLocales.vi,
    ...opsLocales.vi,
    ...inventoryLocales.vi,
    ...systemLocales.vi,
  },
  th: {
    ...commonLocales.th,
    ...opsLocales.th,
    ...inventoryLocales.th,
    ...systemLocales.th,
  },
} as const;
