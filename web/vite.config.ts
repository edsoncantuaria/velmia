import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
export default defineConfig({ plugins: [solid()], root: "web", build: { outDir: "../dist-web", emptyOutDir: true } });
