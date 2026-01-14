/** @type {import('next').NextConfig} */
const nextConfig = {
  // Exclude transformers.js from server-side bundling (it uses onnxruntime-node)
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node"],
  // Configure transformers.js for browser use
  webpack: (config, { isServer }) => {
    const path = require("path");
    if (!isServer) {
      // Force browser version of transformers.js (not node version)
      // Use path relative to monorepo root node_modules
      const transformersWebPath = path.resolve(__dirname, "../../node_modules/@huggingface/transformers/dist/transformers.web.js");
      config.resolve.alias = {
        ...config.resolve.alias,
        "@huggingface/transformers": transformersWebPath,
        "onnxruntime-node": false,
        sharp: false,
      };
      // Browser: don't bundle Node.js-only packages
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
        child_process: false,
      };
    }
    return config;
  },
  redirects: async () => {
    return [
      {
        source: "/github",
        destination: "https://github.com/steven-tey/novel",
        permanent: true,
      },
      {
        source: "/sdk",
        destination: "https://www.npmjs.com/package/novel",
        permanent: true,
      },
      {
        source: "/npm",
        destination: "https://www.npmjs.com/package/novel",
        permanent: true,
      },
      {
        source: "/svelte",
        destination: "https://github.com/tglide/novel-svelte",
        permanent: false,
      },
      {
        source: "/vue",
        destination: "https://github.com/naveennaidu/novel-vue",
        permanent: false,
      },
      {
        source: "/vscode",
        destination:
          "https://marketplace.visualstudio.com/items?itemName=bennykok.novel-vscode",
        permanent: false,
      },
      {
        source: "/feedback",
        destination: "https://github.com/steven-tey/novel/issues",
        permanent: true,
      },
      {
        source: "/deploy",
        destination: "https://vercel.com/templates/next.js/novel",
        permanent: true,
      },
    ];
  },
  productionBrowserSourceMaps: true,
  headers: async () => {
    return [
      {
        // Required for SharedArrayBuffer (Whisper WASM)
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
