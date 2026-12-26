// Ekbar chalao: DISCORD_TOKEN=xxx node register-commands.js
const APP_ID = process.env.DISCORD_APP_ID || '1586231849905160335';
const GUILD_ID = '1396433721522917476';
const commands = [
  { name: 'rules', description: 'Server rules' },
  { name: 'announce', description: 'Official announcement', options: [{ name: 'text', description: 'Text', type: 3, required: true }] },
  { name: 'vote', description: 'Bangladesh server vote guide' },
  { name: 'music', description: 'Music (GanMama) guide' },
  { name: 'ticket', description: 'Support ticket kholo' },
  { name: 'creator-apply', description: 'Creator verification apply' },
  { name: 'giveaway', description: 'Giveaway start', options: [{ name: 'prize', description: 'Prize', type: 3, required: true }] },
];
fetch(`https://discord.com/api/v10/applications/${APP_ID}/guilds/${GUILD_ID}/commands`, {
  method: 'PUT',
  headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(commands),
}).then(r => r.text()).then(t => console.log(t.slice(0, 500)));
