// Lista de rádios. Cada uma toca o sinal original da própria rádio pela internet.
// estilo: o filtro de cima. cidade e uf: de onde a rádio é.
const RADIOS = [
  // Sertaneja
  { nome: "Brahma FM", estilo: "Sertaneja", cidade: "Goiânia", uf: "GO", url: "https://casthttps1.suaradionanet.net/13385/stream" },
  { nome: "BH FM 102,1", estilo: "Sertaneja", cidade: "Belo Horizonte", uf: "MG", url: "https://27363.live.streamtheworld.com:443/BHFMAAC.aac" },
  { nome: "106,7 A Sertaneja", estilo: "Sertaneja", cidade: "Ribeirão Preto", uf: "SP", url: "https://sc4s.cdn.upx.com:8067/stream" },

  // Rock
  { nome: "89 FM A Rádio Rock", estilo: "Rock", cidade: "São Paulo", uf: "SP", url: "https://24423.live.streamtheworld.com:443/RADIO_89FM_ADP.aac?dist=site-89fm" },
  { nome: "Kiss FM 92,5", estilo: "Rock", cidade: "São Paulo", uf: "SP", url: "https://24503.live.streamtheworld.com:443/RADIO_KISSFMAAC.aac" },
  { nome: "Ouro Verde FM 105,5", estilo: "Rock", cidade: "Curitiba", uf: "PR", url: "https://8522.brasilstream.com.br/stream" },
  { nome: "Kero Rock", estilo: "Rock", cidade: "Rio Grande do Sul", uf: "RS", url: "https://stm1.painelwshost.com.br:7012/;" },

  // Axé e pagode
  { nome: "Piatã FM", estilo: "Axé", cidade: "Salvador", uf: "BA", url: "https://streaming.livespanel.com:9430/stream" },
  { nome: "A Tarde FM 103,9", estilo: "Axé", cidade: "Salvador", uf: "BA", url: "https://stm35.srvstm.com:7920/stream" },

  // Jazz
  { nome: "Bossa Jazz Brasil", estilo: "Jazz", cidade: "Rádio da internet", uf: "BR", url: "https://centova5.transmissaodigital.com:20104/live" },
  { nome: "Tropical Smooth Jazz", estilo: "Jazz", cidade: "Rádio da internet", uf: "BR", url: "https://servidor32-3.brlogic.com:8230/live" },

  // Pop e sucessos
  { nome: "Jovem Pan FM 106,3", estilo: "Pop", cidade: "Brasília", uf: "DF", url: "https://shout25.crossradio.com.br:18022/1" },
  { nome: "Atlântida FM 100,9", estilo: "Pop", cidade: "Florianópolis", uf: "SC", url: "https://26493.live.streamtheworld.com:443/ATL_FLO.mp3" },
  { nome: "94 FM A Rádio da Cidade", estilo: "Pop", cidade: "Natal", uf: "RN", url: "https://cidadedosolaac.jmvstream.com/stream" },
  { nome: "Music FM 88,7", estilo: "Pop", cidade: "Recife", uf: "PE", url: "https://cast4.audiostream.com.br:2006/live" },
  { nome: "Meio Norte FM", estilo: "Pop", cidade: "Teresina", uf: "PI", url: "https://webradio.amsolution.com.br/radio/8280/meionorte" },
  { nome: "Antena 1", estilo: "Pop", cidade: "Rio de Janeiro", uf: "RJ", url: "https://antena1campanha.crossradio.com.br:29090/camp3" },

  // MPB
  { nome: "NovaBrasil FM", estilo: "MPB", cidade: "Fortaleza", uf: "CE", url: "https://26683.live.streamtheworld.com:443/NOVABRASIL_FORAAC.aac" },
  { nome: "Educadora FM 107,5", estilo: "MPB", cidade: "Salvador", uf: "BA", url: "https://streaming.educadorafm.ba.gov.br/stream-01" },
  { nome: "Educativa FM", estilo: "MPB", cidade: "Maceió", uf: "AL", url: "https://radio.saopaulo01.com.br/9370/stream" },

  // Forró
  { nome: "Verdinha 92,5", estilo: "Forró", cidade: "Fortaleza", uf: "CE", url: "https://5a1c76baf08c0.streamlock.net/z18-live/stream/playlist.m3u8" },
  { nome: "Rádio Forró", estilo: "Forró", cidade: "Santa Cruz do Capibaribe", uf: "PE", url: "https://stm5.painelcast.com:7600/stream" },

  // Notícias e esporte
  { nome: "Rádio Clube do Pará", estilo: "Notícias", cidade: "Belém", uf: "PA", url: "https://carajas2.jmvstream.com/live" },
  { nome: "Metrópole FM 101,3", estilo: "Notícias", cidade: "Salvador", uf: "BA", url: "https://listen.radioking.com/radio/268642/stream/313975" },
  { nome: "Conexão FM 98,1", estilo: "Notícias", cidade: "Palmas", uf: "TO", url: "https://ssl1.transmissaodigital.com:20441/stream" },
];
