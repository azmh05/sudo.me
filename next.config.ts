import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Excel export library runs as plain Node code on the server.
  serverExternalPackages: ["exceljs", "web-push"],
  // Allows document uploads up to 8 MB (plus form overhead).
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
      // Allow forms to work through your private Tailscale HTTPS address. Set TAILSCALE_ADDRESS
      // in .env to trust only your own laptop instead of every Tailscale address.
      allowedOrigins: [process.env.TAILSCALE_ADDRESS || "*.ts.net"],
    },
  },
  async headers() {
    return [
      // The PSP emulator needs SharedArrayBuffer, which needs cross-origin isolation: on the play page only.
      {
        source: "/games/play/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
