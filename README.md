# Central Advocatícia

Painel pessoal com três áreas — **Demandas**, **Prospecções** e **Estudo** — e uma tela **Hoje** que consolida prazos, follow-ups e revisões pendentes.

Stack: Next.js 15 (App Router, Server Actions) · Supabase (Auth + Postgres com RLS) · Vercel.

## Funcionalidades

- **Hoje** — demandas atrasadas, do dia e dos próximos 7 dias; follow-ups de prospecção da semana; contador de revisões; conclusão de demanda com um clique.
- **Demandas** — tarefas com prazo, prioridade, status e vínculo a projeto/cliente; projetos com tipo, honorários e status.
- **Prospecções** — funil por etapa (lead → negociação), valor estimado, probabilidade, pipeline ponderado, próxima ação com data; ganhos e perdidos separados.
- **Estudo** — tópicos por módulo, aulas, flashcards e questões; revisão espaçada (algoritmo FSRS) com notas Errei / Difícil / Bom / Fácil.

## Acesso

Login por e-mail e senha (Supabase Auth). Só entram os e-mails listados em `ALLOWED_EMAILS`; sem a variável, ninguém entra. Todas as tabelas têm RLS restrita ao próprio usuário. O site não é indexado por buscadores.

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://fvskyhhryciotxalnhkq.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave publicável do projeto (Supabase → Project Settings → API Keys) |
| `ALLOWED_EMAILS` | seu e-mail (vários separados por vírgula) |

## Desenvolvimento local

```bash
cp .env.example .env.local   # preencha ALLOWED_EMAILS
npm install
npm run dev
```
