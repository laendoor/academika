import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	output: "standalone",
	turbopack: {
		root: __dirname,
	},
	experimental: {
		// The proxy buffers /api bodies and silently truncates past this; a Guaraní upload sends several files of up to 10 MB each.
		proxyClientMaxBodySize: "50mb",
	},
};

export default nextConfig;
