import {defineConfig, loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import {apiEndpoint} from './src/lib/apiEndpoint.js';

export default defineConfig(({command, mode}) => {
  if (command === 'build') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    apiEndpoint(env.VITE_API_URL, true);
  }
  return {plugins: [react()], server: {port: 5175}};
});
