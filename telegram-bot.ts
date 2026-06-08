// Cloudflare Worker para Bot de Telegram
// Desplegar en: Cloudflare Workers > Wrangler > workers.new

const TELEGRAM_API = 'https://api.telegram.org'

// Configuración (se configure en Cloudflare Dashboard)
const BOT_TOKEN = '7937469883:AAHQi487EpUzHxghFOKp5iDP4cdQgEZ-n44'

// Variables de entorno de Supabase
const SUPABASE_URL = 'https://lustmwjoizskuzjykuqp.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1c3Rtd2pvaXpza3V6anlrdXFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxMDAyNDYsImV4cCI6MjA5NTY3NjI0Nn0.kYb0LAGJq_axCUCCsktGMQBLb07P_mH4h-JZqw5Vjvw'

export interface Env {
  SUPABASE_URL: string
  SUPABASE_KEY: string
  TELEGRAM_BOT_TOKEN: string
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, content-type',
    }

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders })
    }

    try {
      const url = new URL(request.url)
      
      // Webhook de Telegram (POST)
      if (request.method === 'POST' && url.pathname === '/webhook') {
        const body = await request.json() as any
        
        if (body.message) {
          const chatId = body.message.chat.id
          const text = body.message.text
          const firstName = body.message.from?.first_name || 'Usuario'
          
          const response = await processCommand(text, String(chatId), env)
          const welcomeMsg = `👋 *Hola, ${firstName}!*\n\nSoy el bot de Restaurant App.\nUsa /help para ver comandos.`
          
          const finalResponse = text === '/start' ? welcomeMsg + '\n\n' + response : response
          await sendTelegramMessage(chatId, finalResponse)
        }
        
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      // API desde frontend (POST /send-message)
      if (request.method === 'POST' && url.pathname === '/send-message') {
        const body = await request.json() as any
        const { chat_id, message } = body
        
        if (!chat_id || !message) {
          return new Response(JSON.stringify({ error: 'chat_id y message requeridos' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          })
        }

        await sendTelegramMessage(chat_id, message)
        
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      // API para notificaciones de consumo (POST /notify-consumption)
      if (request.method === 'POST' && url.pathname === '/notify-consumption') {
        const body = await request.json() as any
        const { chat_id, sales, consumption, items, dishes } = body
        
        if (!chat_id) {
          return new Response(JSON.stringify({ error: 'chat_id requerido' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          })
        }

        const message = buildConsumptionMessage(sales, consumption, items, dishes)
        await sendTelegramMessage(chat_id, message)
        
        return new Response(JSON.stringify({ ok: true, message: 'Notificación enviada' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      // Health check
      if (request.method === 'GET' && url.pathname === '/health') {
        return new Response(JSON.stringify({ status: 'ok', bot: 'SantoPecadoBot' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      return new Response('Bot activo. Envía /start para comenzar.', { headers: corsHeaders })

    } catch (error) {
      return new Response(JSON.stringify({ error: String(error) }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
  }
}

// Función para enviar mensaje a Telegram
async function sendTelegramMessage(chatId: string | number, text: string, env?: Env): Promise<any> {
  const token = env?.TELEGRAM_BOT_TOKEN || BOT_TOKEN
  const url = `${TELEGRAM_API}/bot${token}/sendMessage`
  
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'Markdown',
      disable_web_page_preview: true,
    }),
  })

  return response.json()
}

// Procesar comandos del usuario
async function processCommand(command: string, chatId: string, env: Env): Promise<string> {
  const supabaseUrl = env?.SUPABASE_URL || SUPABASE_URL
  const supabaseKey = env?.SUPABASE_KEY || SUPABASE_KEY
  
  const cmd = command.toLowerCase().trim()
  
  if (cmd === '/start' || cmd === 'hola') {
    return `Bienvenido al Restaurant Bot!\n\nUsa /help para ver comandos.`
  }

  if (cmd === '/status') {
    return '📊 *ESTADO DEL SISTEMA*\n\nBot funcionando correctamente.'
  }

  if (cmd === '/help') {
    return `🤖 *COMANDOS*

• /start - Iniciar
• /status - Estado
• /inventario - Insumos
• /alertas - Alertas
• /ventas - Últimas ventas
• /producto [nombre] - Buscar
• /help - Ayuda`
  }

  if (cmd === '/inventario') {
    const items = await fetchSupabase('items', supabaseUrl, supabaseKey)
    if (!items?.length) return 'No hay insumos.'

    const lines = ['📦 *INVENTARIO*']
    for (const item of items.slice(0, 20)) {
      lines.push(`• ${item.name}: ${item.quantity} ${item.unit || ''}`)
    }
    return lines.join('\n')
  }

  if (cmd === '/alertas') {
    const items = await fetchSupabase('items', supabaseUrl, supabaseKey)
    if (!items?.length) return 'No hay alertas.'

    const exhausted = items.filter((i: any) => i.quantity <= 0)
    const low = items.filter((i: any) => i.min_stock > 0 && i.quantity <= i.min_stock && i.quantity > 0)
    
    const lines = ['⚠️ *ALERTAS*']
    
    if (exhausted.length > 0) {
      lines.push(`\n🚫 *AGOTADOS* (${exhausted.length}):`)
      for (const item of exhausted.slice(0, 5)) lines.push(`• ${item.name}`)
    }
    
    if (low.length > 0) {
      lines.push(`\n⚠️ *BAJO MÍNIMO* (${low.length}):`)
      for (const item of low.slice(0, 5)) lines.push(`• ${item.name}: ${item.quantity}/${item.min_stock}`)
    }
    
    if (!exhausted.length && !low.length) return '✅ Todo OK!'
    
    return lines.join('\n')
  }

  if (cmd === '/ventas') {
    const sales = await fetchSupabase('sales', supabaseUrl, supabaseKey, 'created_at,desc', 10)
    if (!sales?.length) return 'No hay ventas.'
    
    const dishes = await fetchSupabase('dishes', supabaseUrl, supabaseKey)
    const dishMap = new Map(dishes.map((d: any) => [d.id, d.name]))
    
    const lines = ['📊 *ÚLTIMAS VENTAS*']
    for (const sale of sales.slice(0, 10)) {
      const dishName = dishMap.get(sale.dish_id) || `Plato ${sale.dish_id}`
      const date = new Date(sale.created_at).toLocaleDateString('es-CO')
      lines.push(`• ${dishName}: ${sale.qty} (${date})`)
    }
    return lines.join('\n')
  }

  if (cmd.startsWith('/producto ')) {
    const query = command.replace(/^\/producto\s*/i, '').trim().toLowerCase()
    if (!query) return 'Usa: /producto [nombre]'
    
    const items = await fetchSupabase('items', supabaseUrl, supabaseKey)
    const found = items.filter((i: any) => i.name.toLowerCase().includes(query))
    
    if (!found.length) return `No encontré: "${query}"`
    
    const lines = [`🔍 *RESULTADOS* (${found.length}):`]
    for (const item of found.slice(0, 10)) {
      const status = item.quantity <= 0 ? '🚫' : (item.min_stock && item.quantity <= item.min_stock) ? '⚠️' : '✅'
      lines.push(`${status} ${item.name}: ${item.quantity} ${item.unit || ''}`)
    }
    return lines.join('\n')
  }

  return `No entiendo: "${command}".\nUsa /help para ayuda.`
}

// Fetch a Supabase
async function fetchSupabase(table: string, url: string, key: string, order = 'name', limit = 100): Promise<any[]> {
  try {
    const response = await fetch(`${url}/rest/v1/${table}?select=*&order=${order}&limit=${limit}`, {
      headers: {
        'apikey': key,
        'Authorization': `Bearer ${key}`,
      },
    })
    return await response.json()
  } catch {
    return []
  }
}

// Construir mensaje de consumo aplicado
function buildConsumptionMessage(sales: any[], consumption: any[], items: any[], dishes: any[]): string {
  const lines = ['🍽️ *REPORTE DE CONSUMO*', `📅 ${new Date().toLocaleDateString('es-CO')}`, '']
  
  // Ventas
  if (sales?.length) {
    const dishMap = new Map((dishes || []).map(d => [d.id, d.name]))
    const salesByDish = new Map()
    
    for (const sale of sales) {
      const dishId = sale.dishId || sale.dish_id
      const qty = sale.quantity || sale.qty
      salesByDish.set(dishId, (salesByDish.get(dishId) || 0) + qty)
    }
    
    lines.push('📊 *VENTAS*:')
    for (const [dishId, qty] of salesByDish) {
      lines.push(`• ${dishMap.get(dishId) || 'Plato ' + dishId}: ${qty}`)
    }
    lines.push('')
  }

  // Consumido
  if (consumption?.length) {
    const itemMap = new Map((items || []).map(i => [i.id, i]))
    
    lines.push('📉 *CONSUMIDO*:')
    for (const c of consumption.slice(0, 15)) {
      const item = itemMap.get(c.itemId)
      const name = item?.name || 'Insumo'
      const unit = item?.unit || ''
      lines.push(`• ${name}: -${Number(c.qty).toLocaleString('es-CO')} ${unit}`)
    }
    lines.push('')
  }

  // Estado de inventario
  const exhausted = (items || []).filter((i: any) => i.quantity <= 0)
  const lowStock = (items || []).filter((i: any) => i.min_stock > 0 && i.quantity > 0 && i.quantity <= i.min_stock)

  if (exhausted.length) {
    lines.push('🚫 *AGOTADOS*:')
    for (const item of exhausted.slice(0, 5)) lines.push(`• ${item.name}`)
    lines.push('')
  }

  if (lowStock.length) {
    lines.push('⚠️ *BAJO MÍNIMO*:')
    for (const item of lowStock.slice(0, 5)) {
      lines.push(`• ${item.name}: ${item.quantity} (mín: ${item.min_stock})`)
    }
  }

  if (!sales?.length && !consumption?.length) {
    lines.push('✅ Sin movimiento para reportar.')
  }

  return lines.join('\n')
}
