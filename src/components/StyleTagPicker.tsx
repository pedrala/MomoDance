"use client";

import { useTranslations } from "next-intl";
import { STYLE_TAGS } from "@/lib/styleTags";

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  /** Called after the member toggles a tag (e.g. to mark a form dirty) */
  onTouch?: () => void;
};

export default function StyleTagPicker({ value, onChange, onTouch }: Props) {
  const t = useTranslations("styleTags");

  function toggle(tag: string) {
    onChange(value.includes(tag) ? value.filter((v) => v !== tag) : [...value, tag]);
    onTouch?.();
  }

  return (
    <div className="text-sm">
      <p className="font-medium text-studio-charcoal">
        {t("title")}{" "}
        <span className="text-xs font-normal text-studio-slate">{t("optional")}</span>
      </p>
      <p className="mt-1 text-xs text-studio-slate">{t("hint")}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t("title")}>
        {STYLE_TAGS.map((tag) => {
          const selected = value.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(tag)}
              className={`rounded-full border border-studio-charcoal px-3 py-1.5 text-sm transition ${
                selected
                  ? "bg-studio-charcoal text-white"
                  : "bg-white text-studio-charcoal hover:bg-studio-mist"
              }`}
            >
              #{t(`tags.${tag}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
