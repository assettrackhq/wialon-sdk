// ABOUTME: Flat ESLint config for the SDK — type-aware rules over src, tests and examples.
// ABOUTME: Five apps pin this package by commit, so the rules that catch silent bugs run here.

import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "docs/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      // The package targets Node and the browser alike; the transport touches both sets.
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      // A `void`-returning handler passed a promise is the shape that silently swallows errors.
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: false }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // Wialon answers are `unknown` until narrowed, and the SDK narrows them by hand.
      "@typescript-eslint/no-unnecessary-type-assertion": "error",
      "no-console": "error",
    },
  },
  {
    // Tests build deliberately malformed payloads and cast mocks into place.
    files: ["tests/**/*.ts"],
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/unbound-method": "off",
    },
  },
  {
    files: ["examples/**/*.ts", "*.config.ts"],
    rules: { "no-console": "off" },
  },
  {
    // This file is not part of the TypeScript program, so there are no types to check it against.
    files: ["eslint.config.mjs"],
    extends: [tseslint.configs.disableTypeChecked],
  }
);
