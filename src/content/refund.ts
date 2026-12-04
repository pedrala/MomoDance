import type { TermsDoc } from "./legal-types";
import { REFUND_EN } from "./legal/refund-en";
import { REFUND_JA } from "./legal/refund-ja";
import { REFUND_KO } from "./legal/refund-ko";

export function getRefund(locale: string): TermsDoc {
  switch (locale) {
    case "en":
      return REFUND_EN;
    case "ja":
      return REFUND_JA;
    default:
      return REFUND_KO;
  }
}
