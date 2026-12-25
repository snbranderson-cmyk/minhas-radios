// Lista de rádios. Cada uma toca o sinal original da própria rádio pela internet.
// logo: imagem da rádio (se não carregar, aparece o ícone do estilo).
// Com url: toca dentro do app. Com site: abre o site oficial da rádio (quando não há link direto).
// estilo: o filtro de cima. cidade e uf: de onde a rádio é.
const RADIOS = [
  // Sertaneja
  { nome: "Brahma FM", estilo: "Sertaneja", cidade: "Goiânia", uf: "GO", url: "https://casthttps1.suaradionanet.net/13385/stream" },
  { nome: "BH FM 102,1", logo: "https://www.google.com/s2/favicons?sz=128&domain=bhfm.globo.com", estilo: "Sertaneja", cidade: "Belo Horizonte", uf: "MG", url: "https://27363.live.streamtheworld.com:443/BHFMAAC.aac" },
  { nome: "106,7 A Sertaneja", logo: "https://radio.dubbeh.net/logos/stations/1417/1c45ed4f2a304566072235af365530bbeb00409e.webp", estilo: "Sertaneja", cidade: "Ribeirão Preto", uf: "SP", url: "https://sc4s.cdn.upx.com:8067/stream" },

  // Rock
  { nome: "89 FM A Rádio Rock", logo: "https://www.google.com/s2/favicons?sz=128&domain=radiorock.com.br", estilo: "Rock", cidade: "São Paulo", uf: "SP", url: "https://24423.live.streamtheworld.com:443/RADIO_89FM_ADP.aac?dist=site-89fm" },
  { nome: "Kiss FM 92,5", logo: "https://www.google.com/s2/favicons?sz=128&domain=kissfm.com.br", estilo: "Rock", cidade: "São Paulo", uf: "SP", url: "https://24503.live.streamtheworld.com:443/RADIO_KISSFMAAC.aac" },
  { nome: "Ouro Verde FM 105,5", logo: "https://radio.dubbeh.net/logos/stations/916114/17af17b107978172d3ca8c6b48ede3545ab485f4.webp", estilo: "Rock", cidade: "Curitiba", uf: "PR", url: "https://8522.brasilstream.com.br/stream" },
  { nome: "Kero Rock", logo: "https://radio.dubbeh.net/logos/stations/47402/000d62fa13fbb1db3d39059a04f441f226c9a9e3@224.webp", estilo: "Rock", cidade: "Rio Grande do Sul", uf: "RS", url: "https://stm1.painelwshost.com.br:7012/;" },

  // Axé e pagode
  { nome: "Piatã FM", logo: "https://radio.dubbeh.net/logos/stations/4462/27e24d09980a3f0fa956971d21167a5a7fa2688b@224.webp", estilo: "Axé", cidade: "Salvador", uf: "BA", url: "https://streaming.livespanel.com:9430/stream" },
  { nome: "A Tarde FM 103,9", logo: "https://radio.dubbeh.net/logos/stations/17842/a008fe5b7ed6b99cb1e855970e15484cd8bf7ab8@224.webp", estilo: "Axé", cidade: "Salvador", uf: "BA", url: "https://stm35.srvstm.com:7920/stream" },

  // Jazz
  { nome: "Bossa Jazz Brasil", logo: "https://radio.dubbeh.net/logos/stations/229/d917965984e029743f16a41131885478ebd82e2b.webp", estilo: "Jazz", cidade: "Rádio da internet", uf: "BR", url: "https://centova5.transmissaodigital.com:20104/live" },
  { nome: "Tropical Smooth Jazz", logo: "https://www.google.com/s2/favicons?sz=128&domain=tropicalsmoothjazz.com", estilo: "Jazz", cidade: "Rádio da internet", uf: "BR", url: "https://servidor32-3.brlogic.com:8230/live" },

  // Pop e sucessos
  { nome: "Jovem Pan FM 106,3", logo: "https://www.google.com/s2/favicons?sz=128&domain=jovempan.com.br", estilo: "Pop", cidade: "Brasília", uf: "DF", url: "https://shout25.crossradio.com.br:18022/1" },
  { nome: "Atlântida FM 100,9", logo: "https://www.google.com/s2/favicons?sz=128&domain=atlantidasc.com.br", estilo: "Pop", cidade: "Florianópolis", uf: "SC", url: "https://26493.live.streamtheworld.com:443/ATL_FLO.mp3" },
  { nome: "94 FM A Rádio da Cidade", logo: "https://www.google.com/s2/favicons?sz=128&domain=94fmnatal.com.br", estilo: "Pop", cidade: "Natal", uf: "RN", url: "https://cidadedosolaac.jmvstream.com/stream" },
  { nome: "Music FM 88,7", logo: "https://www.google.com/s2/favicons?sz=128&domain=musicfm.com.br", estilo: "Pop", cidade: "Recife", uf: "PE", url: "https://cast4.audiostream.com.br:2006/live" },
  { nome: "Meio Norte FM", logo: "https://radio.dubbeh.net/logos/stations/14167/faa4bdd70a0de07ce69f54453cc26bf4dfa47534.webp", estilo: "Pop", cidade: "Teresina", uf: "PI", url: "https://webradio.amsolution.com.br/radio/8280/meionorte" },
  { nome: "Antena 1", logo: "https://www.google.com/s2/favicons?sz=128&domain=antena1rio.com.br", estilo: "Pop", cidade: "Rio de Janeiro", uf: "RJ", url: "https://antena1campanha.crossradio.com.br:29090/camp3" },

  // MPB
  { nome: "NovaBrasil FM", logo: "https://radio.dubbeh.net/logos/stations/46090/d7b05707efa5d0bb22c9d1ea4052967368dc7fa8@224.webp", estilo: "MPB", cidade: "Fortaleza", uf: "CE", url: "https://26683.live.streamtheworld.com:443/NOVABRASIL_FORAAC.aac" },
  { nome: "Educadora FM 107,5", estilo: "MPB", cidade: "Salvador", uf: "BA", url: "https://streaming.educadorafm.ba.gov.br/stream-01" },
  { nome: "Educativa FM", logo: "https://radio.dubbeh.net/logos/stations/27743/a9688c45796aeec916a5006235096293059ef47d.webp", estilo: "MPB", cidade: "Maceió", uf: "AL", url: "https://radio.saopaulo01.com.br/9370/stream" },

  // Forró
  { nome: "Verdinha 92,5", logo: "https://radio.dubbeh.net/logos/stations/42934/26633ea7e2c2f1c67964023392e377507094a302.webp", estilo: "Forró", cidade: "Fortaleza", uf: "CE", url: "https://5a1c76baf08c0.streamlock.net/z18-live/stream/playlist.m3u8" },
  { nome: "Rádio Forró", logo: "https://radio.dubbeh.net/logos/stations/477480/4ed898d7ae8a4043a8810f1eabd149f6cb747941.webp", estilo: "Forró", cidade: "Santa Cruz do Capibaribe", uf: "PE", url: "https://stm5.painelcast.com:7600/stream" },

  // Notícias e esporte
  { nome: "Rádio Clube do Pará", logo: "https://www.google.com/s2/favicons?sz=128&domain=radioclube.dol.com.br", estilo: "Notícias", cidade: "Belém", uf: "PA", url: "https://carajas2.jmvstream.com/live" },
  { nome: "Metrópole FM 101,3", logo: "https://www.google.com/s2/favicons?sz=128&domain=metro1.com.br", estilo: "Notícias", cidade: "Salvador", uf: "BA", url: "https://listen.radioking.com/radio/268642/stream/313975" },
  { nome: "Conexão FM 98,1", logo: "https://www.google.com/s2/favicons?sz=128&domain=redeconexao.com.br", estilo: "Notícias", cidade: "Palmas", uf: "TO", url: "https://ssl1.transmissaodigital.com:20441/stream" },

  // Direito e notícias da Justiça
  { nome: "Rádio Senado FM", logo: "https://www.google.com/s2/favicons?sz=128&domain=senado.leg.br", estilo: "Direito", cidade: "Brasília", uf: "DF", url: "https://radioaovivo.senado.leg.br/fm.mp3" },
  { nome: "Rádio Justiça (STF)", logo: "https://www.google.com/s2/favicons?sz=128&domain=radioetvjustica.jus.br", estilo: "Direito", cidade: "Brasília", uf: "DF", site: "https://radioetvjustica.jus.br/" },

  // Estados Unidos: sucessos de agora
  { nome: "Z100", estilo: "EUA Hits", cidade: "Nova York", uf: "EUA", url: "https://cloud.revma.ihrhls.com/zc1469?rj-org=n32a-e2&rj-ttl=5&rj-tok=AAABoqchUywA-cCG55rfDLgs0Q" },
  { nome: "KIIS FM 102,7", estilo: "EUA Hits", cidade: "Los Angeles", uf: "EUA", url: "https://n2ba-e2.revma.ihrhls.com/zc185/hls.m3u8?rj-ttl=5&rj-tok=AAABoqiDUD0AigSHcVpxLt0d5w" },

  // Barreiras
  { nome: "Rádio Tropical", logo: "https://www.google.com/s2/favicons?sz=128&domain=radiotropicalbarreiras.adcast.com.br", estilo: "Pop", cidade: "Barreiras", uf: "BA", site: "https://www.radiotropicalbarreiras.adcast.com.br/" },
  { nome: "Rádio Vale 90,5", logo: "https://www.google.com/s2/favicons?sz=128&domain=radiovale.com.br", estilo: "Pop", cidade: "Barreiras", uf: "BA", site: "https://radiovale.com.br/" },
  { nome: "Transamérica 97,7", logo: "https://www.google.com/s2/favicons?sz=128&domain=transamericabarreiras.com.br", estilo: "Pop", cidade: "Barreiras", uf: "BA", site: "http://transamericabarreiras.com.br/" },
  { nome: "Oeste FM 98,5", logo: "https://www.google.com/s2/favicons?sz=128&domain=oestefmbarreiras.com.br", estilo: "Pop", cidade: "Barreiras", uf: "BA", site: "https://www.oestefmbarreiras.com.br/" },
  { nome: "Jovem Pan 89,5 Barreiras", logo: "https://www.google.com/s2/favicons?sz=128&domain=jovempan.com.br", estilo: "Pop", cidade: "Barreiras", uf: "BA", site: "https://jovempan.com.br/afiliada/barreiras-fm" },
  { nome: "Carajás FM 105,9", logo: "https://www.google.com/s2/favicons?sz=128&domain=radiowebcarajas.com", estilo: "Pop", cidade: "Barreiras", uf: "BA", site: "https://www.radiowebcarajas.com/" },
];
