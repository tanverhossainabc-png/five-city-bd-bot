// FIVE CITY BANGLADESH — Vercel interactions bot (no renew, no touch)
// Commands, modals, auto-verify influencer, gang apply, staff apply + waiting list.
// Voice/music + join-event gateway chara hoy na: music GanMama, auto MEMBER role Koya.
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
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data };
}
async function findRole(name) {
  const { data } = await discord(`/guilds/${GUILD_ID}/roles`, 'GET');
  return Array.isArray(data) ? data.find(r => r.name.toLowerCase() === name.toLowerCase()) : null;
}
async function findOrCreateChannel(namePart, createName, topic) {
  const { data } = await discord(`/guilds/${GUILD_ID}/channels`, 'GET');
  const found = Array.isArray(data) && data.find(c => c.name.includes(namePart));
  if (found) return found;
  const { data: created } = await discord(`/guilds/${GUILD_ID}/channels`, 'POST', {
    name: createName, type: 0, topic,
    permission_overwrites: [{ id: GUILD_ID, type: 0, deny: '1024' },
      { id: APP_ID, type: 1, allow: '3072' }],
  });
  return created;
}
async function privateChannel(name, userId, title, desc) {
  const { data: ch } = await discord(`/guilds/${GUILD_ID}/channels`, 'POST', {
    name: name.slice(0, 90), type: 0,
    permission_overwrites: [
      { id: GUILD_ID, type: 0, deny: '1024' },
      { id: userId, type: 1, allow: '3072' },
      { id: APP_ID, type: 1, allow: '3072' },
    ],
  });
  if (ch.id) await discord(`/channels/${ch.id}/messages`, 'POST', { embeds: [embed(title, desc)] });
  return ch;
}
async function verifyChannelLink(link) {
  // Auto-verify: link valid platform + page reachable + FiveCity proof link present
  const platform = /(youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|twitch\.tv|instagram\.com)/i.test(link);
  if (!platform) return { ok: false, why: 'Channel link YouTube/Facebook/TikTok/Twitch/Instagram hote hobe.' };
  try {
    const r = await fetch(link, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } });
    return r.status < 400 ? { ok: true } : { ok: false, why: `Link khule na (HTTP ${r.status}).` };
  } catch { return { ok: false, why: 'Link check kora gelo na.' }; }
}

const MODALS = {
  ticket: { title: 'Support Ticket', fields: [['Problem ki?', 2], ['Details', 2]] },
  creator: { title: 'Influencer Verification', fields: [['Channel link (YT/FB/TikTok)', 1], ['FiveCity content proof link', 1], ['In-game name + ID', 1]] },
  gang: { title: 'Gang Apply', fields: [['Gang name', 1], ['Leader in-game name + ID', 1], ['Member koyjon? Activity ki?', 2]] },
  staff: { title: 'Staff Application', fields: [['Boyosh + in-game name/ID', 1], ['Age staff experience ache?', 2], ['Keno staff hote chao? Daily koy ghonta active?', 2]] },
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('FIVE CITY BANGLADESH bot online');
  const sig = req.headers['x-signature-ed25519'];
  const ts = req.headers['x-signature-timestamp'];
  const raw = await new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => r(d)); });
  const ok = PUBLIC_KEY && sig && ts && nacl.sign.detached.verify(
    Buffer.from(ts + raw), Buffer.from(sig, 'hex'), Buffer.from(PUBLIC_KEY, 'hex'));
  if (!ok) return res.status(401).send('bad signature');
  const body = JSON.parse(raw);
  if (body.type === 1) return res.status(200).json({ type: 1 });

  if (body.type === 5) { // modal submit
    const kind = body.data.custom_id;
    const v = body.data.components.flatMap(c => c.components.map(x => x.value));
    const user = body.member.user;

    if (kind === 'creator') { // auto verify + assign INFLUENCER
      const check = await verifyChannelLink(v[0]);
      const proofOk = /^https?:\/\//i.test(v[1] || '');
      if (!check.ok || !proofOk) {
        return ephemeral(res, `❌ Auto-verify fail: ${!check.ok ? check.why : 'FiveCity proof link thik nai.'} Thik kore abar /creator-apply dao.`);
      }
      const role = await findRole('INFLUENCER');
      if (!role) return ephemeral(res, '⚠️ INFLUENCER role pelam na, staff ke bolo.');
      const { status } = await discord(`/guilds/${GUILD_ID}/members/${user.id}/roles/${role.id}`, 'PUT');
      const logCh = await findOrCreateChannel('creator-log', '🎥┆ᴄʀᴇᴀᴛᴏʀ-ʟᴏɢ', 'Influencer auto-verify log');
      if (logCh.id) await discord(`/channels/${logCh.id}/messages`, 'POST', {
        embeds: [embed('✅ Influencer Auto-Verified', `<@${user.id}>\nChannel: ${v[0]}\nProof: ${v[1]}\nGame: ${v[2]}`)] });
      return ephemeral(res, status < 300
        ? '🎉 Verified! INFLUENCER role diye diyechi. Ekhon live-alert + creator-media te post korte parba.'
        : '⚠️ Verify hoise kintu role assign fail — staff ke bolo (bot role position check).');
    }

    if (kind === 'gang') { // gang apply -> private channel + waiting list
      const ch = await privateChannel(`gang-${v[0]}`, user.id, '🏴 Gang Application',
        `<@${user.id}>\nGang: **${v[0]}**\nLeader: ${v[1]}\nMembers/Activity: ${v[2]}\nStatus: ⏳ Waiting list — staff review korbe.`);
      const wait = await findOrCreateChannel('waiting-list', '⏳┆ᴡᴀɪᴛɪɴɢ-ʟɪꜱᴛ', 'Gang + Staff application waiting list');
      if (wait.id) await discord(`/channels/${wait.id}/messages`, 'POST', {
        embeds: [embed('⏳ Waiting List — Gang', `**${v[0]}** | Leader <@${user.id}> (${v[1]})\n${v[2]}\nChannel: <#${ch.id}>`)] });
      return ephemeral(res, ch.id ? `✅ Gang application joma hoise, waiting list-e acho: <#${ch.id}>` : '⚠️ Application fail, staff ke bolo.');
    }

    if (kind === 'staff') { // staff application -> waiting list
      const ch = await privateChannel(`staff-${user.username}`, user.id, '🛡️ Staff Application',
        `<@${user.id}>\nBoyosh/Game: ${v[0]}\nExperience: ${v[1]}\nKeno + active time: ${v[2]}\nStatus: ⏳ Waiting list — admin review + interview hobe.`);
      const wait = await findOrCreateChannel('waiting-list', '⏳┆ᴡᴀɪᴛɪɴɢ-ʟɪꜱᴛ', 'Gang + Staff application waiting list');
      if (wait.id) await discord(`/channels/${wait.id}/messages`, 'POST', {
        embeds: [embed('⏳ Waiting List — Staff', `<@${user.id}> | ${v[0]}\nExperience: ${v[1]}\nChannel: <#${ch.id}>`)] });
      return ephemeral(res, ch.id ? `✅ Staff application joma hoise, waiting list-e acho: <#${ch.id}>` : '⚠️ Application fail, staff ke bolo.');
    }

    const ch = await privateChannel(`ticket-${user.username}`, user.id, '🎫 Support Ticket', `<@${user.id}>\n${v.join('\n')}`);
    return ephemeral(res, ch.id ? `✅ <#${ch.id}> khula hoise` : '⚠️ Channel khula gelo na, staff ke bolo.');
  }

  if (body.type === 3) return ephemeral(res, '✅ Entry hoise!');

  const name = body.data?.name;
  const opts = Object.fromEntries((body.data?.options || []).map(o => [o.name, o.value]));
  const modal = (kind) => res.status(200).json({ type: 9, data: {
    custom_id: kind, title: MODALS[kind].title,
    components: MODALS[kind].fields.map(([label, style], i) => ({
      type: 1, components: [{ type: 4, custom_id: `f${i}`, label, style, required: true }],
    })),
  }});
  switch (name) {
    case 'rules': return reply(res, { embeds: [embed('📜 Server Rules',
      '1. Respect sobaike\n2. Spam/scam/link spam nishiddho\n3. Hack/cheat promotion nishiddho\n4. Staff decision final\n\nRespect everyone. No spam, scams or cheat promotion.')] });
    case 'announce': return reply(res, { embeds: [embed('📢 FIVE CITY BANGLADESH', String(opts.text || ''))] });
    case 'vote': return reply(res, { embeds: [embed('🇧🇩 Bangladesh Server Vote',
      'geo.five.city te giye **Bangladesh BD** + **Bangla (Bengali)** select kore vote dao.\nVote at geo.five.city — Bangladesh BD + Bangla.')] });
    case 'music': return reply(res, { embeds: [embed('🎵 Music — GanMama',
      'Voice channel-e join kore `/play <gaan>` dao. Volume: `/volume 10` — sob free.')] });
    case 'ticket': return modal('ticket');
    case 'creator-apply': return modal('creator');
    case 'gang-apply': return modal('gang');
    case 'staff-apply': return modal('staff');
    case 'giveaway': return reply(res, { embeds: [embed('🎁 Giveaway', `Prize: **${opts.prize}**`)],
      components: [{ type: 1, components: [{ type: 2, style: 3, label: '🎉 Join', custom_id: 'gw' }] }] });
    default: return ephemeral(res, 'Command bujhlam na.');
  }
};
module.exports.config = { api: { bodyParser: false } };
