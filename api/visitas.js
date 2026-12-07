// Contador de visitas do portal SAMS Imóveis.
// Roda no servidor (função da Vercel). A chave do JSONBin fica SOMENTE nas
// variáveis de ambiente do projeto na Vercel (JSONBIN_ID e JSONBIN_KEY) e
// nunca é enviada ao navegador nem gravada no repositório.
//
//   GET  /api/visitas  -> { "visitas": 123 }            (apenas lê o total)
//   POST /api/visitas  -> { "visitas": 124 }            (soma 1 e devolve o novo total)

const ORIGENS_PERMITIDAS = [
  /^https:\/\/(www\.)?lourivalsamsimoveis\.com\.br$/,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
  /^http:\/\/localhost(:\d+)?$/
];

function urlDoBin() {
  return 'https://api.jsonbin.io/v3/b/' + encodeURIComponent(process.env.JSONBIN_ID);
}

async function lerTotal() {
  const resp = await fetch(urlDoBin() + '/latest', {
    headers: { 'X-Master-Key': process.env.JSONBIN_KEY }
  });
  if (!resp.ok) throw new Error('JSONBin leitura HTTP ' + resp.status);
  const dados = await resp.json();
  const total = Number(dados && dados.record && dados.record.visitas);
  return Number.isFinite(total) && total >= 0 ? total : 0;
}

async function gravarTotal(total) {
  const resp = await fetch(urlDoBin(), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Master-Key': process.env.JSONBIN_KEY
    },
    body: JSON.stringify({ visitas: total })
  });
  if (!resp.ok) throw new Error('JSONBin gravação HTTP ' + resp.status);
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!process.env.JSONBIN_ID || !process.env.JSONBIN_KEY) {
    return res.status(500).json({ erro: 'Contador não configurado.' });
  }

  try {
    if (req.method === 'GET') {
      const total = await lerTotal();
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
      return res.status(200).json({ visitas: total });
    }

    if (req.method === 'POST') {
      // Aceita gravação apenas de páginas do próprio site (reduz abuso casual).
      const origem = req.headers.origin || '';
      if (!ORIGENS_PERMITIDAS.some(function (re) { return re.test(origem); })) {
        return res.status(403).json({ erro: 'Origem não permitida.' });
      }
      const novoTotal = (await lerTotal()) + 1;
      await gravarTotal(novoTotal);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ visitas: novoTotal });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ erro: 'Método não permitido.' });
  } catch (erro) {
    console.error('Contador:', erro && erro.message);
    return res.status(502).json({ erro: 'Falha ao acessar o contador.' });
  }
};
