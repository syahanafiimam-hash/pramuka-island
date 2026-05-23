/** @type {import('next').NextConfig} */
const basePath = "";

const nextConfig = {
    output: "export",
    trailingSlash: true,
    basePath: basePath || undefined,
    assetPrefix: basePath || undefined,
    images: {
        unoptimized: true,
    },
    env: {
        NEXT_PUBLIC_BASE_PATH: basePath,
    },
    experimental: {
        esmExternals: "loose",
    },
    webpack: (config) => {
        config.resolve.alias = {
            ...config.resolve.alias,
            "@math.gl/types": false,
        };
        return config;
    },
};

export default nextConfig;