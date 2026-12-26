# Plano da Fase 2: experiência de uso do Câmeras Rolante

**Status:** implementada na branch `feat/v2-compacta`; faltam o teste em celular real e a release v2.0.0. Em 26/12/2026 o desenho do item 6 foi trocado por uma versão compacta: textos e controles menores, sem o resumo no cabeçalho e sem o quadro "Ao vivo" na faixa. O que vale está na seção 9 de `docs/brand/cameras-rolante/README.md`. A Fase 0 saiu na v1.1.4 (dependências, cabeçalhos de segurança, canonical e 301 do domínio antigo). Plano revisado contra o código e a produção em 22/12/2026.

**Contexto e decisões já tomadas:**

- Manter o Render no plano Free.
- Escopo só com as câmeras de Rolante (nada de câmeras da região).
- As horas sem print são indisponibilidade das próprias câmeras; não há investigação de logs nem alerta de captura.
- Domínio próprio para as imagens do R2 segue pendente da decisão sobre migrar o DNS de `rolanters.com.br` para o Cloudflare.

**Objetivo:** melhorar o uso real do site, principalmente no celular e nos momentos em que uma câmera cai ou o rio sobe.

## Release e ordem de execução

Tudo sai num PR só e numa release só, a **v2.0.0**: as melhorias e o desenho novo juntos.

Ordem dos commits: `0 → 1 → 6 → 3 → 4 → 5 → 2`. A numeração dos itens foi mantida; só a ordem muda:

- O item 6 (desenho) vem antes dos itens 3, 4, 5 e 2 porque todos mexem nas mesmas telas.
- O item 2 vem por último porque abre o print na tela ampliada (item 4) e depende do salto por dia (item 5) para mostrar os vizinhos de um print antigo.
- O bump automático só gera patch. Antes do PR de release, rodar o `bump.yml` com `kind: major`.

## Decisões de 22/12/2026

- Melhorias e desenho novo saem juntos, num PR só, como v2.0.0.
- No tema claro, a terracota de textos e links passa a `#a3582a`. O símbolo da marca continua `#b4622f`.

## Itens

### 0. Desligar a captura no ambiente local

- **O que:** uma variável no `.env.local` (por exemplo `CAPTURE_OFF=1`) que impede o agendador de subir em `instrumentation.ts`.
- **Por que:** o `.env.local` aponta para o bucket de produção e o primeiro print sai 10 s depois de o servidor subir. Cada verificação manual desta fase gravaria prints duplicados no histórico real.
- **Pronto quando:** com a variável ligada, o servidor local lista o histórico e não grava nada. Sem ela, nada muda em produção.
- **Arquivos:** `instrumentation.ts`, `AGENTS.md` (documentar a variável).

### 1. Fallback do último print quando a câmera cai

- **O que:** se o vídeo ao vivo não conectar ou ficar fora do ar, mostrar o print mais recente do histórico no lugar do quadro vazio, com um aviso claro do tipo "sem sinal · último print às HH:MM".
- **Por que:** é a informação que a pessoa quer na hora da chuva; hoje o cartão fica só com "FORA DO AR".

**O que falta no player atual para isso funcionar** (`components/CameraPlayer.tsx`):

- **Ele desiste.** Depois de 10 falhas seguidas, só o botão de recarregar reinicia. Para o vídeo voltar sozinho, precisa continuar tentando em ritmo lento (a cada 25 s).
- **Uma transmissão congelada pode parecer ao vivo.** O evento `playing` zera o contador de falhas. Se a lista do stream parar de avançar, cada recarga toca os últimos segundos e volta a marcar "AO VIVO", sem nunca chegar a "FORA DO AR". O contador só deve zerar depois de cerca de 10 s de reprodução contínua.
- **iPhone antigo não detecta a queda.** Sem suporte a hls.js, o vídeo usa o HLS nativo, e esse caminho não escuta o evento `error`. O status fica preso em "carregando…".
- **"conectando…" aparece em verde**, com a mesma cor do "AO VIVO".

**Regras do fallback:**

- Aparece na primeira falha ou depois de 10 s sem reproduzir, sem esperar o "FORA DO AR".
- O aviso mostra a data quando o print não é de hoje: "sem sinal · último print em 20/12 às 16:43". A captura usa o mesmo stream, então a câmera pode estar sem print há horas ou dias.
- O último print é buscado de novo a cada tentativa lenta.
- Clicar na imagem amplia o print, não o vídeo morto.
- Um print que a pessoa abriu no histórico continua na tela; o fallback não o substitui.
- Sem nenhum print, ou com erro no `/api/frames`, o cartão fica como é hoje.

- **Pronto quando:** câmera fora do ar exibe o último print com horário e sem parecer ao vivo; ao voltar o sinal, o vídeo retoma sozinho em até 40 s, inclusive depois de 10 minutos fora.
- **Arquivos prováveis:** `components/CameraCard.tsx`, `components/CameraPlayer.tsx`, `components/CameraCard.module.css`. A API não muda: `/api/frames?cam=<id>&limit=1` já devolve o último print.

### 2. Link compartilhável do print

- **O que:** deep link com câmera e horário do print (por exemplo `?cam=ponte-grassmann&print=2026-12-16T164346`), botão de copiar link e botão de mandar no WhatsApp. Ao abrir o link, o site já abre o print ou o ao vivo indicado.
- **Por que:** hoje o estado fica só na tela; não dá para mandar no WhatsApp o print de um horário específico.

**Como resolver o link:**

- O servidor resolve o print em `app/page.tsx`, porque o navegador não conhece a `R2_PUBLIC_URL`. O valor de `print` é o mesmo cursor que a API já usa (`parseCursor`).
- `?cam=` sozinho abre o ao vivo ampliado; com `print`, abre o print ampliado.
- Só consultar o dia se ele estiver em `days(cam)`. O cache em memória não tem limite de chaves, então datas inventadas na URL ocupariam memória e gerariam chamadas ao R2.
- Erro no R2 ao resolver o print não pode derrubar a página inicial: ela abre normalmente, sem o print.

**Casos que o plano original não cobria:**

- **Link vencido.** A retenção apaga prints com mais de 30 dias. O site abre com o aviso "este print não está mais disponível" e mostra o ao vivo da câmera.
- **Câmera removida, inativa ou parâmetro inválido.** Abre a página normal, sem erro.
- **Barra de endereço.** Abrir um print atualiza a URL e fechar limpa, sem criar entradas no histórico do navegador (`replaceState`).

**Prévia no WhatsApp (deixa de ser extra opcional):** o próprio print pode ser a imagem do link, sem gerar imagem nova. Basta trocar o `metadata` da página por `generateMetadata` com `openGraph.images` apontando para o print (cerca de 160 KB). Segundo a documentação do Next instalado, isso tem prioridade sobre o `app/opengraph-image.png`. Manter o canonical em `/` e repetir título e descrição, porque o `openGraph` da página substitui o do layout.

- **Pronto quando:** abrir o link em outra aba restaura o print; copiar e compartilhar funcionam no celular e no desktop; o link colado no WhatsApp mostra a imagem e o horário do print; um link vencido mostra o aviso.
- **Arquivos prováveis:** `app/page.tsx`, `components/CamerasApp.tsx`, `components/Overlay.tsx`, `lib/link.ts` (novo, com teste).
- **Observação:** o botão do WhatsApp é um link `https://wa.me/?text=…`. A cópia usa `navigator.clipboard`, que só existe em HTTPS ou `localhost`; pelo IP da rede local ela falha.

### 3. Mosaico e vídeo ampliado com nome, status e reconexão

- **O que:** rótulo com o nome da câmera em cada vídeo do mosaico em tela cheia, status (ao vivo, reconectando, fora do ar) e o mesmo player resiliente dos cartões, com o fallback do item 1.
- **Por que:** hoje o mosaico mostra vídeos sem identificação e usa um player mais simples, sem reconexão automática.

**O que falta:**

- **O vídeo ampliado tem o mesmo problema.** `components/Overlay.tsx` também usa o `attachHls`. Corrigir os dois juntos e apagar o `attachHls.ts`, que fica sem uso.
- **Os cartões continuam baixando vídeo por trás.** Numa amostra de 22/12, as duas câmeras somavam cerca de 8 Mbps (60 MB por minuto). Com o mosaico aberto, cada câmera é baixada duas vezes: cerca de 120 MB por minuto no 4G de quem está olhando o rio.
- **O que muda:** pausar os players dos cartões enquanto o mosaico ou o vídeo ampliado estiver aberto, e pausar todos quando a aba estiver oculta. Ao voltar, o vídeo reconecta no ponto atual.

- **Pronto quando:** cada vídeo do mosaico mostra a câmera e o status; uma queda reconecta sozinha no mosaico e no ampliado; com o mosaico aberto, a aba Network mostra só um stream por câmera.
- **Arquivos prováveis:** `components/GridView.tsx`, `components/GridView.module.css`, `components/Overlay.tsx`, `components/CameraPlayer.tsx`, `components/CamerasApp.tsx`, `components/attachHls.ts` (apagar).

### 4. Tela ampliada, celular e acessibilidade

- **O que:** botão visível de fechar na tela ampliada, semântica de diálogo com foco preso e devolvido ao fechar, abertura do vídeo ampliado por teclado, alvos de toque de pelo menos 44 px e ajuste de contraste para passar no WCAG AA.
- **Por que:** no celular não existe botão de fechar e os botões de ícone têm 32 px; textos secundários ficam abaixo de 4,5:1 de contraste.

**Como fazer com pouco código:** usar o `<dialog>` nativo com `showModal()` na tela ampliada e no mosaico. Ele entrega foco preso, foco devolvido e Esc. O botão voltar do Android também fecha o diálogo nos navegadores que suportam isso. Remover os listeners de Esc de `CamerasApp.tsx` e `AdminGallery.tsx`, que ficariam duplicados.

**O que falta:**

- **No celular em pé, ampliar não amplia.** Numa tela de 390 px, o cartão mostra a imagem com 348 px e a tela ampliada com 342 px, por causa da margem de 24 px. Em tela estreita, a imagem deve ocupar a largura toda.
- **Não dá para trocar de print na tela ampliada.** Ela recebe só uma imagem fixa. Levar as setas (botões e teclado) para lá.
- **O print ampliado também não abre por teclado**, só o vídeo estava listado.
- **O admin usa a mesma tela ampliada.** Conferir a galeria do `/admin` depois da mudança.
- **A página não deve rolar por trás** com a tela ampliada aberta.

**Alvos de toque abaixo de 44 px:** botões do cartão (32), fechar do mosaico (36), tema e mosaico no topo (38), setas do print (40), link da fonte (ícone de 14) e o botão "novas" do histórico.

**Contraste medido (mínimo AA: 4,5:1).** O problema existe nos dois temas, não só no claro:

| Texto | Hoje (fundo / cartão / área da imagem) | Proposta | Resultado |
| --- | --- | --- | --- |
| `--muted`, claro | 2,96 / 3,14 / 2,70 | `#726a5e` | 5,03 / 5,33 / 4,58 |
| `--muted`, escuro | 4,06 / 3,83 / 3,42 | opacidade 0,58 | 5,79 / 5,33 / 4,61 |
| Links terracota, claro | 4,19 / 4,44 / 3,81 | `#a3582a` | 4,97 / 5,27 / 4,52 |
| Texto terracota sobre `--selection` ("Ao vivo", "novas") | 3,26 no claro; cerca de 3 no escuro | usar `--ink` no texto | passa nos dois |

- **Pronto quando:** dá para abrir, navegar e fechar tudo só com teclado e com o dedo; a imagem ampliada ocupa a largura toda do celular; o contraste passa no AA nos dois temas.
- **Arquivos prováveis:** `components/Overlay.tsx`, `components/Overlay.module.css`, `components/GridView.tsx`, `components/CamerasApp.tsx`, `components/AdminGallery.tsx`, `components/CameraCard.tsx`, `components/CameraCard.module.css`, `components/CamerasApp.module.css`, `components/GridView.module.css`, `components/HistoryStrip.module.css`, `app/globals.css`, `docs/brand/cameras-rolante/README.md` (tabela de cores).

### 5. Histórico com salto por dia

- **O que:** seletor de dia para pular direto até a data desejada no histórico, mantendo a rolagem infinita e as setas.
- **Por que:** com 30 dias e 24 prints por dia, chegar a três dias atrás exige muita rolagem.

**Como fazer:**

- `<select>` com os dias que têm print, igual ao da galeria do admin. Não há como escolher um dia vazio.
- O `/api/frames` passa a devolver também `days`. Não custa chamada extra ao R2: a rota já lê essa lista para montar a resposta.
- O salto usa a API que já existe: `before=<dia>T240000` devolve o dia a partir do print mais recente (testado em produção).

**Regras que faltavam:**

- **Primeiro print do dia** é o mais recente dele, à esquerda, porque a faixa vai do mais novo para o mais antigo.
- **Voltar ao presente:** botão "mais recentes", que recarrega a faixa do início. Num dia antigo, a seta "mais recente" para no último print daquele dia.
- **Pausar a busca de prints novos enquanto a faixa está num dia antigo.** O `after` devolve os prints mais recentes de todos, não os seguintes ao cursor. Sem a pausa, os de hoje entrariam colados no dia antigo, com um buraco no meio.
- **Descartar a resposta em andamento** ao trocar de dia, para não misturar prints de dois dias.

- **Pronto quando:** escolher um dia leva direto ao print mais recente dele; rolar continua para os dias anteriores; ficar 2 minutos num dia antigo não insere prints de hoje; "mais recentes" volta ao normal.
- **Arquivos prováveis:** `components/HistoryStrip.tsx`, `components/HistoryStrip.module.css`, `app/api/frames/route.ts`.

### 6. Desenho novo (v2)

- **O que:** reorganizar a página pública para ficar mais intuitiva, principalmente no celular. Primeiro um protótipo aprovado, depois o código.
- **Por que:** o redesign da v1.1.0 trocou só cores, fonte e bordas; a organização da tela e as interações continuaram as mesmas.

**O que hoje é pouco intuitivo:**

- **O histórico fica escondido** atrás de um botão só com ícone, sem texto.
- **Nada indica que o vídeo amplia ao clicar.**
- **Marca, relógio, botões, título e fonte vêm antes da primeira câmera.** No celular, isso empurra o vídeo para baixo.
- **No celular em pé, o mosaico repete a página:** uma câmera embaixo da outra, na largura toda.
- **O botão de atualizar perde a função** quando o player se recupera sozinho (item 1).

**Protótipo:** [Câmeras Rolante v2](https://claude.ai/artifact/EJZ1rzcdRnW9H9RpFjYSiF) (privado, aprovado em 22/12/2026).

**O que o protótipo propõe:**

- **Nada cobre a imagem ao vivo.** O estado fica numa barra logo abaixo, porque um aviso por cima esconderia a régua do rio no celular: neutra ao vivo, terracota num print, vermelha sem sinal. As setas aparecem só com um print aberto.
- **Imagem de ponta a ponta no celular**, sem margem lateral.
- **Margens menores no computador:** 16 px nas laterais da página e entre as câmeras, 12 px dentro do cartão.
- **Cabeçalho compacto**, com um resumo ("2 câmeras ao vivo", "1 de 2 câmeras sem sinal"). A fonte e os links das câmeras vão para o rodapé.
- **Histórico sempre visível**, com o seletor de dia. "Ao vivo" é o primeiro quadro da faixa e fica fixo; tocar nele volta ao presente.
- **Ações com texto:** "Ampliar" e "Compartilhar". O botão de atualizar sai.
- **Ampliar de verdade no celular em pé:** a imagem ocupa a altura da tela, abre com a régua no centro e a pessoa arrasta para os lados. "Ver inteira" mostra a imagem toda.
- **Mosaico vira "Tela cheia"** e some no celular em pé, onde só repetia a página.

**O que não muda:** a identidade da família Rolante (Inter, um acento terracota, sem sombra nem gradiente), o tema escuro como padrão, o status em verde e vermelho, a grade na largura toda e o `/admin`.

**Custo do histórico sempre visível:** toda visita passa a chamar o `/api/frames` e a baixar as miniaturas que aparecem na tela. O cache de 20 s do servidor limita as listagens no R2 a cerca de 520 mil por mês no pior caso (duas câmeras, visita o tempo todo), abaixo do limite gratuito de 1 milhão. Manter `loading="lazy"` nas miniaturas.

- **Pronto quando:** o protótipo está aprovado e a página pública segue o desenho em 375, 760 e 1080 px.
- **Arquivos prováveis:** `components/CamerasApp.tsx`, `components/CameraCard.tsx`, `components/HistoryStrip.tsx`, os CSS Modules deles, `app/page.tsx`, `docs/brand/cameras-rolante/README.md`.

## Como executar

- Um PR só, de `feat/v2` para `develop`, com um commit por item e CI verde (typecheck, testes e build).
- Depois, o PR de release `develop → main` publica a v2.0.0.
- O `npm test` só roda `lib/*.test.ts`. Lógica pura nova vai para `lib/` com teste: leitura e escrita do link, texto do último print (hoje ou outro dia) e regra de reconexão.
- Verificação manual no build local, com a captura desligada (item 0), e em produção após o deploy.

### Roteiro de verificação manual

1. **Câmera caindo:** no DevTools, bloquear `*.m3u8` na aba Network. Desbloquear simula a volta do sinal. Não trocar a URL da câmera no `/admin` local: ele grava a configuração de produção.
2. **Stream sem segmentos novos:** bloquear só `*.mp4`, com o `.m3u8` respondendo.
3. **Celular real:** um iPhone e um Android, em pé e deitado, incluindo o botão voltar do Android e sair e voltar para a aba.
4. **Teclado:** percorrer cartão, histórico, tela ampliada e mosaico sem o mouse.
5. **WhatsApp:** só depois do deploy, porque a prévia precisa da URL pública.

## Fora do escopo desta fase

- Novas câmeras, seção "Região", nível do rio e cotas, comparação com a última cheia.
- App instalável (PWA) e testes de interface com Playwright (Fase 3).
- Cache de borda no `/api/frames` e domínio próprio do R2 (dependem de decisão de infraestrutura).
