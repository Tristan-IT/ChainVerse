import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";


export default defineConfig(() => ({
  server: {
    host: "127.0.0.1",
    port: 8080,
    strictPort: true,
    // Netlify Dev proxies HTTP + WS on a dynamic port (often 8888, sometimes 8889 if busy).
    // Do NOT hardcode clientPort. Leaving it undefined lets Vite use window.location.port
    // which matches whatever Netlify Dev picked. You can override with HMR_CLIENT_PORT env.
    hmr: {
      protocol: "ws",
      host: "localhost",
      clientPort: process.env.HMR_CLIENT_PORT ? Number(process.env.HMR_CLIENT_PORT) : undefined,
    },
    proxy: {
      "/api": {
        target: "http://localhost:5050",
        changeOrigin: true,
        secure: false,
      },
      "/admin": {
        target: "http://localhost:5050",
        changeOrigin: true,
        secure: false,
      },
      "/health": {
        target: "http://localhost:5050",
        changeOrigin: true,
        secure: false,
      },
      "/live": {
        target: "ws://localhost:5050",
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
