import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({base:'./',plugins:[react()],server:{allowedHosts:['.preview.chatgpt.site']},preview:{allowedHosts:['.preview.chatgpt.site']},build:{chunkSizeWarningLimit:900}})
