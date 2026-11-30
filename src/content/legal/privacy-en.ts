import type { PrivacyDoc } from "../legal-types";

export const PRIVACY_EN: PrivacyDoc = {
  title: "Privacy Policy",
  intro:
    'momodance (the “Company”) complies with laws on personal information, including the Act on Promotion of Information and Communications Network Utilization and Information Protection and the Personal Information Protection Act, and has established this privacy policy to protect users’ rights. This policy explains how personal information is used and what measures the Company takes. Revisions will be announced on the website (or by individual notice).',
  sections: [
    {
      heading: "1. Items Collected and Collection Methods",
      body:
        "A. Items collected\nFor signup, guest purchase, consultation, and abuse prevention, we collect:\n- Required: name, ID, password, email, phone, address, IP address, payment records\n- Optional: gender, date of birth, referrer ID (for personalized services)\n- Automatically collected: Android/iOS version, phone model\n\n- Facebook easy signup — Required: email and related Facebook signup info; Optional: if any\n- KakaoTalk easy signup — Required: Kakao account (email), profile (nickname/photo), KakaoTalk channel add status/history, name\n- Naver easy signup — Required: user identifier; Optional: name, email, nickname, profile photo, gender, birthday, age range\n\nB. Methods\nEssential information is collected online at signup. Surveys or events may optionally request information for statistics or prizes. Sensitive information (race, ideology, origin, political views, crime records, health, sexual life, etc.) is not collected without prior consent when unavoidable.",
    },
    {
      heading: "2. Purposes of Collection and Use",
      body:
        "A. New service development — Prioritize and choose content using provided information.\nB. Member management — Identity verification, fraud prevention, signup intent, age checks, parental consent for under-14s, complaints, notices.\nC. Marketing/ads — Event info, tailored services, demographic ads, usage statistics.\nD. App shopping API communication and personalized app services.\nE. Delivery (purchase/refund/cancel/exchange) — Recipient name, contacts, address.",
    },
    {
      heading: "3. Retention and Use Period",
      body:
        "Personal information is destroyed without delay when purposes are achieved, except:\nA. Internal policy — Abuse records: 1 year from the abuse date.\nB. Law — Contract/withdrawal records: 5 years; payment/supply records: 5 years; complaint/dispute records: 3 years (E-Commerce Consumer Protection Act); visit/log records: 3 months (Protection of Communications Secrets Act).",
    },
    {
      heading: "4. Destruction Procedures and Methods",
      body:
        "When purposes are achieved, information is destroyed without delay.\nA. Procedure — Moved to a separate DB (or file) and stored for the retention period, then destroyed; not used for other purposes except by law.\nB. Methods — Paper: shred or incinerate; electronic files: irreversible technical deletion.\n\nUsers may request deletion at pedralation@gmail.com.",
    },
    {
      heading: "5. Provision to Third Parties",
      body:
        "Within the scope consented at signup:\n- Recipient: Kakao Corp.\n- Purpose: KakaoTalk Plus Friend mini service\n- Items: mobile number\n- Retention: until withdrawal\nOtherwise not provided externally, except with prior consent or when required by law/investigation procedures.",
    },
    {
      heading: "6. Outsourcing of Processing",
      body:
        "Processing is outsourced under contracts that require safe management.\nTrustee / work / retention:\n[CJ Logistics]: delivery / until contract end\n[ConnectWave]: customer DB ops / until contract end\n[KCP]: payments / until contract end\nSnap Company: new services, tailored offers, events/ads / name, ID, mobile, gender, age / until withdrawal or statutory period\n↳ Notification sub-processor: Bloom AI Co., Ltd.",
    },
    {
      heading: "7. Rights of Users and Legal Representatives",
      body:
        "A. Users/legal reps may view, correct, or withdraw consent for themselves or children under 14 at any time.\nB. Via My Page after login (edit profile / withdraw) or by contacting the privacy officer in writing, by phone, or email.\nC. While correction is pending, data is not used/provided; third parties already given incorrect data are notified of corrections.\nD. Deleted data is handled per Section 3 and not used otherwise.",
    },
    {
      heading: "8. Cookies",
      body:
        "Cookies store and retrieve information for personalized services.\nA. Purposes — Analyze visits, preferences, event participation for targeted marketing.\nB. Control — Browsers can allow all, ask each time, or refuse cookies.\nC. Refusal may limit services. Example (Internet Explorer): Tools > Internet Options > Privacy.",
    },
    {
      heading: "9. Technical and Administrative Safeguards",
      body:
        "A. Technical — Encryption; password protection; antivirus; SSL/SET; intrusion detection/blocking. Users must not disclose personal info; the Company is not liable for leaks from phishing or public internet use despite encryption.\nB. Administrative — Minimize staff with access; security pledges and training; separate servers; controlled facilities. Users must manage their own ID/password.",
    },
    {
      heading: "10. Privacy Officer",
      body:
        "Name: Oh Geon\nPhone: -\nEmail: pedralation@gmail.com\nThe Company is responsible for incidents contrary to stated protections, but not for unforeseen network attacks or disputes from user posts despite technical measures.",
    },
    {
      heading: "11. Privacy Complaint Service",
      body:
        "Privacy complaint contact: Oh Geon\nPhone: -\nEmail: pedralation@gmail.com\nReport issues to the officer/team for prompt replies. Other resources: Personal Dispute Mediation Committee; ePrivacy Mark Committee; Supreme Prosecutors’ Office Internet Crime Investigation Center; Cyber Terror Response Center.",
    },
    {
      heading: "12. Duty to Notify",
      body:
        "A. This policy is posted on the homepage for easy access.\nB. Material changes due to law, policy, or security technology will be announced before taking effect.\nC. Contents may change; please check whenever you visit.",
    },
  ],
  effective: "This policy takes effect as of November 7, 2022.",
};
