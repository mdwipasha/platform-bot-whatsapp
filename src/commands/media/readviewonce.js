import { downloadQuotedOrCurrent, getQuotedMessage } from '../../lib/quoted.js';
import { logger } from '../../utils/logger.js';

const mediaPayload = (media, caption) => {
  if (media.type === 'imageMessage') return { image: media.buffer, caption };
  if (media.type === 'videoMessage') return { video: media.buffer, caption };
  if (media.type === 'audioMessage') return { audio: media.buffer, mimetype: media.mime || 'audio/ogg' };
  return {
    document: media.buffer,
    mimetype: media.mime || 'application/octet-stream',
    fileName: `viewonce.${media.ext}`,
    caption
  };
};

const isViewOnceMessage = (message = {}) => {
  let current = message;
  while (current && typeof current === 'object') {
    if (
      current.viewOnceMessage
      || current.viewOnceMessageV2
      || current.viewOnceMessageV2Extension
      || Object.values(current).some((item) => item?.viewOnce)
    ) return true;

    current = current.ephemeralMessage?.message
      || current.documentWithCaptionMessage?.message;
  }
  return false;
};

export default {
  name: 'readviewonce',
  alias: ['rvo', 'readvo', 'lihatsekali', 'viewonce'],
  category: 'media',
  description: 'Mengirim ulang media sekali lihat sebagai media biasa.',
  async execute({ sock, msg }) {
    const target = getQuotedMessage(msg) || msg;
    const isViewOnce = isViewOnceMessage(target.message);

    if (!isViewOnce) {
      return sock.sendMessage(msg.key.remoteJid, { text: 'Reply media sekali lihat yang ingin dikirim ulang.' }, { quoted: msg });
    }

    let media;
    try {
      media = await downloadQuotedOrCurrent(msg, sock);
    } catch (error) {
      logger.warn(`RVO gagal mengambil media: ${error.stack || error.message}`);
      const missingMediaReference = /No valid media URL or directPath|cannot derive from empty media key|not a media message/i.test(error.message || '');
      return sock.sendMessage(msg.key.remoteJid, {
        text: missingMediaReference
          ? 'Quote tidak punya alamat media yang bisa diunduh. Bot sudah mencoba memakai stanza asli dari cache/pemulihan WhatsApp, tetapi salinan media yang usable belum tersedia. Coba media baru setelah bot online dan riwayatnya tersinkron.'
          : 'Gagal mengunduh media. Jika medianya sudah lama, pastikan perangkat tertaut yang menyimpan media masih online lalu coba lagi.'
      }, { quoted: msg });
    }

    if (!media) {
      return sock.sendMessage(msg.key.remoteJid, { text: 'Isi pesan yang dibalas tidak berisi media yang bisa diunduh.' }, { quoted: msg });
    }

    return sock.sendMessage(
      msg.key.remoteJid,
      mediaPayload(media, 'Media sekali lihat berhasil dikirim ulang.'),
      { quoted: msg }
    );
  }
};
