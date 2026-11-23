/** Kakao 우편번호 서비스 — https://postcode.map.kakao.com/guide */

const SCRIPT_ID = "kakao-postcode-v2";
const SCRIPT_SRC =
  "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
const LAYER_ID = "kakao-postcode-layer";
const BACKDROP_ID = "kakao-postcode-backdrop";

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

type PostcodeInstance = {
  open: () => void;
  embed: (element: HTMLElement) => void;
};

type PostcodeConstructor = new (options: {
  oncomplete: (data: KakaoPostcodeData) => void;
  onclose?: (state: string) => void;
  width?: string | number;
  height?: string | number;
}) => PostcodeInstance;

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

let resizeHandler: (() => void) | null = null;

function closePostcodeLayer() {
  const backdrop = document.getElementById(BACKDROP_ID);
  const layer = document.getElementById(LAYER_ID);
  if (backdrop) backdrop.style.display = "none";
  if (layer) {
    layer.style.display = "none";
    const closeBtn = layer.querySelector("button");
    layer.replaceChildren();
    if (closeBtn) layer.appendChild(closeBtn);
  }
  if (resizeHandler) {
    window.removeEventListener("resize", resizeHandler);
    resizeHandler = null;
  }
}

function ensurePostcodeLayer(): HTMLElement {
  let backdrop = document.getElementById(BACKDROP_ID);
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = BACKDROP_ID;
    Object.assign(backdrop.style, {
      display: "none",
      position: "fixed",
      inset: "0",
      zIndex: "9998",
      background: "rgba(15, 15, 20, 0.45)",
    });
    backdrop.addEventListener("click", () => closePostcodeLayer());
    document.body.appendChild(backdrop);
  }

  let layer = document.getElementById(LAYER_ID);
  if (!layer) {
    layer = document.createElement("div");
    layer.id = LAYER_ID;
    Object.assign(layer.style, {
      display: "none",
      position: "fixed",
      overflow: "hidden",
      zIndex: "9999",
      WebkitOverflowScrolling: "touch",
      background: "#fff",
      borderRadius: "8px",
      boxShadow: "0 16px 48px rgba(0,0,0,0.28)",
    });

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "닫기");
    closeBtn.textContent = "×";
    Object.assign(closeBtn.style, {
      position: "absolute",
      right: "8px",
      top: "6px",
      zIndex: "2",
      width: "32px",
      height: "32px",
      border: "none",
      borderRadius: "999px",
      background: "rgba(0,0,0,0.06)",
      cursor: "pointer",
      fontSize: "20px",
      lineHeight: "1",
      color: "#222",
    });
    closeBtn.addEventListener("click", () => closePostcodeLayer());
    layer.appendChild(closeBtn);

    document.body.appendChild(layer);
  }

  return layer;
}

function positionPostcodeLayer(layer: HTMLElement) {
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const width = Math.min(480, Math.max(300, vw - 32));
  const height = Math.min(560, Math.max(400, vh - 80));
  layer.style.width = `${width}px`;
  layer.style.height = `${height}px`;
  layer.style.left = `${Math.max(0, (vw - width) / 2)}px`;
  layer.style.top = `${Math.max(16, (vh - height) / 2)}px`;
}

/** 페이지 안 레이어(iframe embed)로 우편번호 창을 띄웁니다. 새 탭/팝업 차단 없음. */
export async function openKakaoPostcode(
  onComplete: (data: KakaoPostcodeData) => void,
): Promise<void> {
  await loadKakaoPostcode();
  if (!window.kakao?.Postcode) {
    throw new Error("Kakao Postcode unavailable");
  }

  const layer = ensurePostcodeLayer();
  const backdrop = document.getElementById(BACKDROP_ID);
  // keep close button; clear previous iframe content under it
  const closeBtn = layer.querySelector("button");
  layer.replaceChildren();
  if (closeBtn) layer.appendChild(closeBtn);

  const embedHost = document.createElement("div");
  Object.assign(embedHost.style, {
    width: "100%",
    height: "100%",
    paddingTop: "40px",
    boxSizing: "border-box",
  });
  layer.appendChild(embedHost);

  positionPostcodeLayer(layer);
  if (backdrop) backdrop.style.display = "block";
  layer.style.display = "block";

  new window.kakao.Postcode({
    oncomplete: (data) => {
      closePostcodeLayer();
      onComplete(data);
    },
    onclose: () => {
      closePostcodeLayer();
    },
    width: "100%",
    height: "100%",
  }).embed(embedHost);

  if (resizeHandler) window.removeEventListener("resize", resizeHandler);
  resizeHandler = () => {
    if (layer.style.display !== "none") positionPostcodeLayer(layer);
  };
  window.addEventListener("resize", resizeHandler);
}
