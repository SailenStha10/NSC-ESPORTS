import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The API runs beside Vite in development, and serves the built site itself in production.
const proxy = { '/api': 'http://localhost:4000' };
export default defineConfig({ plugins: [react()], base: './', server: { proxy }, preview: { proxy } });
