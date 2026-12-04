"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  createAdminProduct,
  deleteAdminProduct,
  formatPrice,
  getAdminProducts,
  mediaUrl,
  setAdminToken,
  updateAdminProduct,
  uploadAdminProductImage,
  type AdminProductInput,
} from "@/lib/api";
import { STYLE_TAGS } from "@/lib/styleTags";
import type { Product } from "@/lib/types";

type Props = {
  /** Called when the admin session is no longer valid, so the page can show the login form. */
  onSessionExpired: () => void;
};

type Draft = {
  id: number | null;
  name: string;
  slug: string;
  category: string;
  /** Empty until the admin picks one (required to save). */
  gender: "" | "female" | "male" | "unisex";
  price: string;
  colors: string;
  sizes: string;
  size_tip: string;
  size_up: boolean;
  summary: string;
  description: string;
  fabric: string;
  look_tag: string;
  style_tags: string[];
  /** The first picture is the main one; the rest are detail pictures. */
  images: string[];
};

const MAX_IMAGES = 12;

const GENDERS = [
  { id: "female", label: "여성" },
  { id: "male", label: "남성" },
  { id: "unisex", label: "유니섹스" },
] as const;

function emptyDraft(category: string): Draft {
  return {
    id: null,
    name: "",
    slug: "",
    category,
    gender: "",
    price: "",
    colors: "",
    sizes: "S, M, L, XL",
    size_tip: "",
    size_up: true,
    summary: "",
    description: "",
    fabric: "",
    look_tag: "",
    style_tags: [],
    images: [],
  };
}

function draftFromProduct(p: Product): Draft {
  const rest = (p.gallery ?? []).filter((src) => src !== p.image);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category,
    gender: p.gender ?? "",
    price: String(p.price),
    colors: p.colors.join(", "),
    sizes: p.sizes.join(", "),
    size_tip: p.size_tip ?? "",
    size_up: p.size_up,
    summary: p.summary ?? "",
    description: p.description ?? "",
    fabric: p.fabric ?? "",
    look_tag: p.look_tag ?? "",
    style_tags: p.style_tags ?? [],
    images: [p.image, ...rest].filter(Boolean),
  };
}

function splitList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Uploaded pictures live on the API server; bundled ones (/products/...) on the shop itself. */
function previewSrc(url: string): string {
  return url.startsWith("/uploads/") ? (mediaUrl(url) ?? url) : url;
}

const inputClass =
  "mt-1.5 w-full rounded-md border border-studio-lavender/70 px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2";

export default function AdminProducts({ onSessionExpired }: Props) {
  const tags = useTranslations("styleTags.tags");
  const [items, setItems] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleError = useCallback(
    (err: unknown): string => {
      const message = err instanceof Error ? err.message : "Error";
      if (message.includes("401") || message.includes("토큰")) {
        setAdminToken(null);
        onSessionExpired();
      }
      return message;
    },
    [onSessionExpired],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminProducts();
      setItems(data.items);
      setCategories(data.categories);
    } catch (err) {
      setError(handleError(err));
    } finally {
      setLoading(false);
    }
  }, [handleError]);

  useEffect(() => {
    void load();
  }, [load]);

  function patch(next: Partial<Draft>) {
    setDraft((prev) => (prev ? { ...prev, ...next } : prev));
  }

  async function onPickImages(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!draft || files.length === 0) return;
    setUploading(true);
    setFormError("");
    try {
      const added: string[] = [];
      for (const file of files) {
        if (draft.images.length + added.length >= MAX_IMAGES) {
          setFormError(`이미지는 최대 ${MAX_IMAGES}장까지 올릴 수 있어요.`);
          break;
        }
        added.push(await uploadAdminProductImage(file));
      }
      setDraft((prev) =>
        prev ? { ...prev, images: [...prev.images, ...added] } : prev,
      );
    } catch (err) {
      setFormError(handleError(err));
    } finally {
      setUploading(false);
    }
  }

  function makeMain(index: number) {
    if (!draft) return;
    const images = [...draft.images];
    const [picked] = images.splice(index, 1);
    patch({ images: [picked, ...images] });
  }

  function removeImage(index: number) {
    if (!draft) return;
    patch({ images: draft.images.filter((_, i) => i !== index) });
  }

  function toggleTag(tag: string) {
    if (!draft) return;
    patch({
      style_tags: draft.style_tags.includes(tag)
        ? draft.style_tags.filter((t) => t !== tag)
        : [...draft.style_tags, tag],
    });
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (draft.images.length === 0) {
      setFormError("상품 이미지를 한 장 이상 올려 주세요.");
      return;
    }
    if (!draft.gender) {
      setFormError("남성·여성·유니섹스 중 하나를 선택해 주세요.");
      return;
    }
    const price = Number(draft.price);
    if (!Number.isInteger(price) || price < 0) {
      setFormError("가격은 0 이상의 숫자로 입력해 주세요.");
      return;
    }
    const input: AdminProductInput = {
      name: draft.name.trim(),
      slug: draft.slug.trim() || null,
      category: draft.category,
      gender: draft.gender,
      price,
      colors: splitList(draft.colors),
      sizes: splitList(draft.sizes),
      size_tip: draft.size_tip.trim(),
      size_up: draft.size_up,
      summary: draft.summary.trim(),
      description: draft.description.trim(),
      fabric: draft.fabric.trim(),
      look_tag: draft.look_tag.trim() || null,
      style_tags: draft.style_tags,
      image: draft.images[0],
      gallery: draft.images,
    };
    setSaving(true);
    setFormError("");
    try {
      if (draft.id === null) await createAdminProduct(input);
      else await updateAdminProduct(draft.id, input);
      setDraft(null);
      await load();
    } catch (err) {
      setFormError(handleError(err));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(product: Product) {
    if (
      !window.confirm(
        `'${product.name}' 상품을 삭제할까요?\n이 상품의 리뷰·문의, 장바구니·위시리스트 담김도 함께 지워지고 되돌릴 수 없어요.`,
      )
    ) {
      return;
    }
    setDeletingId(product.id);
    setError("");
    try {
      await deleteAdminProduct(product.id);
      await load();
    } catch (err) {
      setError(handleError(err));
    } finally {
      setDeletingId(null);
    }
  }

  if (draft) {
    return (
      <form onSubmit={onSave} className="max-w-3xl space-y-6">
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-display text-2xl font-bold text-studio-charcoal md:text-3xl">
            {draft.id === null ? "새 상품 등록" : `상품 수정 #${draft.id}`}
          </h1>
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setFormError("");
            }}
            className="text-sm font-semibold text-studio-slate underline"
          >
            목록으로
          </button>
        </div>

        <section>
          <p className="text-sm font-medium text-studio-charcoal">
            상품 이미지{" "}
            <span className="font-normal text-studio-slate">
              (첫 번째가 대표 이미지, 나머지는 상세 이미지 · JPG/PNG/WEBP, 8MB 이하)
            </span>
          </p>
          <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {draft.images.map((src, i) => (
              <li
                key={`${src}-${i}`}
                className="overflow-hidden rounded-md border border-studio-lavender/60 bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSrc(src)}
                  alt={`이미지 ${i + 1}`}
                  className="aspect-[3/4] w-full object-cover"
                />
                <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-xs">
                  {i === 0 ? (
                    <span className="font-semibold text-pink-deep">대표</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeMain(i)}
                      className="font-semibold text-studio-charcoal underline"
                    >
                      대표로
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="font-semibold text-red-600 underline"
                  >
                    삭제
                  </button>
                </div>
              </li>
            ))}
            {draft.images.length < MAX_IMAGES && (
              <li>
                <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-studio-slate/50 bg-white text-center text-xs text-studio-slate transition hover:border-studio-charcoal hover:text-studio-charcoal">
                  <span className="text-2xl leading-none">＋</span>
                  <span className="mt-1">
                    {uploading ? "올리는 중…" : "이미지 추가"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploading}
                    onChange={(e) => void onPickImages(e)}
                    className="hidden"
                  />
                </label>
              </li>
            )}
          </ul>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className="font-medium text-studio-charcoal">상품명</span>
            <input
              required
              maxLength={200}
              value={draft.name}
              onChange={(e) => patch({ name: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">카테고리</span>
            <select
              value={draft.category}
              onChange={(e) => patch({ category: e.target.value })}
              className={inputClass}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <div className="text-sm sm:col-span-2">
            <span className="font-medium text-studio-charcoal">
              성별 구분 <span className="font-normal text-red-600">필수</span>
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup">
              {GENDERS.map((g) => {
                const on = draft.gender === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => patch({ gender: g.id })}
                    className={`rounded-md border px-5 py-2 text-sm font-semibold transition ${
                      on
                        ? "border-studio-charcoal bg-studio-charcoal text-white"
                        : "border-studio-lavender/70 bg-white text-studio-slate hover:border-studio-charcoal hover:text-studio-charcoal"
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">가격(원)</span>
            <input
              required
              inputMode="numeric"
              value={draft.price}
              onChange={(e) =>
                patch({ price: e.target.value.replace(/[^0-9]/g, "") })
              }
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">
              컬러 <span className="font-normal text-studio-slate">(쉼표로 구분)</span>
            </span>
            <input
              required
              value={draft.colors}
              onChange={(e) => patch({ colors: e.target.value })}
              placeholder="블랙, 화이트"
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">
              사이즈 <span className="font-normal text-studio-slate">(쉼표로 구분)</span>
            </span>
            <input
              required
              value={draft.sizes}
              onChange={(e) => patch({ sizes: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">사이즈 안내 한 줄</span>
            <input
              maxLength={255}
              value={draft.size_tip}
              onChange={(e) => patch({ size_tip: e.target.value })}
              placeholder="평소보다 한 치수 업 추천"
              className={inputClass}
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-3 text-sm text-studio-charcoal">
            <input
              type="checkbox"
              checked={draft.size_up}
              onChange={(e) => patch({ size_up: e.target.checked })}
            />
            한 치수 크게 입는 여유핏 상품
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="font-medium text-studio-charcoal">한 줄 소개</span>
            <input
              maxLength={2000}
              value={draft.summary}
              onChange={(e) => patch({ summary: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="font-medium text-studio-charcoal">상세 설명</span>
            <textarea
              rows={6}
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">소재</span>
            <input
              maxLength={255}
              value={draft.fabric}
              onChange={(e) => patch({ fabric: e.target.value })}
              placeholder="면 65% · 폴리에스터 35%"
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">룩 태그</span>
            <input
              maxLength={100}
              value={draft.look_tag}
              onChange={(e) => patch({ look_tag: e.target.value })}
              placeholder="월수금 기본셋"
              className={inputClass}
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="font-medium text-studio-charcoal">
              상품 주소(slug){" "}
              <span className="font-normal text-studio-slate">
                (비워 두면 자동, 영문 소문자·숫자·하이픈)
              </span>
            </span>
            <input
              maxLength={120}
              value={draft.slug}
              onChange={(e) => patch({ slug: e.target.value })}
              className={inputClass}
            />
          </label>
        </div>

        <section>
          <p className="text-sm font-medium text-studio-charcoal">
            어울리는 스타일{" "}
            <span className="font-normal text-studio-slate">
              (회원 스타일 추천에 쓰여요)
            </span>
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {STYLE_TAGS.map((tag) => {
              const on = draft.style_tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={on}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    on
                      ? "border-studio-charcoal bg-studio-charcoal text-white"
                      : "border-studio-lavender/70 bg-white text-studio-slate transition hover:border-studio-charcoal hover:text-studio-charcoal"
                  }`}
                >
                  {tags(tag)}
                </button>
              );
            })}
          </div>
        </section>

        {formError && (
          <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{formError}</p>
        )}
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-md bg-studio-charcoal px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "저장 중…" : "저장"}
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setFormError("");
            }}
            className="rounded-md bg-studio-mist px-6 py-3 text-sm font-semibold text-studio-charcoal"
          >
            취소
          </button>
        </div>
      </form>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-studio-charcoal md:text-3xl">
            상품 관리
          </h1>
          <p className="mt-2 text-sm text-studio-slate">
            상품을 등록·수정·삭제합니다. 수정한 상품은 저장한 내용 그대로 쇼핑몰에
            보여요.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError("");
            setDraft(emptyDraft(categories[0] ?? "상의"));
          }}
          className="rounded-md bg-studio-charcoal px-5 py-2.5 text-sm font-semibold text-white"
        >
          + 새 상품 등록
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-studio-slate">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="mt-8 text-sm text-studio-slate">등록된 상품이 없어요.</p>
      ) : (
        <ul className="mt-8 border border-studio-lavender/50 bg-white">
          {items.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-4 border-b border-studio-lavender/30 px-4 py-3 last:border-b-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewSrc(p.image)}
                alt=""
                className="h-16 w-12 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-studio-charcoal">
                  {p.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-studio-slate">
                  #{p.id} · {p.category}
                  {p.gender ? ` · ${GENDERS.find((g) => g.id === p.gender)?.label ?? ""}` : ""} ·{" "}
                  {formatPrice(p.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormError("");
                  setDraft(draftFromProduct(p));
                }}
                className="rounded-md bg-studio-mist px-3 py-2 text-xs font-semibold text-studio-charcoal"
              >
                수정
              </button>
              <button
                type="button"
                disabled={deletingId === p.id}
                onClick={() => void onDelete(p)}
                className="rounded-md px-3 py-2 text-xs font-semibold text-red-600 underline disabled:opacity-60"
              >
                삭제
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
