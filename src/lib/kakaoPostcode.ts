/** Kakao 우편번호 서비스 — https://postcode.map.kakao.com/guide */

const SCRIPT_ID = "kakao-postcode-v2";
const SCRIPT_SRC =
  "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

export type KakaoPostcodeData = {
  zonecode: string;
  address: string;
  roadAddress: string;
  jibunAddress: string;
  userSelectedType: "R" | "J" | string;
  bname: string;
  buildingName: string;
  apartment: string;
};

type PostcodeConstructor = new (options: {
  oncomplete: (data: KakaoPostcodeData) => void;
  onclose?: (state: string) => void;
}) => { open: () => void };

declare global {
  interface Window {
    kakao?: {
      Postcode: PostcodeConstructor;
    };
  }
}

let loading: Promise<void> | null = null;

export function loadKakaoPostcode(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("window unavailable"));
  }
  if (window.kakao?.Postcode) return Promise.resolve();
  if (loading) return loading;

  loading = new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () =>
        reject(new Error("Kakao Postcode script failed")),
      );
      if (window.kakao?.Postcode) resolve();
      return;
    }
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error("Kakao Postcode script failed"));
    };
    document.head.appendChild(script);
  });

  return loading;
}

/** sample6 스타일: 선택 주소 + 도로명 참고항목 */
export function composeKakaoAddress(data: KakaoPostcodeData): string {
  let addr =
    data.userSelectedType === "R" ? data.roadAddress : data.jibunAddress;
  if (!addr) addr = data.address || "";

  let extra = "";
  if (data.userSelectedType === "R") {
    if (data.bname && /[동로가]$/.test(data.bname)) {
      extra += data.bname;
    }
    if (data.buildingName && data.apartment === "Y") {
      extra += extra ? `, ${data.buildingName}` : data.buildingName;
    }
    if (extra) extra = ` (${extra})`;
  }

  const zonecode = (data.zonecode || "").trim();
  const line = `${addr}${extra}`.trim();
  return zonecode ? `[${zonecode}] ${line}` : line;
}

export async function openKakaoPostcode(
  onComplete: (data: KakaoPostcodeData) => void,
): Promise<void> {
  await loadKakaoPostcode();
  if (!window.kakao?.Postcode) {
    throw new Error("Kakao Postcode unavailable");
  }
  new window.kakao.Postcode({
    oncomplete: onComplete,
  }).open();
}
