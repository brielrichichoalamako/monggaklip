/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Sharp dipakai di route handler (Node runtime), jangan di-bundle.
  experimental: {
    serverComponentsExternalPackages: ["sharp", "@prisma/client", "bcryptjs"],
  },
  async rewrites() {
    // Chrome DevTools meminta file ini saat konsol terbuka. Tanpa route khusus,
    // permintaan jatuh ke not-found dan bisa memicu loop navigasi di App Router.
    return {
      beforeFiles: [
        {
          source: "/.well-known/appspecific/com.chrome.devtools.json",
          destination: "/api/chrome-devtools",
        },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
