import axios from "axios"
import { CHAVE_SESSAO, MODO_DEMO } from "@/config/marca"
import { adaptadorDemo } from "@/lib/demo"

// Cliente HTTP da API do portal (api/). No modo demo (NEXT_PUBLIC_DEMO=1) as chamadas
// não saem do navegador: lib/demo.ts responde com dados fictícios.
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
  ...(MODO_DEMO && { adapter: adaptadorDemo }),
})

// Manda o token da sessão em toda chamada.
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem(CHAVE_SESSAO)
    if (token) config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Sessão vencida: limpa o token e volta para o login.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem(CHAVE_SESSAO)
      if (window.location.pathname !== "/") window.location.href = "/"
    }
    return Promise.reject(error)
  },
)

export default api
