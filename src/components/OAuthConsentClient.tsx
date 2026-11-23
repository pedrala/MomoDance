"use client";

import { useSearchParams } from "next/navigation";
import OAuthConsent from "@/components/OAuthConsent";

export default function OAuthConsentClient() {
  const params = useSearchParams();
  const provider = (params.get("provider") || "").toLowerCase();
  const state = params.get("state") || "";
  return <OAuthConsent provider={provider} state={state} />;
}
