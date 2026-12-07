# Documentação Técnica - Portal SAMS Imóveis

Última revisão: 07/12/2026. Este documento descreve o sistema como ele está no código, não como foi planejado.

Legenda de estado: **[main]** já em produção; **[PR #2]** e **[PR #3]** implementados em Pull Request, ainda dependentes de aprovação e, no caso do PR #2, de configuração na Vercel.

## 1. Visão geral

| Item | Valor |
|---|---|
| Domínio oficial | lourivalsamsimoveis.com.br (com www) |
| Hospedagem | Vercel, deploy automático da branch `main`; prévia por Pull Request |
| Repositório | github.com/goncales26-cell/samsimoveis (público) |
| Arquitetura | Site estático (HTML com CSS e JavaScript embutidos) + função serverless |
| Conteúdo | Planilha Google publicada como CSV (7 abas) |
| Mídia | Cloudinary (cloud `samsimoveis`) e arquivo local `video-oportunidade.mp4` |
| Formulários | Web3Forms (chave de acesso pública, própria para uso no front-end) |
| Contador de visitas | [main] JSONBin direto do navegador; [PR #2] função `/api/visitas` |
| Analytics | [PR #3] GA4 opcional, desligado até receber o ID de medição |

## 2. Arquivos do repositório

| Arquivo | Função |
|---|---|
| `index.html` | Página principal. CSS e JS embutidos. Terminações de linha CRLF (preservar ao editar) |
| `visitas.html` | Painel de visitas. Terminações LF. [PR #2] sem senha no código; lê `/api/visitas` |
| `api/visitas.js` | [PR #2] Função serverless do contador (GET lê, POST incrementa) |
| `privacidade.html` | [PR #3] Política de privacidade (minuta LGPD, exige revisão jurídica) |
| `video-oportunidade.mp4` | Vídeo do popup "Oportunidade" |
| `sams-imoveis.png` | Imagem de compartilhamento/logotipo |
| `docs/DOCUMENTACAO_TECNICA.md` | Este documento |

## 3. Fonte de dados: planilha Google

ID da planilha: `1EFMvAcPC5H6T3yxv4KfqCvybrwPUw07kajZLJKJLr_g`. Cada aba é publicada na web como CSV e lida pelo `index.html` via `gid` (URLs na constante de configuração, em torno da linha 862). Alterações na planilha aparecem no site sem novo deploy, respeitado o cache do Google (alguns minutos).

| Aba (nome na planilha) | Chave no código | Seção do site |
|---|---|---|
| imovel | imoveis | Oportunidades e catálogo |
| vagas | vagas | Vagas de emprego |
| podcast | podcast | Podcast |
| parceiros | parceiros | Parceiros |
| agenda_servicos | agenda | Agenda de serviços |
| transporte | transporte | Horários de transporte |
| avisos | avisos | Mural de avisos |

### 3.1 Regras de exibição (comportamento real do código)

| Aba | Regra |
|---|---|
| imovel | Só aparece linha com `titulo` e `preco` preenchidos. O preço passa por `formatarPreco` (aceita "R$80,000", "1.500,50"; mantém texto como "Sob Consulta") |
| vagas | Só `status` igual a `aberta` (sem diferenciar maiúsculas). Contato em `contato_envio`: se tiver `@` vira e-mail, senão vira link do WhatsApp |
| podcast | Só linhas com `youtube_url` e `entrevistado` preenchidos |
| parceiros | Só `status` `ativo` ou `disponivel` (ignora acentos e maiúsculas) |
| agenda_servicos | Só `status` `ativo` com data (`dd/mm/aaaa`) igual ou posterior a hoje; datas inválidas ficam ocultas |
| transporte | Só `status` `ativo` ou `disponivel`; `imagem_url` pode ser URL completa ou caminho do Cloudinary |
| avisos | Só `status` `ativo`; coluna opcional `validade` (`dd/mm/aaaa`): vencido some automaticamente |

### 3.2 Colunas da aba imovel

`id, titulo, tipo, metragem, preco, descricao, status, video_url, bairro, quartos, vagas, financiamento, transacao`

Observação: o imóvel 7 ainda não tem descrição real (pendência de conteúdo).

## 4. Comportamentos do front-end

- **Popup de oportunidade**: abre uma vez por sessão (`sessionStorage`, chave `samsVideoOportunidadeExibido`) quando o visitante passa de 50% da rolagem ou move o mouse para fora pelo topo. Vídeo com `preload="metadata"`. Para ver de novo: janela anônima ou limpar o armazenamento da sessão.
- **Contador de visitas** [main]: lê e grava no JSONBin direto do navegador; a Master Key está exposta no código público (ver seção 8).
- **Contador de visitas** [PR #2]: `registrarVisita()` chama `POST /api/visitas` na primeira vez da sessão (chave `samsVisitaContada`) e `GET` nas seguintes; em falha mostra "–".
- **Hero e formulário de contato** [PR #3]: título "Casas, terrenos e chácaras no Jardim Santa Rita", botão de WhatsApp e seção `#contato` com formulário (Web3Forms) com campos Nome, WhatsApp, Interesse, Mensagem e consentimento, mais campo honeypot anti-spam.
- **Eventos GA4** [PR #3]: `whatsapp_click` (qualquer link `wa.me`) e `generate_lead` (envio do formulário). Só disparam se o GA4 estiver ativo.

## 5. Contador de visitas: função `/api/visitas` [PR #2]

Variáveis de ambiente (Vercel, ambientes Production e Preview):

| Variável | Conteúdo |
|---|---|
| `JSONBIN_ID` | ID do bin no JSONBin, com o conteúdo `{"visitas": <total>}` |
| `JSONBIN_KEY` | Chave de acesso da conta JSONBin (criar nova; não reutilizar a antiga) |

Comportamento: `GET` devolve `{"visitas": n}` com cache de 30 s; `POST` incrementa e só aceita `Origin` do domínio oficial, de `*.vercel.app` ou de localhost (403 caso contrário). Códigos tratados: 405, 403, 500 (variáveis ausentes), 502 (falha no JSONBin).

Limitação conhecida: a leitura seguida de escrita não é atômica; visitas simultâneas podem se perder. Aceitável para o volume atual.

## 6. Configuração do GA4 [PR #3]

No `<head>` do `index.html`: `window.SAMS_GA4_ID = '';`. Preencha com o ID de medição (formato `G-XXXXXXXXXX`) para ativar. Enquanto vazio, nenhum script do Google é carregado. Antes de ativar, decidir sobre aviso de cookies/consentimento e atualizar `privacidade.html`.

## 7. Fluxo de publicação

1. Criar branch a partir de `main`.
2. Abrir Pull Request; a Vercel gera a URL de prévia.
3. Revisar a prévia; aprovar e mesclar.
4. A Vercel publica `main` em produção automaticamente (mesclar equivale a publicar).

Para o PR #2, configurar as variáveis de ambiente antes de mesclar.

## 8. Segurança

- Chaves em código público: a Master Key do JSONBin da versão em `main` está no histórico do Git. A documentação do JSONBin informa que a Master Key não é adequada para o front-end e não pode ser apagada ou modificada; a mitigação é migrar para nova conta/bin pelo PR #2 e descartar a conta antiga. Fonte: https://jsonbin.io/api-reference
- A senha do painel `visitas.html` em `main` também está no código público; o PR #2 remove o login e o painel passa a exibir apenas o total, já público no rodapé.
- Web3Forms: a chave de acesso é pública por projeto; o risco é envio de spam, mitigado pelo honeypot.
- Não colocar chaves privadas em arquivos do repositório; usar variáveis de ambiente da Vercel.

## 9. Pendências conhecidas

| Item | Responsável | Estado |
|---|---|---|
| Criar conta/bin JSONBin e configurar variáveis na Vercel | Cliente/TI | Necessário para mesclar o PR #2 |
| ID de medição GA4 | Cliente | Aguardando |
| Dados reais do corretor (tempo de atuação, diferenciais, depoimentos, imóveis vendidos, endereço, redes sociais) | Cliente | Aguardando; não inventar |
| Revisão jurídica de `privacidade.html` | Cliente/jurídico | Aguardando |
| Descrição real do imóvel 7 | Cliente | Aguardando |
| Horários de transporte: data "Atualizado em 16/06/2026" desatualizada | Cliente | Confirmar vigência |
| Vagas sem data de publicação | Cliente | Avaliar coluna de data/validade |
| Carregamento inicial lento (~10 s) por 7 requisições CSV ao Google | Desenvolvimento | Não investigado |
| Testar envio real do formulário de contato | Desenvolvimento | Após a prévia do PR #3 |

## 10. Histórico

| Data | Alteração |
|---|---|
| 07/12/2026 | Fase 1 publicada (PR #1): oculta conteúdo vencido, padroniza preços, popup por rolagem; correções na planilha |
| 07/12/2026 | PR #2 aberto: contador seguro (`/api/visitas`), painel sem senha |
| 07/12/2026 | PR #3 aberto: Fase 2 (hero, formulário de contato, GA4 opcional, política de privacidade) |
| 07/12/2026 | Esta documentação |
