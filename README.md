# Telegram Bot - Santo Pecado

Bot de Telegram para gestionar el inventario del restaurante.

## 🚀 Deployment

### Opción 1: Cloudflare Workers (Gratis)

1. Crea un nuevo repositorio en GitHub y sube este código
2. Ve a https://dash.cloudflare.com → **Workers & Pages**
3. **Create Worker** → **Create new worker**
4. Pon el nombre: `telegram-bot-santo-pecado`
5. Click **Deploy** → Edit code
6. Copia todo el código de `telegram-bot.ts` y pégalo en el editor
7. **Save and Deploy**

### Opción 2: GitHub Integration (Auto-deploy)

1. Ve a Cloudflare → Workers → Tu worker → **Settings** → **Git**
2. **Connect GitHub** → Selecciona este repo
3. Cada push hará auto-deploy!

## ⚙️ Configuración

En Cloudflare Dashboard → Worker → **Settings** → **Variables**:

```
SUPABASE_URL = https://lustmwjoizskuzjykuqp.supabase.co
SUPABASE_KEY = tu_supabase_anon_key
TELEGRAM_BOT_TOKEN = 7937469883:AAHQi487EpUzHxghFOKp5iDP4cdQgEZ-n44
```

## 🤖 Comandos del Bot

| Comando | Descripción |
|---------|-----------|
| `/start` | Bienvenida |
| `/status` | Resumen del día |
| `/inventario` | Lista de insumos |
| `/alertas` | Insumos agotados/bajo mínimo |
| `/ventas` | Últimas ventas |
| `/producto [nombre]` | Buscar producto |
| `/ayuda` | Lista de comandos |

## 📋 Base de Datos

Ejecuta en Supabase SQL Editor:

```sql
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT NULL;
```

## 📝 Notas

- Cloudflare Workers gratuito: 100k requests/día
- No requiere tarjeta de crédito
