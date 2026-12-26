// Ekbar command register: /api/setup?key=<SETUP_KEY env>
module.exports = async (req, res) => {
  if (!process.env.SETUP_KEY || req.query.key !== process.env.SETUP_KEY) return res.status(403).send('no');
  const APP_ID = process.env.DISCORD_APP_ID || '1586231849905160335';
  const commands = [
    { name: 'rules', description: 'Server rules' },
    { name: 'announce', description: 'Official announcement', options: [{ name: 'text', description: 'Text', type: 3, required: true }] },
    { name: 'vote', description: 'Bangladesh server vote guide' },
    { name: 'music', description: 'Music (GanMama) guide' },
    { name: 'ticket', description: 'Support ticket kholo' },
    { name: 'creator-apply', description: 'Creator verification apply' },
    { name: 'gang-apply', description: 'Gang apply koro' },
    { name: 'staff-apply', description: 'Staff application' },
    { name: 'giveaway', description: 'Giveaway start', options: [{ name: 'prize', description: 'Prize', type: 3, required: true }] },
  ];
  const r = await fetch(`https://discord.com/api/v10/applications/${APP_ID}/guilds/1396433721522917476/commands`, {
    method: 'PUT',
    headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  res.status(r.status).send(await r.text());
};
