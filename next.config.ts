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
  // Old addresses from before the redesign, so bookmarks still work.
  async redirects() {
    return [
      { source: "/bills", destination: "/finance/bills", permanent: false },
      { source: "/bills/:path*", destination: "/maintenance", permanent: false },
      { source: "/stocks/:path*", destination: "/", permanent: false },
      { source: "/games/:path*", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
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
