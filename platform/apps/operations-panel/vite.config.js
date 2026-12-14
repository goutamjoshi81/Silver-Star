import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';
export default defineConfig({
    base: './',
    plugins: [react(), tailwindcss()],
    server: {
        port: 5175,
        host: '0.0.0.0',
    },
    resolve: {
        alias: {
            '@mock': resolve(__dirname, '../../packages/mock-data'),
        },
    },
    build: {
        chunkSizeWarningLimit: 700,
        rolldownOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules')) {
                        if (id.includes('xlsx')) return 'vendor-xlsx';
                        if (id.includes('recharts')) return 'vendor-charts';
                        if (id.includes('lucide-react')) return 'vendor-icons';
                        if (id.includes('react-router') || id.includes('/react/') || id.includes('/react-dom/')) return 'vendor-react';
                    }
                    if (id.includes('packages/mock-data')) return 'shared-api';
                },
            },
        },
    },
});
