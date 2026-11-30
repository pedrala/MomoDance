import type { TermsDoc } from "./legal-types";
import { TERMS_EN } from "./legal/terms-en";
import { TERMS_JA } from "./legal/terms-ja";
import { TERMS_KO } from "./legal/terms-ko";

export function getTerms(locale: string): TermsDoc {
  switch (locale) {
    case "en":
      return TERMS_EN;
    case "ja":
      return TERMS_JA;
    default:
      return TERMS_KO;
  }
}
