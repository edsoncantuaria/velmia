import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";
export default [...tseslint.configs.recommended, { files: ["**/*.{ts,tsx}"], languageOptions: { globals: { ...globals.node, ...globals.browser } }, rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }] } }, { ignores: ["dist/**", "dist-web/**", "capturas/**"] }];
