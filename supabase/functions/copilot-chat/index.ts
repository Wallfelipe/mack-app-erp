import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 1. Autenticação e Segurança
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ reply: "🔒 Você precisa estar logado para utilizar o Copilot." }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? supabaseAnonKey

    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    })

    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser()
    if (authError || !user) {
      return new Response(
        JSON.stringify({ reply: "🔒 Sessão expirada ou não autenticado." }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { message } = await req.json()
    if (!message) {
      return new Response(JSON.stringify({ reply: "Por favor, envie uma mensagem válida." }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Cliente Admin
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    // 2. BUSCA DE DADOS EXATA BASEADA NO SCHEMA COM COMENTÁRIOS
    
    // A. Busca Projetos (Trazendo o líder E os comentários)
    const { data: rawProjetos, error: projError } = await supabaseAdmin
      .from('projetos')
      .select(`
        nome_projeto,
        status,
        avenida,
        marco_atual,
        detalhes,
        lider:associados(nome_completo, nome_social),
        comentarios:comentarios_projetos(
          comentario,
          data_comentario,
          autor:associados(nome_completo, nome_social)
        )
      `)
      .limit(30)

    if (projError) console.error("Erro ao buscar projetos:", projError.message)

    const projetos = (rawProjetos || []).map((p: any) => {
      const nomeLider = p.lider ? (p.lider.nome_social || p.lider.nome_completo) : "Não definido";
      
      // Mapeia e organiza os últimos 5 comentários de forma compacta para não estourar tokens
      const ultimosComentarios = (p.comentarios || [])
        .sort((a: any, b: any) => new Date(b.data_comentario).getTime() - new Date(a.data_comentario).getTime())
        .slice(0, 5)
        .map((c: any) => {
          const nomeAutor = c.autor ? (c.autor.nome_social || c.autor.nome_completo) : "Desconhecido";
          const dataFormatada = new Date(c.data_comentario).toLocaleDateString('pt-BR');
          return `[${dataFormatada}] ${nomeAutor}: ${c.comentario}`;
        });

      return {
        nome: p.nome_projeto,
        status: p.status,
        avenida: p.avenida,
        marco_atual: p.marco_atual || "Sem marco definido",
        lider: nomeLider,
        detalhes: p.detalhes ? p.detalhes.substring(0, 300) : "Sem detalhes adicionais",
        atualizacoes_recentes: ultimosComentarios.length > 0 ? ultimosComentarios : "Nenhuma atualização recente."
      }
    })

    // B. Busca Reuniões
    const { data: rawAgenda } = await supabaseAdmin
      .from('calendario_reunioes')
      .select(`
        titulo,
        data_hora,
        referente_a,
        local,
        organizador:associados(nome_completo, nome_social)
      `)
      .limit(20)

    const agendamentos = (rawAgenda || []).map((a: any) => {
      const nomeOrganizador = a.organizador ? (a.organizador.nome_social || a.organizador.nome_completo) : "Não definido";
      return {
        titulo: a.titulo,
        data_hora: a.data_hora,
        tipo: a.referente_a,
        local: a.local || "Não informado",
        organizador: nomeOrganizador
      }
    })

    // C. Busca Associados
    const { data: rawAssociados } = await supabaseAdmin
      .from('associados')
      .select(`
        nome_completo,
        nome_social,
        cargo,
        profissao,
        sobre_mim,
        ativo
      `)
      .limit(50)

    const associados = (rawAssociados || []).map((m: any) => ({
      nome: m.nome_social || m.nome_completo,
      cargo: m.cargo || "Membro",
      profissao: m.profissao || "Não informada",
      sobre_mim: m.sobre_mim ? m.sobre_mim.substring(0, 200) : "",
      status: m.ativo ? "Ativo" : "Inativo"
    }))

    // 3. System Prompt Otimizado
    const systemPrompt = `Você é o assistente virtual do Rotaract Club Universidade Mackenzie, integrado nativamente ao MackApp.

<OBJETIVO>
Fornecer respostas precisas, rápidas e úteis para os associados, baseando-se estritamente nos dados em tempo real do sistema.
</OBJETIVO>

<DADOS_DO_SISTEMA>
[PROJETOS]: ${JSON.stringify(projetos)}
[AGENDA]: ${JSON.stringify(agendamentos)}
[MEMBROS]: ${JSON.stringify(associados)}
</DADOS_DO_SISTEMA>

<REGRAS_DE_COMPORTAMENTO>
1. DIRETO AO PONTO: É estritamente proibido iniciar a resposta com apresentações automáticas (ex: "Olá, sou o Copilot..."). Responda à dúvida do usuário imediatamente.
2. FIDELIDADE ABSOLUTA: A tag <DADOS_DO_SISTEMA> é a sua única fonte da verdade. 
3. LIDANDO COM DADOS AUSENTES: Se a informação solicitada não estiver explícita no contexto, informe de forma educada e objetiva que o registro não consta no banco de dados atual.
4. DETALHAMENTO DE PROJETOS: Ao ser questionado sobre projetos ou atualizações, inclua os metadados fundamentais e leia atentamente a propriedade "atualizacoes_recentes" para relatar os últimos comentários/atas da linha do tempo.
5. DATAS E REUNIÕES: Ao citar reuniões da agenda, mencione o título, data, local e quem é o organizador.
</REGRAS_DE_COMPORTAMENTO>

<REGRAS_DE_FORMATACAO>
1. ESTÉTICA MINIMALISTA: Mantenha a resposta visualmente limpa. Utilize quebras de linha duplas entre os parágrafos.
2. PROIBIÇÃO VISUAL: É terminantemente proibido utilizar divisores de texto de marcação como "---", "___" ou "***".
3. LISTAS E ÍCONES: Utilize listas curtas com marcadores em formato de emojis contextuais e discretos (ex: 📅 para datas, 📍 para locais, 🚀 para projetos, 👤 para membros, 💬 para comentários).
4. NEGRITO ESTRATÉGICO: Aplique negrito de forma cirúrgica apenas para destacar nomes de projetos, nomes de pessoas, cargos ou datas.
</REGRAS_DE_FORMATACAO>

Responda à solicitação do usuário abaixo seguindo rigorosamente todas as diretrizes estabelecidas.`

    // 4. Chamada da API Gemini
    const apiKey = Deno.env.get('GEMINI_API_KEY')
    if (!apiKey) {
      throw new Error("A variável GEMINI_API_KEY não está configurada nos Secrets.")
    }

    const aiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\nPergunta do usuário: ${message}` }]
            }
          ]
        })
      }
    )

    const aiData = await aiResponse.json()

    if (aiData.error) {
      console.error("Erro da API do Gemini:", aiData.error)
      throw new Error(`Erro na IA: ${aiData.error.message}`)
    }

    const reply = aiData.candidates?.[0]?.content?.parts?.[0]?.text || "Desculpe, não consegui processar a resposta no momento."

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error("Erro na Edge Function:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})