// Transmissões do canal do YouTube do Podcast Quilombo do Sudoeste - SP.
// Roda no servidor. A chave da API fica SOMENTE nas variáveis de ambiente da Vercel:
//   YOUTUBE_API_KEY     chave gratuita da YouTube Data API v3 (restrita a essa API)
//   YOUTUBE_CHANNEL_ID  ID do canal (começa com "UC")
//
//   GET /api/youtube -> {
//     configurado: boolean,
//     aoVivo:  { id, titulo } | null,       // transmissão acontecendo agora
//     proxima: { id, titulo, inicio } | null, // transmissão agendada
//     videos:  [ { id, titulo, data, transmissao } ] // mais recentes primeiro (até 24)
//   }
// Custo de cota: 2 unidades por atualização (playlistItems + videos); a resposta é
// guardada em cache por 2 minutos, bem abaixo do limite gratuito de 10.000/dia.

const API = 'https://www.googleapis.com/youtube/v3';

async function chamar(caminho, params) {
  const url = API + caminho + '?' + new URLSearchParams(params).toString();
  const resp = await fetch(url);
  if (!resp.ok) throw new Error('YouTube HTTP ' + resp.status + ' em ' + caminho);
  return resp.json();
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ erro: 'Método não permitido.' });
  }

  const chave = process.env.YOUTUBE_API_KEY;
  const canal = process.env.YOUTUBE_CHANNEL_ID;
  if (!chave || !canal || !/^UC[\w-]{20,}$/.test(canal)) {
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(200).json({ configurado: false, aoVivo: null, proxima: null, videos: [] });
  }

  try {
    // Lista de envios do canal: mesmo ID do canal, trocando o prefixo "UC" por "UU".
    const envios = await chamar('/playlistItems', {
      part: 'contentDetails', playlistId: 'UU' + canal.slice(2), maxResults: '24', key: chave
    });
    const ids = (envios.items || [])
      .map(function (i) { return i.contentDetails && i.contentDetails.videoId; })
      .filter(Boolean);

    if (ids.length === 0) {
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
      return res.status(200).json({ configurado: true, aoVivo: null, proxima: null, videos: [] });
    }

    const detalhes = await chamar('/videos', {
      part: 'snippet,liveStreamingDetails,status', id: ids.join(','), key: chave
    });

    const porId = {};
    (detalhes.items || []).forEach(function (v) { porId[v.id] = v; });

    let aoVivo = null;
    let proxima = null;
    const videos = [];

    ids.forEach(function (id) {
      const v = porId[id];
      if (!v) return;                                   // removido ou privado
      if (v.status && v.status.privacyStatus === 'private') return;
      const estado = v.snippet.liveBroadcastContent;    // 'live' | 'upcoming' | 'none'
      const titulo = v.snippet.title;
      const lsd = v.liveStreamingDetails || {};

      if (estado === 'live') {
        if (!aoVivo) aoVivo = { id: id, titulo: titulo };
        return;
      }
      if (estado === 'upcoming') {
        const inicio = lsd.scheduledStartTime || null;
        if (!proxima || (inicio && proxima.inicio && inicio < proxima.inicio)) {
          proxima = { id: id, titulo: titulo, inicio: inicio };
        }
        return;
      }
      videos.push({
        id: id,
        titulo: titulo,
        data: lsd.actualStartTime || v.snippet.publishedAt,
        transmissao: !!lsd.actualStartTime
      });
    });

    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    return res.status(200).json({ configurado: true, aoVivo: aoVivo, proxima: proxima, videos: videos });
  } catch (e) {
    console.error('youtube:', e && e.message);
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    return res.status(502).json({ erro: 'Não foi possível consultar o YouTube agora.' });
  }
};
