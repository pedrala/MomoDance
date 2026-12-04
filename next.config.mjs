import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const apiBase = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const nextConfig = {
  // Product pictures uploaded in the admin page live on the API server. Product data
  // (cart, orders, wishlist...) refers to them by path, so serve that path from the shop too.
  async rewrites() {
    return [
      {
        source: "/uploads/products/:file",
        destination: `${apiBase}/uploads/products/:file`,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "api.momodance.shop",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "8000",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
