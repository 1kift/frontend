import { createApp } from 'vue'
import '@/styles/main.css'
import App from './App.vue'
import { installProviders } from './providers'
import { router } from './router'

const app = createApp(App)
installProviders(app)
app.use(router)
app.mount('#app')
