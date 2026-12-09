import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) return 'react-vendor';
          if (id.includes('/firebase/')) return 'firebase-vendor';
          if (id.includes('/framer-motion/')) return 'motion-vendor';
          if (id.includes('/@fortawesome/')) return 'icons-vendor';
          if (id.includes('/react-quill/') || id.includes('/quill/')) return 'editor-vendor';
          if (id.includes('/axios/')) return 'network-vendor';
        },
      },
    },
  },
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000', '/uploads': 'http://localhost:5000' } },
});
