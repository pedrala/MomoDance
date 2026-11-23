# MomoStation

취미 수강생을 위한 스트릿·방송댄스 연습실룩 쇼핑몰.

## 스택

| 구분 | 기술 |
|------|------|
| Frontend | Next.js 14 · React · TypeScript · Tailwind · next-intl |
| Backend | Python · FastAPI · SQLite · JWT |
| i18n | 한국어(기본) · English · 日本語 · 中文 |
| 연동 | REST (`/api/products`, `/api/auth`, `/api/cart`, `/api/orders`) |

언어 파일: `messages/{ko,en,ja,zh}.json`  
기본 로케일 `ko`는 URL 접두사 없음 (`/`). 그 외는 `/en`, `/ja`, `/zh`.

## 컨셉

- 타깃: 10대~20대 여성, 취미 댄스 수강생
- 포지션: 수업 가기 전에 고르는 스트릿 댄스웨어
- 차별점: 한 치수 여유 — “춤출 사이즈” 가이드 (AI 확장 예정)

## 상품 이미지

로컬 상품 이미지는 **`public/products/`** 에 저장합니다.  
Next.js가 이 폴더를 정적 파일로 서빙하므로, API에는 `/products/파일명.jpg` 경로로 넣으면 됩니다.

현재 샘플:
- `public/products/studio-gray-set.jpg`
- `public/products/street-denim-look.jpg`

## 실행

### 1. Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

- API docs: http://127.0.0.1:8000/docs
- Auth: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`
- Cart: `GET/DELETE /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/{id}`
- Orders: `POST/GET /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/pay`, `POST /api/orders/{id}/cancel`
- Products: http://127.0.0.1:8000/api/products

결제는 로컬 데모 게이트웨이입니다. 카드 `…0000` 이면 실패, 그 외(기본 테스트 카드)는 성공합니다.

### 2. Frontend (Next.js)

```bash
npm install
npm run dev
```

- App: http://localhost:3000
- API base: `NEXT_PUBLIC_API_URL` in `.env.local` (default `http://127.0.0.1:8000`)
