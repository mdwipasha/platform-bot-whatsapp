import { downloadMedia, unwrapMessageContent } from './message.js';
import { getStoredViewOnceMessage, hasMediaKey } from './viewOnceStore.js';
import { logger } from '../utils/logger.js';

export const getQuotedMessage = (msg) => {
  const messageContent = unwrapMessageContent(msg.message || {});
  const context = Object.values(messageContent).find((item) => item?.contextInfo)?.contextInfo;
  if (!context?.quotedMessage) return null;
  return {
    key: {
      remoteJid: context.remoteJid || msg.key.remoteJid,
      id: context.stanzaId,
      participant: context.participant || context.participantPn
    },
    message: context.quotedMessage
  };
};

export const downloadQuotedOrCurrent = async (msg, sock) => {
  const quoted = getQuotedMessage(msg);
  const original = quoted && getStoredViewOnceMessage(quoted.key);
  const target = hasMediaKey(original) ? original : quoted || msg;
  if (target === original) logger.info('RVO menggunakan stanza asli dari cache.');
  return downloadMedia(target, sock);
};
