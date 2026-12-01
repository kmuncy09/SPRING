const fs = require('fs');
const path = require('path');

const KNOWLEDGE_PATH = path.join(__dirname, '..', 'data', 'support-knowledge.json');
const UNKNOWN_LOG_PATH = path.join(__dirname, '..', 'data', 'support-unknown-log.json');

function loadJSON(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}
function saveJSON(p, data) {
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
}

function getKnowledge() {
  return loadJSON(KNOWLEDGE_PATH, { entries: [] }).entries || [];
}
function addKnowledge(entry) {
  const data = loadJSON(KNOWLEDGE_PATH, { entries: [] });
  const item = {
    id: 'k_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    text: String(entry.text || '').slice(0, 4000),
    addedAt: new Date().toISOString(),
  };
  data.entries = data.entries || [];
  data.entries.push(item);
  saveJSON(KNOWLEDGE_PATH, data);
  return item;
}
function deleteKnowledge(id) {
  const data = loadJSON(KNOWLEDGE_PATH, { entries: [] });
  data.entries = (data.entries || []).filter(e => e.id !== id);
  saveJSON(KNOWLEDGE_PATH, data);
}
function knowledgeAsPromptText() {
  const entries = getKnowledge();
  if (!entries.length) return '';
  return '\n\nADMIN-PROVIDED KNOWLEDGE (use this as authoritative extra context about SPRING):\n' +
    entries.map((e, i) => `${i + 1}. ${e.text}`).join('\n');
}

function getUnknownLog() {
  return loadJSON(UNKNOWN_LOG_PATH, { items: [] }).items || [];
}
function logUnknown(summary, question) {
  const data = loadJSON(UNKNOWN_LOG_PATH, { items: [] });
  data.items = data.items || [];
  data.items.unshift({
    id: 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    summary: String(summary || '').slice(0, 1000),
    question: String(question || '').slice(0, 2000),
    createdAt: new Date().toISOString(),
    resolved: false,
  });
  data.items = data.items.slice(0, 200); // keep the log bounded
  saveJSON(UNKNOWN_LOG_PATH, data);
}
function resolveUnknown(id) {
  const data = loadJSON(UNKNOWN_LOG_PATH, { items: [] });
  const item = (data.items || []).find(i => i.id === id);
  if (item) item.resolved = true;
  saveJSON(UNKNOWN_LOG_PATH, data);
  return item || null;
}
function unresolvedCount() {
  return getUnknownLog().filter(i => !i.resolved).length;
}

module.exports = {
  getKnowledge, addKnowledge, deleteKnowledge, knowledgeAsPromptText,
  getUnknownLog, logUnknown, resolveUnknown, unresolvedCount,
};
