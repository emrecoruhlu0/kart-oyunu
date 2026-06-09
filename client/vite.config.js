import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev'de Socket.IO sunucusu 3003'te; /socket.io isteklerini ona proxy'le (ws dahil).
// (3000 open-webui/Docker, 3002 başka bir node süreci tarafından kullanılıyor.)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3003',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
