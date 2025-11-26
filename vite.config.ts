import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import Checker from 'vite-plugin-checker';
import tailwindcss from '@tailwindcss/vite';


export default defineConfig({
  plugins: [
    react({}),
    tailwindcss(),
    Checker({ typescript: true, terminal: true }),
  ],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  server: {
    port: 3000,
  },
});
