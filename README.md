# MackApp — Copiloto Corporativo do Rotaract Club Universidade Mackenzie

Sistema de gestão integrada (ERP administrativo) para o Rotaract Club Universidade Mackenzie, com um **Copiloto Corporativo Inteligente** embutido: um assistente de IA que responde perguntas em linguagem natural sobre projetos, atas de reunião e agenda do clube, consultando os dados reais e atualizados do banco.

Projeto desenvolvido para a disciplina **IA Generativa Aplicada ao Desenvolvimento** (UniFECAF), como aplicação prática do desafio "Construindo um Copiloto Corporativo com IA".

## Descrição da Aplicação

O clube enfrentava um problema comum a organizações de qualquer porte: informações de projetos, decisões de reunião e compromissos institucionais espalhadas entre planilhas, grupos de WhatsApp e a memória de poucas pessoas da diretoria. O MackApp resolve isso com:

- **Autenticação e Perfis** — login por e-mail/senha, cadastro fechado por convite, modo Convidado (visitante sem login, com dados de contato mascarados) e onboarding obrigatório de perfil.
- **Associados** — listagem, busca e perfil detalhado dos membros do clube.
- **Projetos e Avenidas de Ação** — acompanhamento de projetos segmentados pelas 8 avenidas tradicionais do Rotary/Rotaract, com linha do tempo de comentários categorizados (Alinhamento, Decisão, Tarefa, Gargalo, Geral) que funciona como a "ata viva" de cada projeto.
- **Calendário/Agenda** — compromissos do Clube, do Distrito 4563 e da Rotaract Brasil.
- **Copiloto Corporativo (IA)** — chat flutuante, disponível apenas para associados autenticados, que consulta em tempo real projetos, atas e agenda para responder perguntas em linguagem natural.

## Tecnologias Utilizadas

**Frontend**
- React 19 + TypeScript
- Vite 6
- Tailwind CSS 4
- lucide-react (ícones)

**Backend**
- Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions em Deno)

**IA Generativa**
- Google Gemini API (`gemini-3.5-flash`), consumida server-side via Edge Function, com técnica de RAG simplificado (busca dos dados do clube e injeção no prompt a cada pergunta)

**Deploy**
- Vercel (PWA instalável)

## Ferramentas de IA Utilizadas no Desenvolvimento

- **Google AI Studio (Gemini):** usado para construir a fundação do projeto e as telas iniciais a partir de descrições em linguagem natural.
- **VS Code + GitHub Copilot Pro:** usado, após a exportação do projeto para o GitHub, para o restante do desenvolvimento — módulos de Associados, Projetos, Calendário, integração com Supabase e a lógica do Copiloto.

A documentação teórica completa sobre o uso de IA no desenvolvimento deste projeto está em [`PARTE-TEORICA.md`](PARTE-TEORICA.md).

## Como Executar o Projeto

**Pré-requisitos:** Node.js e uma conta/projeto no [Supabase](https://supabase.com).

1. Clone o repositório e instale as dependências:
   ```bash
   npm install
   ```
2. Crie um arquivo `.env` na raiz do projeto com as seguintes variáveis:
   ```
   VITE_SUPABASE_URL=<url do seu projeto Supabase>
   VITE_SUPABASE_ANON_KEY=<chave anon do seu projeto Supabase>
   GEMINI_API_KEY=<sua chave da API do Gemini>
   ```
3. Configure a variável `GEMINI_API_KEY` como *secret* na Edge Function `copilot-chat` do seu projeto Supabase (`supabase secrets set GEMINI_API_KEY=...`).
4. Rode o app em modo desenvolvimento:
   ```bash
   npm run dev
   ```
   A aplicação ficará disponível em `http://localhost:3000`.

**Deploy das Edge Functions** (necessário para o Copiloto funcionar):
```bash
supabase functions deploy copilot-chat
supabase functions deploy invite-user
```
