import { unwrapMessageContent } from './message.js';

const MAX_MESSAGES = 1500;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MEDIA_TYPES = new Set([
  'imageMessage',
  'videoMessage',
  'audioMessage',
  'documentMessage',
  'stickerMessage'
]);

const messages = new Map();

const hasViewOnceMarker = (content = {}) => {
  let current = content;
  for (let depth = 0; current && depth < 8; depth += 1) {
    if (
      current.viewOnceMessage
      || current.viewOnceMessageV2
      || current.viewOnceMessageV2Extension
      || Object.values(current).some((item) => item?.viewOnce === true)
    ) return true;

    current = current.ephemeralMessage?.message
      || current.documentWithCaptionMessage?.message
      || current.editedMessage?.message;
  }
  return false;
};

const mediaFrom = (message) => {
  const content = unwrapMessageContent(message?.message || {});
  return Object.entries(content).find(([type]) => MEDIA_TYPES.has(type))?.[1] || null;
};

const cacheKey = (remoteJid, id) => `${remoteJid || ''}\u0000${id || ''}`;

const prune = (now = Date.now()) => {
  for (const [key, entry] of messages) {
    if (now - entry.cachedAt > MAX_AGE_MS) messages.delete(key);
  }
  while (messages.size > MAX_MESSAGES) {
    messages.delete(messages.keys().next().value);
  }
};

export const rememberViewOnceMessages = (batch = []) => {
  let remembered = 0;
  const now = Date.now();

  for (const message of batch) {
    const key = message?.key;
    if (!message?.message || !key?.id || !key?.remoteJid) continue;
    if (key.isViewOnce !== true && !hasViewOnceMarker(message.message)) continue;
    if (!mediaFrom(message)) continue;

    const id = cacheKey(key.remoteJid, key.id);
    messages.delete(id);
    messages.set(id, {
      message: {
        key,
        message: message.message,
        messageTimestamp: message.messageTimestamp
      },
      cachedAt: now
    });
    remembered += 1;
  }

  prune(now);
  return remembered;
};

export const getStoredViewOnceMessage = ({ remoteJid, id } = {}) => {
  prune();
  const exact = messages.get(cacheKey(remoteJid, id));
  if (exact) return exact.message;

  // WhatsApp may represent the same direct chat with a PN JID or an LID JID.
  for (const entry of messages.values()) {
    if (entry.message.key.id === id) return entry.message;
  }
  return null;
};

export const hasMediaKey = (message) => {
  const media = mediaFrom(message);
  return Boolean(media?.mediaKey?.length);
};
