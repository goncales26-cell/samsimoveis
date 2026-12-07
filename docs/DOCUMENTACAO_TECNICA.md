# Documentação Técnica - Portal SAMS Imóveis

Última revisão: 07/12/2026. Este documento descreve o sistema como ele está no código, não como foi planejado.

Legenda de estado: **[main]** já em produção; **[PR #7]** (YouTube ao vivo) implementado em Pull Request, aguardando o canal.

## 1. Visão geral

| Item | Valor |
|---|---|
| Domínio oficial | lourivalsamsimoveis.com.br (com www) |
| Hospedagem | Vercel, deploy automático da branch `main`; prévia por Pull Request |
| Repositório | github.com/goncales26-cell/samsimoveis (público) |
| Arquitetura | Site estático (HTML com CSS e JavaScript embutidos) + função serverless |
| Conteúdo | Planilha Google publicada como CSV (7 abas) |
| Mídia | Cloudinary (cloud `samsimoveis`) e arquivo local `video-oportunidade.mp4` |
| Formulários | Web3Forms (chave de acesso pública). Ouvidoria e "Fale com o corretor" usam a mesma chave; os envios chegam por e-mail ao endereço ligado à chave. No plano gratuito não há painel de consulta |
| Contador de visitas | [main] Função `/api/visitas` (JSONBin, chave só na Vercel) |
| Painel do corretor | [main] `visitas.html` com usuário e senha conferidos em `/api/painel` |
| Canal do YouTube | [PR #7] Função `/api/youtube`: janela ao vivo e transmissões anteriores |
| Analytics | [main] GA4 opcional, desligado até receber o ID de medição |

## 2. Arquivos do repositório

| Arquivo | Função |
|---|---|
| `index.html` | Página principal. CSS e JS embutidos. Terminações de linha CRLF (preservar ao editar) |
| `visitas.html` | Painel de visitas com tela de login. Terminações LF. Nenhum segredo no arquivo |
| `api/visitas.js` | Função do contador público (GET lê, POST incrementa) |
| `api/painel.js` | Login do painel (POST) e leitura dos dados com token (GET) |
| `api/youtube.js` | [PR #7] Consulta o canal do YouTube (ao vivo, agendada, vídeos anteriores) |
| `privacidade.html` | Política de privacidade (minuta LGPD, exige revisão jurídica) |
| `video-oportunidade.mp4` | Vídeo do popup "Oportunidade" |
| `logo-podcast-quilombo.webp` | Logotipo do podcast usado no site (480 px, 62 KB) |
| `logo-quilombo.png` | Logotipo original do podcast (2 MB); não é carregado pelo site |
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
| podcast | Só linhas com `youtube_url` e `entrevistado` preenchidos. Aparecem na seção Podcast Quilombo do Sudoeste - SP |
| parceiros | Só `status` `ativo` ou `disponivel` (ignora acentos e maiúsculas) |
| agenda_servicos | Só `status` `ativo` com data (`dd/mm/aaaa`) igual ou posterior a hoje; datas inválidas ficam ocultas |
| transporte | Só `status` `ativo` ou `disponivel`; `imagem_url` pode ser URL completa ou caminho do Cloudinary |
| avisos | Só `status` `ativo`; coluna opcional `validade` (`dd/mm/aaaa`): vencido some automaticamente |

### 3.2 Colunas da aba imovel

`id, titulo, tipo, metragem, preco, descricao, status, video_url, bairro, quartos, vagas, financiamento, transacao`

Observação: o imóvel 7 ainda não tem descrição real (pendência de conteúdo).

## 4. Comportamentos do front-end

- **Popup de oportunidade**: abre uma vez por sessão (`sessionStorage`, chave `samsVideoOportunidadeExibido`) quando o visitante passa de 50% da rolagem ou move o mouse para fora pelo topo. Vídeo com `preload="metadata"`. Para ver de novo: janela anônima ou limpar o armazenamento da sessão.
- **Contador de visitas**: `registrarVisita()` chama `POST /api/visitas` na primeira vez da sessão (chave `samsVisitaContada`) e `GET` nas seguintes; em falha mostra "–".
- **Seção Podcast Quilombo do Sudoeste - SP** (`#podcast`): logotipo, título igual ao do logotipo e os episódios da aba `podcast`. Sem episódios, mostra "Em breve, os primeiros episódios estarão aqui.". O item de menu é "Podcast".
- **Seção Ouvidoria** (`#ouvidoria`): formulário de sugestões e reclamações (Web3Forms), antes parte da seção "Comunidade".
- **Janela ao vivo e arquivo do canal** [PR #7]: ver seção 6.
- **Hero e formulário de contato**: título "Casas, terrenos e chácaras no Jardim Santa Rita", botão de WhatsApp e seção `#contato` com formulário (Web3Forms) com campos Nome, WhatsApp, Interesse, Mensagem e consentimento, mais campo honeypot anti-spam.
- **Eventos GA4**: `whatsapp_click` (qualquer link `wa.me`) e `generate_lead` (envio do formulário). Só disparam se o GA4 estiver ativo.

## 5. Contador de visitas e painel do corretor

Variáveis de ambiente (Vercel, ambientes Production e Preview):

| Variável | Tipo | Conteúdo |
|---|---|---|
| `JSONBIN_ID` | Config | ID do bin no JSONBin, com o conteúdo `{"visitas": <total>}` |
| `JSONBIN_KEY` | Secret | Master Key da conta JSONBin atual (a conta antiga foi apagada) |
| `PAINEL_USUARIO` | Config | Usuário de acesso ao painel |
| `PAINEL_SENHA` | Secret | Senha de acesso ao painel |

Os valores não ficam no repositório. Para trocar a senha, altere `PAINEL_SENHA` na Vercel e faça um novo deploy (variáveis só valem em deploys novos); as sessões abertas deixam de valer.

Comportamento: `GET` devolve `{"visitas": n}` com cache de 30 s; `POST` incrementa e só aceita `Origin` do domínio oficial, de `*.vercel.app` ou de localhost (403 caso contrário). Códigos tratados: 405, 403, 500 (variáveis ausentes), 502 (falha no JSONBin).

**Painel (`/api/painel`)**: `POST` com `{usuario, senha}` devolve um token assinado (HMAC) válido por 8 horas, guardado em `sessionStorage` (chave `samsPainelToken`); `GET` com `Authorization: Bearer <token>` devolve o total. Credenciais inválidas esperam 1 segundo antes de responder 401. O botão "Sair" apaga o token. O total de visitas continua público no rodapé do site; o login protege apenas o acesso à tela do painel.

Limitações conhecidas: a leitura seguida de escrita do contador não é atômica (visitas simultâneas podem se perder); "Dias online" e "Contador iniciado em" usam a data fixa 01/06/2026 no código; não há limite de tentativas de login além do atraso de 1 segundo.

## 6. Canal do YouTube [PR #7, aguardando o canal]

`api/youtube.js` consulta a lista de envios do canal (`playlistItems`, playlist `UU` + ID do canal sem o `UC`) e os detalhes (`videos`): 2 unidades de cota por atualização, cache de 2 minutos (limite gratuito de 10.000 por dia). Variáveis (Production e Preview):

| Variável | Tipo | Conteúdo |
|---|---|---|
| `YOUTUBE_CHANNEL_ID` | Config | ID do canal (começa com `UC`) |
| `YOUTUBE_API_KEY` | Secret | Chave da YouTube Data API v3, restrita a essa API |

Sem as variáveis, a função responde `configurado: false` e o portal não mostra nada do canal. No portal: janela com player quando há transmissão ao vivo (não reabre na mesma sessão depois de fechada), botão "Assistir ao vivo agora", aviso da próxima transmissão agendada e grade com até 24 vídeos anteriores na seção Podcast. Player em `youtube-nocookie.com`; consulta a cada 3 minutos com a página aberta. A API pode demorar alguns minutos para reconhecer uma transmissão recém-iniciada. A política de privacidade deve citar o YouTube.

## 7. Configuração do GA4

No `<head>` do `index.html`: `window.SAMS_GA4_ID = '';`. Preencha com o ID de medição (formato `G-XXXXXXXXXX`) para ativar. Enquanto vazio, nenhum script do Google é carregado. Antes de ativar, decidir sobre aviso de cookies/consentimento e atualizar `privacidade.html`.

## 8. Fluxo de publicação

1. Criar branch a partir de `main`.
2. Abrir Pull Request; a Vercel gera a URL de prévia.
3. Revisar a prévia; aprovar e mesclar.
4. A Vercel publica `main` em produção automaticamente (mesclar equivale a publicar).

Antes de mesclar uma PR que dependa de variáveis de ambiente, cadastrá-las na Vercel e gerar uma prévia nova para testar.

## 9. Segurança

- A Master Key e a senha do painel da versão antiga continuam visíveis no histórico público do Git. A conta antiga do JSONBin foi apagada em 07/12/2026, o que invalida a chave antiga. A senha antiga do painel deve ser considerada comprometida (trocar onde mais tiver sido usada).
- Chaves e senhas ficam só nas variáveis de ambiente da Vercel (tipo Secret quando não precisam ser lidas depois). Nunca em arquivos do repositório.
- Web3Forms: a chave de acesso é pública por projeto; o risco é envio de spam, mitigado pelo honeypot (formulário de contato da PR #3).
- Textos vindos do YouTube e da planilha são inseridos na página como texto, não como HTML, no código novo.
- Referência do JSONBin sobre o uso da Master Key: https://jsonbin.io/api-reference

## 10. Pendências conhecidas

| Item | Responsável | Estado |
|---|---|---|
| Fase 2 publicada: conferir o aspecto no celular | Cliente/TI | Formulário testado, e-mail recebido; celular pendente |
| Canal do YouTube: ID do canal, chave da API, variáveis na Vercel, teste real e mesclar a PR #7 | Professor/TI | Aguardando o canal |
| Áudio de apresentação do podcast (YouTube ou arquivo direto no site) | Cliente | Aguardando |
| ID de medição GA4 | Cliente | Aguardando |
| Dados reais do corretor (tempo de atuação, diferenciais, depoimentos, imóveis vendidos, endereço, redes sociais) | Cliente | Aguardando; não inventar |
| Revisão jurídica de `privacidade.html` e inclusão do YouTube | Cliente/jurídico | Aguardando |
| Descrição real do imóvel 7 | Cliente | Aguardando |
| Horários de transporte: data "Atualizado em 16/06/2026" desatualizada | Cliente | Confirmar vigência |
| Vagas sem data de publicação | Cliente | Avaliar coluna de data/validade |
| Carregamento inicial lento (~10 s) por 7 requisições CSV ao Google | Desenvolvimento | Não investigado |
| Painel: "Dias online" fixo e botão de ajuste | Desenvolvimento | Opcional |
| `logo-quilombo.png` (2 MB) no repositório | Cliente | Decidir se remove |

## 11. Histórico

| Data | Alteração |
|---|---|
| 07/12/2026 | Fase 1 publicada (PR #1): oculta conteúdo vencido, padroniza preços, popup por rolagem; correções na planilha |
| 07/12/2026 | PR #2 publicado: contador seguro (`/api/visitas`); conta JSONBin nova; antiga apagada |
| 07/12/2026 | PR #5 publicado: painel com usuário e senha conferidos no servidor (`/api/painel`) |
| 07/12/2026 | PR #6 publicado: seção Podcast Quilombo do Sudoeste - SP com logotipo; Ouvidoria em seção própria |
| 07/12/2026 | PR #3 publicado: Fase 2 (hero, formulário "Fale com o corretor", GA4 opcional desligado, política de privacidade); envio de teste recebido por e-mail |
| 07/12/2026 | PR #7 aberto: janela ao vivo e arquivo de transmissões do canal do YouTube |
| 07/12/2026 | Esta documentação |
