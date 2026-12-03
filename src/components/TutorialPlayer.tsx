"use client";

import { MutableRefObject, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

export type TutorialControl = {
  seekTo(seconds: number): void;
};

/** The small part of the YouTube IFrame Player API this component uses. */
type YTPlayer = {
  getCurrentTime(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
  getAvailablePlaybackRates(): number[];
  setPlaybackRate(rate: number): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
};

type YTNamespace = {
  Player: new (
    element: HTMLIFrameElement,
    options: {
      events: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onPlaybackRateChange?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYING = 1;
const ENDED = 0;
const DEFAULT_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

let apiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise<YTNamespace>((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        if (window.YT) resolve(window.YT);
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        apiPromise = null;
        reject(new Error("YouTube API failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}

const chipClass =
  "rounded-md border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";
const chipIdle =
  "border-studio-lavender bg-white text-studio-charcoal hover:bg-studio-mist";
const chipActive = "border-pink-deep bg-pink-deep text-white";

/**
 * The tutorial video with speed control and A-B section repeat.
 *
 * The iframe is rendered straight away so the video shows the moment the tab opens.
 * Controls attach to that same iframe once the YouTube API script has loaded.
 */
export default function TutorialPlayer({
  videoId,
  title,
  onTime,
  controlRef,
}: {
  videoId: string;
  title: string;
  /** Called about four times a second with the current playback time in seconds */
  onTime?: (seconds: number) => void;
  /** Lets the parent jump to a time in the video once the player is ready */
  controlRef?: MutableRefObject<TutorialControl | null>;
}) {
  const t = useTranslations("community");
  const frameRef = useRef<HTMLIFrameElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [rates, setRates] = useState<number[]>(DEFAULT_RATES);
  const [rate, setRate] = useState(1);
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [loopOn, setLoopOn] = useState(false);
  const [error, setError] = useState("");

  // The player events fire outside React, so they read the latest loop from a ref.
  const loopRef = useRef({ on: false, start: null as number | null, end: null as number | null });
  useEffect(() => {
    loopRef.current = { on: loopOn, start, end };
  }, [loopOn, start, end]);

  useEffect(() => {
    let cancelled = false;
    const frame = frameRef.current;
    if (!frame) return;
    setReady(false);
    playerRef.current = null;

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        const player = new YT.Player(frame, {
          events: {
            onReady: () => {
              if (cancelled) return;
              playerRef.current = player;
              const available = player.getAvailablePlaybackRates?.();
              if (Array.isArray(available) && available.length > 0) {
                setRates(DEFAULT_RATES.filter((value) => available.includes(value)));
              }
              setRate(player.getPlaybackRate?.() ?? 1);
              setReady(true);
            },
            onPlaybackRateChange: (event) => {
              if (!cancelled) setRate(event.data);
            },
            onStateChange: (event) => {
              // A section that runs to the very end of the video still has to repeat.
              const loop = loopRef.current;
              if (!cancelled && event.data === ENDED && loop.on && loop.start != null) {
                player.seekTo(loop.start, true);
                player.playVideo();
              }
            },
          },
        });
      })
      .catch(() => {
        // Without the API the plain video still plays; only the extra controls are off.
      });

    return () => {
      cancelled = true;
      playerRef.current = null;
    };
  }, [videoId]);

  // Let the parent show things in step with the video (the move notes under it).
  const onTimeRef = useRef(onTime);
  useEffect(() => {
    onTimeRef.current = onTime;
  }, [onTime]);

  useEffect(() => {
    if (!ready) return;
    const player = playerRef.current;
    if (controlRef) {
      controlRef.current = {
        seekTo(seconds) {
          player?.seekTo(seconds, true);
          player?.playVideo();
        },
      };
    }
    const timer = window.setInterval(() => {
      const current = playerRef.current;
      if (current) onTimeRef.current?.(current.getCurrentTime());
    }, 250);
    return () => {
      window.clearInterval(timer);
      if (controlRef) controlRef.current = null;
    };
  }, [ready, controlRef]);

  // Jump back to the start whenever playback reaches the end of the repeated section.
  useEffect(() => {
    if (!ready || !loopOn || start == null || end == null) return;
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (!player || player.getPlayerState() !== PLAYING) return;
      const now = player.getCurrentTime();
      if (now >= end - 0.05 || now < start - 0.5) player.seekTo(start, true);
    }, 80);
    return () => window.clearInterval(timer);
  }, [ready, loopOn, start, end]);

  function chooseRate(value: number) {
    playerRef.current?.setPlaybackRate(value);
    setRate(value);
  }

  function markStart() {
    const player = playerRef.current;
    if (!player) return;
    const now = player.getCurrentTime();
    setError("");
    if (end != null && now >= end - 0.2) {
      setError(t("tutorialEndAfterStart"));
      return;
    }
    setStart(now);
  }

  function markEnd() {
    const player = playerRef.current;
    if (!player || start == null) return;
    const now = player.getCurrentTime();
    if (now <= start + 0.2) {
      setError(t("tutorialEndAfterStart"));
      return;
    }
    setError("");
    setEnd(now);
    setLoopOn(true);
  }

  function toggleLoop() {
    const player = playerRef.current;
    if (start == null || end == null || !player) return;
    if (!loopOn) {
      player.seekTo(start, true);
      player.playVideo();
    }
    setLoopOn(!loopOn);
  }

  function clearLoop() {
    setStart(null);
    setEnd(null);
    setLoopOn(false);
    setError("");
  }

  const hasSection = start != null && end != null;

  return (
    <>
      <div className="mt-3 aspect-video w-full bg-black">
        <iframe
          ref={frameRef}
          src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1&enablejsapi=1`}
          title={title}
          className="h-full w-full"
          loading="eager"
          allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>

      <div className="space-y-3 border-b border-studio-lavender/50 px-4 py-3 md:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-14 shrink-0 text-xs font-bold text-studio-charcoal">
            {t("tutorialSpeed")}
          </span>
          {rates.map((value) => (
            <button
              key={value}
              type="button"
              disabled={!ready}
              onClick={() => chooseRate(value)}
              aria-pressed={rate === value}
              className={`${chipClass} ${rate === value ? chipActive : chipIdle}`}
            >
              {value}x
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="w-14 shrink-0 text-xs font-bold text-studio-charcoal">
            {t("tutorialLoop")}
          </span>
          <button
            type="button"
            disabled={!ready}
            onClick={markStart}
            className={`${chipClass} ${start != null ? chipActive : chipIdle}`}
          >
            {t("tutorialSetStart")}
            {start != null && <span className="ml-1.5 font-mono">{formatTime(start)}</span>}
          </button>
          <button
            type="button"
            disabled={!ready || start == null}
            onClick={markEnd}
            className={`${chipClass} ${end != null ? chipActive : chipIdle}`}
          >
            {t("tutorialSetEnd")}
            {end != null && <span className="ml-1.5 font-mono">{formatTime(end)}</span>}
          </button>
          <button
            type="button"
            disabled={!ready || !hasSection}
            onClick={toggleLoop}
            aria-pressed={loopOn}
            className={`${chipClass} ${loopOn ? chipActive : chipIdle}`}
          >
            {loopOn ? t("tutorialLoopOn") : t("tutorialLoopOff")}
          </button>
          {(start != null || end != null) && (
            <button
              type="button"
              onClick={clearLoop}
              className="text-xs font-medium text-studio-slate underline transition hover:text-pink-deep"
            >
              {t("tutorialClear")}
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-pink-deep">
            {error}
          </p>
        )}
      </div>
    </>
  );
}
