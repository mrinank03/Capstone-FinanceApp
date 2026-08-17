import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    envDir: path.resolve(__dirname, '../..'),
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            // Bundle the shared package from source. Its dist build is CommonJS
            // and Rollup cannot statically resolve named exports through
            // `__exportStar`, so importing a value (not just a type) from the
            // built output fails at bundle time. Keep in step with the `paths`
            // entry in tsconfig.json.
            '@fincraft/shared': path.resolve(__dirname, '../../packages/shared/src'),
        },
    },
    server: {
        port: 5173,
        host: true,
        proxy: {
            '/api': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
        },
    },
});
