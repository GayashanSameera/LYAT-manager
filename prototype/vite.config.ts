import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' keeps every asset path relative so the built bundle works from an
// S3 website root, a sub-folder, or a CloudFront distribution without a rebuild.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/.test(id))
            return 'react'
          if (/[\\/]node_modules[\\/](antd|@ant-design|rc-)/.test(id)) return 'antd'
          if (/[\\/]node_modules[\\/](@reduxjs|react-redux|redux)/.test(id)) return 'redux'
        },
      },
    },
  },
})
