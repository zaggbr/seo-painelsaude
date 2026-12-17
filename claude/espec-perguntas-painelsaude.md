# Especificação: páginas de perguntas do PainelSaúde

Domínio: **painelsaude.com.br** (o mesmo da pílula dos vídeos). As páginas ficam no repositório que publica esse domínio (provavelmente `~/seo-painelsaude`, hospedado no Cloudflare Pages), e não no `zgc-painelsaude`, que publica o `meu.painelsaude.com.br`. Este arquivo vai para `claude/espec-perguntas-painelsaude.md` desse repositório.

## 0. Antes de codar

1. Confirme que este repositório publica `painelsaude.com.br`. Se não publicar, pare e avise.
2. Leia a estrutura do repositório (framework, rotas, dados, build, deploy) e proponha onde cada peça abaixo se encaixa. Espere a aprovação antes de escrever código.
3. Os links para as ferramentas do `meu.painelsaude.com.br` (`/bula/`, `/sus/`, `/glossario/`) são links normais para outro subdomínio. Não copie essas páginas.
4. Não altere páginas existentes além do bloco de link descrito no item 6.

## 1. Objetivo

Os vídeos da semana precisam de um lugar para pousar. A página tem duas funções, nesta ordem:

- **a. Responder à intenção** de quem veio do vídeo: a pessoa chega na pergunta dela e a resposta está logo ali.
- **b. Levar adiante:** para a página de venda do curso (educta.com.br) ou para dentro do silo, para aprofundar.

## 2. Modelo de páginas (decisão de SEO)

**Uma página de perguntas por silo, que acumula, e uma página central que muda toda semana.**

| Página | URL | Muda? | Indexa? |
|---|---|---|---|
| Central | `/perguntas/` | Toda semana: bloco "Desta semana" no topo | Sim |
| Por silo | `/perguntas/<silo>/` | Só cresce. Pergunta nova entra; nenhuma sai | Sim |

Regras:
- **Nunca remover uma pergunta.** Links de vídeos antigos apontam para `#<id>`. Se a resposta envelhecer, atualize o texto e a data `revisado`.
- **Semana misturada é normal.** Cada pergunta pertence a um silo (campo `silo`). Uma semana com 3 silos grava em 3 páginas, e a central mostra as 7 juntas.
- **Pergunta sem silo** (SUS, glossário, benefício etc.) vai para `/perguntas/geral/`.
- As páginas `/perguntas/<silo>/` existem mesmo que a página-guia do silo ainda não exista. Quando a guia existir, as duas se ligam.
- **Não dividir páginas longas em subpáginas:** o fragmento `#id` não passa por redirect. Com mais de 15 perguntas, agrupe por subtema com um índice no topo.
- Não criar página por semana nem arquivo por data (conteúdo fino, que fica órfão).

Destino dos links:
- Post do vídeo → `/perguntas/<silo>/?utm_source={rede}&utm_medium=social&utm_campaign=painelsaude-<A|B|C>&utm_content=<AAAA-Www>-<id>#<id>`
- Bio do IG/TikTok/YouTube → `/perguntas/?utm_source={rede}&utm_medium=bio`
- Pinterest → mesmo link do post, com `utm_source=pinterest`

## 3. Dados

`src/data/perguntas/<silo>.json` (adapte o caminho ao repositório):

```json
{
  "silo": "cuidador-de-idosos",
  "titulo": "Perguntas sobre cuidador de idosos",
  "intro": "2 a 3 frases.",
  "url_guia": null,
  "curso": { "nome": "...", "url": "https://educta.com.br/...", "imagem": "/img/cursos/....webp" },
  "perguntas": [
    {
      "id": "quedas-festas",
      "pergunta": "Como evitar quedas de idosos nas festas de fim de ano?",
      "termo": "termo de busca principal",
      "letra": "A",
      "resposta_curta": "40 a 60 palavras que respondem de cara.",
      "resposta_md": "Até 200 palavras de detalhe.",
      "fontes": [{ "nome": "Ministério da Saúde", "url": "https://www.gov.br/saude/..." }],
      "sensivel": true,
      "proximo_passo": { "tipo": "silo|guia|curso", "texto": "...", "url": "..." },
      "video": { "youtube_id": null, "miniatura": "/img/perguntas/quedas-festas.webp", "publicado": "2026-12-20" },
      "semana": "2026-W52",
      "revisado": "2026-12-18"
    }
  ]
}
```

`src/data/perguntas/_semana.json`: `{ "semana": "2026-W52" }`. É gravado pelo `/pagina-semana` e define o bloco "Desta semana" da central.

Validação no build (falha se não cumprir):
- `fontes` com pelo menos 1 item, de domínio oficial: `gov.br`, Anvisa, conselhos de classe, legislação (`planalto.gov.br`). Imprensa não conta.
- `id` único dentro do silo e nunca reaproveitado.
- `letra` C exige `proximo_passo.tipo = "curso"`.

## 4. Página por silo `/perguntas/<silo>/`

Ordem:
1. Breadcrumb: PainelSaúde › Perguntas › <silo>.
2. H1 + intro.
3. Índice das perguntas (âncoras), agrupado por subtema quando houver mais de 15.
4. Um bloco por pergunta, da mais nova para a mais antiga:
   - `H2` = pergunta, escrita como a pessoa buscaria
   - resposta curta (primeiro parágrafo, para trecho em destaque no Google)
   - vídeo com fachada (ver item 7)
   - detalhe em markdown
   - fontes oficiais com link
   - aviso, se `sensivel`: "Este conteúdo é informativo e não substitui a avaliação de um profissional de saúde."
   - caixa de próximo passo:
     - **curso** → caixa com a imagem do curso, nome e botão para o educta.com.br
     - **guia/silo** → link para a página-guia ou outra pergunta do silo
   - "Revisado em <data>"
5. Rodapé do silo: caixa do curso-âncora (se houver) + links para a guia e para `/perguntas/`.

Chegada pelo vídeo: `:target` destaca o bloco (borda na cor da marca) e `scroll-margin-top` evita que o cabeçalho cubra o título. Sem JavaScript.

## 5. Central `/perguntas/`

1. H1: "Perguntas sobre profissões e cuidados em saúde" (ajuste ao tom do portal).
2. **Desta semana:** as perguntas cuja `semana` é a de `_semana.json`, em cards (miniatura, pergunta, resposta curta, link para `/perguntas/<silo>/#<id>`).
3. **Por assunto:** lista de silos com o número de perguntas e as 3 mais recentes de cada um.
4. Cursos relacionados: caixa com os cursos-âncora dos silos que têm curso.

A central não repete o texto completo das respostas. O texto completo fica só na página do silo, para não duplicar conteúdo.

## 6. Ligações com o resto do portal

- Página-guia do silo (quando existir) neste repositório: bloco "Perguntas dos nossos vídeos", com as 3 mais recentes do silo correspondente e o link "Ver todas (N)".
- O bloco nas páginas do `meu.painelsaude.com.br` (`/bula/`, `/sus/`) fica para depois, como tarefa no `zgc-painelsaude`.
- Menu ou rodapé do portal: link para `/perguntas/`.

## 7. Peso

- Vídeo: fachada. Mostra só a miniatura com o botão de play, e o iframe do YouTube (`youtube-nocookie.com`) carrega no clique. Sem `youtube_id`, mostra só a miniatura, sem botão.
- Imagens em WebP, com `width`/`height` e `loading="lazy"` (menos a primeira da central). Miniatura com até 480 px de largura e imagem de curso com até 600 px.
- Sem bibliotecas novas.

## 8. SEO técnico

- `title` e `meta description` próprios por página. Silo: "<Silo>: perguntas e respostas | PainelSaúde".
- `canonical` sem parâmetros (as UTMs não podem gerar URLs indexadas).
- Schema: `BreadcrumbList`, `FAQPage` (pergunta + resposta curta) e `VideoObject` só quando houver `youtube_id`. O Google restringe o resultado rico de FAQ a sites oficiais e de saúde muito conhecidos; o schema fica, mas não conte com ele.
- Sitemap: central + páginas de silo, com `lastmod` igual à data de alteração mais recente do JSON.
- Autor ou responsável editorial e data de revisão visíveis (é conteúdo de saúde).

## 9. Integração com `/pagina-semana`

Depois que isto estiver em produção, a skill `~/agentes/painelsaude/.claude/skills/pagina-semana` deixa de parar e passa a:
1. acrescentar as perguntas da semana nos JSON dos silos (criar o arquivo se o silo for novo);
2. gravar `_semana.json`;
3. gerar as miniaturas em WebP a partir do quadro do vídeo (`saida/<id>/capa`);
4. rodar o build, abrir um PR e me mostrar o link de pré-visualização. Publicar só com a minha aprovação.

## 10. Aceite

- `/perguntas/` e uma página de silo com dados de teste abrem no build local.
- `#<id>` rola até a pergunta e a destaca.
- O build falha com uma fonte de imprensa ou um id repetido.
- Lighthouse mobile: Performance ≥ 90 nas duas páginas.
