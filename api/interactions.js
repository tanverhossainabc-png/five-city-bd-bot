// FIVE CITY BANGLADESH — Vercel interactions bot (no renew, no touch)
// Slash commands + buttons + modals via Discord HTTP interactions.
// NOTE: voice/music + member-join welcome + automod gateway chara hoy na —
// music GanMama (Wave) diyei cholbe, baki official kaj ei app diye.
const nacl = require('tweetnacl');

const PUBLIC_KEY = process.env.DISCORD_PUBLIC_KEY;
const BOT_TOKEN = process.env.DISCORD_TOKEN;
const APP_ID = process.env.DISCORD_APP_ID || '1586231849905160335';
const GUILD_ID = '1396433721522917476';
const BRAND = 0xf5c518;

const embed = (title, description) => ({
  title, description, color: BRAND,
  footer: { text: 'FIVE CITY BANGLADESH 🇧🇩' },
  timestamp: new Date().toISOString(),
});
const reply = (res, data) => res.status(200).json({ type: 4, data });
const ephemeral = (res, content) => reply(res, { content, flags: 64 });

async function discord(path, method, body) {
  const r = await fetch(`https://discord.com/api/v10${path}`, {
    method, headers: { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r.json().catch(() => ({}));
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('FIVE CITY BANGLADESH bot online');
  const sig = req.headers['x-signature-ed25519'];
  const ts = req.headers['x-signature-timestamp'];
  const raw = await new Promise(r => { let d=''; req.on('data',c=>d+=c); req.on('end',()=>r(d)); });
  const ok = PUBLIC_KEY && sig && ts && nacl.sign.detached.verify(
    Buffer.from(ts + raw), Buffer.from(sig, 'hex'), Buffer.from(PUBLIC_KEY, 'hex'));
  if (!ok) return res.status(401).send('bad signature');

  const body = JSON.parse(raw);
  if (body.type === 1) return res.status(200).json({ type: 1 }); // PING

  // Modal submit -> private ticket channel
  if (body.type === 5) {
    const kind = body.data.custom_id; // ticket | creator
    const values = body.data.components.flatMap(c => c.components.map(x => x.value));
    const user = body.member.user;
    const ch = await discord(`/guilds/${GUILD_ID}/channels`, 'POST', {
      name: `${kind}-${user.username}`.slice(0, 90), type: 0,
      permission_overwrites: [
        { id: GUILD_ID, type: 0, deny: '1024' },
        { id: user.id, type: 1, allow: '3072' },
        { id: APP_ID, type: 1, allow: '3072' },
      ],
    });
    if (ch.id) await discord(`/channels/${ch.id}/messages`, 'POST', {
      embeds: [embed(kind === 'creator' ? '🎥 Creator Verification' : '🎫 Support Ticket',
        `<@${user.id}>\n${values.join('\n')}`)],
    });
    return ephemeral(res, ch.id ? `✅ <#${ch.id}> khula hoise` : '⚠️ Channel khula gelo na, staff ke bolo.');
  }

  // Button (giveaway join) — stateless: count via message reactions is out of scope
  if (body.type === 3) return ephemeral(res, '✅ Entry hoise!');

  const name = body.data?.name;
  const opts = Object.fromEntries((body.data?.options || []).map(o => [o.name, o.value]));
  switch (name) {
    case 'rules':
      return reply(res, { embeds: [embed('📜 Server Rules',
        '1. Respect sobaike\n2. Spam/scam/link spam nishiddho\n3. Hack/cheat promotion nishiddho\n4. Staff decision final\n\nRespect everyone. No spam, scams or cheat promotion.')] });
    case 'announce':
      return reply(res, { embeds: [embed('📢 FIVE CITY BANGLADESH', String(opts.text || ''))] });
    case 'vote':
      return reply(res, { embeds: [embed('🇧🇩 Bangladesh Server Vote',
        'geo.five.city te giye **Bangladesh BD** + **Bangla (Bengali)** select kore vote dao.\nVote at geo.five.city — Bangladesh BD + Bangla.')] });
    case 'music':
      return reply(res, { embeds: [embed('🎵 Music — GanMama',
        'Voice channel-e join kore `/play <gaan>` dao. Volume: `/volume 10` — sob free.')] });
    case 'ticket':
    case 'creator-apply': {
      const creator = name === 'creator-apply';
      return res.status(200).json({ type: 9, data: {
        custom_id: creator ? 'creator' : 'ticket',
        title: creator ? 'Creator Verification' : 'Support Ticket',
        components: [
          { type: 1, components: [{ type: 4, custom_id: 'a', label: creator ? 'Channel name + link' : 'Problem ki?', style: 2, required: true }] },
          { type: 1, components: [{ type: 4, custom_id: 'b', label: creator ? 'FiveCity proof link' : 'Details', style: 2, required: true }] },
        ],
      }});
    }
    case 'giveaway':
      return reply(res, { embeds: [embed('🎁 Giveaway', `Prize: **${opts.prize}**`)],
        components: [{ type: 1, components: [{ type: 2, style: 3, label: '🎉 Join', custom_id: 'gw' }] }] });
    default:
      return ephemeral(res, 'Command bujhlam na.');
  }
};
// Raw body dorkar signature-er jonno
module.exports.config = { api: { bodyParser: false } };
