import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/acamp/inscricao", destination: "/acamp/inscricao.html" }];
  },
};

export default nextConfig;
