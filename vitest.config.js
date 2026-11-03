const path = require("path");

module.exports = {
  resolve: {
    alias: {
      "@clone/database": path.resolve(__dirname, "packages/database/src/index.ts"),
      "@clone/ai-runtime": path.resolve(__dirname, "packages/ai-runtime/src/index.ts"),
      "@clone/integration-framework": path.resolve(__dirname, "packages/integration-framework/src/index.ts")
    }
  },
  css: {
    postcss: {
      plugins: []
    }
  },
  test: {
    include: [
      "packages/**/src/__tests__/**/*.test.ts",
      "apps/**/src/__tests__/**/*.test.ts"
    ],
    exclude: [
      "**/node_modules/**",
      "**/e2e/**"
    ],
    globals: true
  }
};
