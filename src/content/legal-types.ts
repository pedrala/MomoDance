export type LegalSection = { heading?: string; body: string };

export type TermsDoc = {
  title: string;
  meta: string;
  sections: LegalSection[];
};

export type PrivacyDoc = {
  title: string;
  intro: string;
  sections: LegalSection[];
  effective: string;
};
