// Acesso ao Painel do Corretor (visitas.html).
// Usuário e senha ficam SOMENTE nas variáveis de ambiente da Vercel
// (PAINEL_USUARIO e PAINEL_SENHA) e são conferidos aqui, no servidor.
//
//   POST /api/painel  corpo {usuario, senha} -> { token }   (válido por 8 horas)
//   GET  /api/painel  cabeçalho Authorization: Bearer <token> -> { visitas }

const crypto = require('crypto');

const VALIDADE_MS = 8 * 60 * 60 * 1000;

function segredo() {
  return crypto.createHash('sha256')
    .update('painel|' + process.env.PAINEL_USUARIO + '|' + process.env.PAINEL_SENHA + '|' + process.env.JSONBIN_KEY)
    .digest();
}

function assinar(texto) {
  return crypto.createHmac('sha256', segredo()).update(texto).digest('hex');
}

function iguais(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function criarToken() {
  const exp = String(Date.now() + VALIDADE_MS);
  return exp + '.' + assinar(exp);
}

function tokenValido(token) {
  const partes = String(token || '').split('.');
  if (partes.length !== 2) return false;
  const exp = Number(partes[0]);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  return iguais(partes[1], assinar(partes[0]));
}

async function lerTotal() {
  const resp = await fetch('https://api.jsonbin.io/v3/b/' + encodeURIComponent(process.env.JSONBIN_ID) + '/latest', {
    headers: { 'X-Master-Key': process.env.JSONBIN_KEY }
  });
  if (!resp.ok) throw new Error('JSONBin leitura HTTP ' + resp.status);
  const dados = await resp.json();
  const total = Number(dados && dados.record && dados.record.visitas);
  return Number.isFinite(total) && total >= 0 ? total : 0;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (!process.env.PAINEL_USUARIO || !process.env.PAINEL_SENHA || !process.env.JSONBIN_ID || !process.env.JSONBIN_KEY) {
    return res.status(500).json({ erro: 'Painel não configurado.' });
  }

  try {
    if (req.method === 'POST') {
      const corpo = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const okUsuario = iguais(corpo.usuario || '', process.env.PAINEL_USUARIO);
      const okSenha = iguais(corpo.senha || '', process.env.PAINEL_SENHA);
      if (!(okUsuario && okSenha)) {
        // Atraso fixo para dificultar tentativas em sequência.
        await new Promise(function (r) { setTimeout(r, 1000); });
        return res.status(401).json({ erro: 'Usuário ou senha incorretos.' });
      }
      return res.status(200).json({ token: criarToken() });
    }

    if (req.method === 'GET') {
      const auth = req.headers.authorization || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      if (!tokenValido(token)) return res.status(401).json({ erro: 'Não autorizado.' });
      return res.status(200).json({ visitas: await lerTotal() });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ erro: 'Método não permitido.' });
  } catch (e) {
    console.error('painel:', e && e.message);
    return res.status(500).json({ erro: 'Erro interno.' });
  }
};
