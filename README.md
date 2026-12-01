# momodance

취미 수강생을 위한 스트릿·방송댄스 연습실룩 쇼핑몰.

## 스택

| 구분 | 기술 |
|------|------|
| Frontend | Next.js 14 · React · TypeScript · Tailwind · next-intl |
| Backend | Python · FastAPI · SQLite · JWT |
| i18n | 한국어(기본) · English · 日本語 |
| 연동 | REST (`/api/products`, `/api/auth`, `/api/cart`, `/api/orders`) |

언어 파일: `messages/{ko,en,ja}.json`  
기본 로케일 `ko`는 URL 접두사 없음 (`/`). 그 외는 `/en`, `/ja`.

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

결제는 카드/이체 데모 + 카카오페이 + 토스페이 + 네이버페이 + PayPal을 지원합니다. 카드 `…0000` 이면 실패, 그 외(기본 테스트 카드)는 성공합니다. 간편결제 키가 없으면 각각 로컬 데모 승인 화면으로 진행합니다.

### 2. Frontend (Next.js)

```bash
npm install
npm run dev
```

- App: http://localhost:3000
- API base: `NEXT_PUBLIC_API_URL` in `.env.local` (default `http://127.0.0.1:8000`)

## 배포 (momodance.shop)

도메인만으로는 앱이 뜨지 않습니다. **프론트=Vercel**, **백엔드=Railway**, **DNS=GoDaddy** 를 연결합니다.

### A. Railway (FastAPI → `api.momodance.shop`)

1. [railway.app](https://railway.app)에서 New Project → Deploy from GitHub → `pedrala/MomoDance`
2. **Root Directory** 를 `backend` 로 설정
3. **Add Plugin → PostgreSQL** (권장). Variables에 `DATABASE_URL`이 자동으로 붙습니다.
4. Variables:

| Key | Value |
|-----|--------|
| `MOMODANCE_FRONTEND_URL` | `https://momodance.shop` |
| `MOMODANCE_API_URL` | `https://api.momodance.shop` |
| `MOMODANCE_SECRET` | 긴 랜덤 문자열 |
| `DATABASE_URL` | Postgres 플러그인이 주입 (없으면 로컬 SQLite) |
| `PORT` | Railway가 자동 주입 (직접 넣지 않아도 됨) |

5. Settings → Networking → Generate Domain 후, 커스텀 도메인 `api.momodance.shop` 추가
6. Health: `https://api.momodance.shop/health` → `{"status":"ok"}`

앱 기동 시 상품 카탈로그가 DB에 시드됩니다. 상품 이미지 파일은 Next.js `public/products/` 에 있으며 Vercel이 서빙합니다.

### B. Vercel (Next.js → `momodance.shop`)

1. [vercel.com](https://vercel.com) → Import `pedrala/MomoStation`
2. Framework: Next.js (루트 그대로)
3. Environment Variable:

| Key | Value |
|-----|--------|
| `NEXT_PUBLIC_API_URL` | `https://api.momodance.shop` |

4. Deploy 후 Domains에 `momodance.shop`, `www.momodance.shop` 추가

### C. GoDaddy DNS

DNS 관리에서 Vercel / Railway가 안내하는 레코드를 넣습니다. 예시:

| Type | Name | Value |
|------|------|--------|
| A 또는 CNAME | `@` | Vercel 안내 값 |
| CNAME | `www` | `cname.vercel-dns.com` (Vercel 안내) |
| CNAME | `api` | Railway가 준 `*.up.railway.app` 호스트 |

전파 후:

- https://momodance.shop
- https://api.momodance.shop/health
