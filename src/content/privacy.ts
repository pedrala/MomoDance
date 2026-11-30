import type { PrivacyDoc } from "./legal-types";
import { PRIVACY_EN } from "./legal/privacy-en";
import { PRIVACY_JA } from "./legal/privacy-ja";
import { PRIVACY_KO } from "./legal/privacy-ko";

export function getPrivacy(locale: string): PrivacyDoc {
  switch (locale) {
    case "en":
      return PRIVACY_EN;
    case "ja":
      return PRIVACY_JA;
    default:
      return PRIVACY_KO;
  }
}
