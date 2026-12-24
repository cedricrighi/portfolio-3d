import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	base: "/portfolio-3d/",
	plugins: [react()],
	build: { chunkSizeWarningLimit: 4000 },
});
