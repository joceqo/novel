import { defineConfig, Options } from "tsup";

export default defineConfig((options: Options) => ({
  entry: ["src/index.ts"],
  banner: {
    js: "'use client'",
  },
  minify: true,
  format: ["cjs", "esm"],
  dts: true,
  clean: !options.watch,
  external: ["react", "react-dom", "@huggingface/transformers"],
  ...options,
}));
