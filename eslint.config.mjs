import nextConfig from "eslint-config-next";
import tseslint from "typescript-eslint";

const eslintConfig = [
  ...nextConfig,
  ...tseslint.configs.recommended,
  {
    ignores: [".next/**", ".artifacts/**", "out/**", "build/**", "next-env.d.ts", "node_modules/**"],
  },
  {
    rules: {
      "no-console": ["warn", { allow: ["error"] }],
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },
];

export default eslintConfig;
