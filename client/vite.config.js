import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev'de Socket.IO sunucusu 3000'de; /socket.io isteklerini ona proxy'le (ws dahil).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
