const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'challenges.json');

function readAll() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return []; }
}
function writeAll(list) {
  fs.writeFileSync(FILE, JSON.stringify(list, null, 2));
}
function uid() { return 'ch_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); }

// Shape (migratable 1:1 to SQL/Mongo tables later):
// { id, name, focus, duration_days, goal, created_by, created_at,
//   participants: [username], activity_log: [{username, activityTitle, category, at}] }

function list() { return readAll(); }

function create({ name, focus, duration_days, goal, created_by }) {
  const all = readAll();
  const item = {
    id: uid(),
    name: String(name || '').slice(0, 120),
    focus: String(focus || '').slice(0, 60),
    duration_days: Number(duration_days) || 14,
    goal: String(goal || '').slice(0, 300),
    created_by: String(created_by || 'anonymous'),
    created_at: new Date().toISOString(),
    participants: created_by ? [created_by] : [],
    activity_log: []
  };
  all.push(item);
  writeAll(all);
  return item;
}

function join(id, username) {
  const all = readAll();
  const c = all.find(x => x.id === id);
  if (!c) return null;
  if (!c.participants.includes(username)) c.participants.push(username);
  writeAll(all);
  return c;
}

function leave(id, username) {
  const all = readAll();
  const c = all.find(x => x.id === id);
  if (!c) return null;
  c.participants = c.participants.filter(u => u !== username);
  writeAll(all);
  return c;
}

function logActivity(id, { username, activityTitle, category }) {
  const all = readAll();
  const c = all.find(x => x.id === id);
  if (!c) return null;
  if (!c.participants.includes(username)) return null; // must be a participant
  c.activity_log.push({ username, activityTitle: String(activityTitle || '').slice(0, 200), category: String(category || '').slice(0, 60), at: new Date().toISOString() });
  writeAll(all);
  return c;
}

module.exports = { list, create, join, leave, logActivity };
