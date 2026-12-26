// FIVE CITY BANGLADESH — official-style custom app
// Features: welcome+autorole, rules/announce post, verification, tickets,
// creator application, moderation (kick/ban/timeout/purge/automod), logging,
// levels/XP, giveaway, music (play/queue/skip/stop/volume — free, no lock)
const { Client, GatewayIntentBits, EmbedBuilder, REST, Routes, SlashCommandBuilder,
  PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const { LavalinkManager } = require('lavalink-client');
const fs = require('fs');
const express = require('express');

process.on('uncaughtException', e => console.error('uncaught', e.message));
process.on('unhandledRejection', e => console.error('unhandled', e?.message||e));
const TOKEN = process.env.DISCORD_TOKEN;
if (!TOKEN) { console.error('DISCORD_TOKEN nai'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(process.env.CONFIG || 'config.json', 'utf8'));
const BRAND = 0xf5c518; // official-style yellow
const FOOTER = 'FIVE CITY BANGLADESH 🇧🇩';

// ---------- tiny JSON store ----------
const DB = 'data.json';
let db = { xp: {}, giveaways: {} };
try { db = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch {}
const save = () => fs.writeFileSync(DB, JSON.stringify(db));

// ---------- health server (free host keep-alive) ----------
express().get('/', (_, res) => res.send('FIVE CITY BANGLADESH bot online'))
  .listen(process.env.PORT || 3000);

const client = new Client({ intents: [
  GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages,
  GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildModeration,
]});

const embed = (title, desc) => new EmbedBuilder().setColor(BRAND).setTitle(title)
  .setDescription(desc || '').setFooter({ text: FOOTER }).setTimestamp();
const findChannel = (guild, part) => guild.channels.cache.find(c => c.name.includes(part));
async function log(guild, title, desc) {
  const ch = findChannel(guild, cfg.logChannel);
  if (ch) ch.send({ embeds: [embed(title, desc)] }).catch(() => {});
}

// ---------- welcome + autorole + verification ----------
client.on('guildMemberAdd', async (member) => {
  const role = member.guild.roles.cache.find(r => r.name === cfg.memberRoleName);
  if (role) await member.roles.add(role).catch(() => {});
  const ch = findChannel(member.guild, cfg.welcomeChannel);
  if (ch) ch.send({ embeds: [embed('🇧🇩 স্বাগতম / Welcome',
    `${member} — FIVE CITY BANGLADESH-এ স্বাগতম!\nRules পড়ো, তারপর geo.five.city-তে Bangladesh vote দাও।\nWelcome! Read the rules and vote for Bangladesh at geo.five.city.`)
    .setThumbnail(member.user.displayAvatarURL())] }).catch(() => {});
  log(member.guild, 'Member joined', `${member.user.tag} (${member.id})`);
});
client.on('guildMemberRemove', (m) => log(m.guild, 'Member left', `${m.user.tag} (${m.id})`));
client.on('messageDelete', (msg) => { if (msg.guild && !msg.author?.bot) log(msg.guild, 'Message deleted', `${msg.author.tag} in ${msg.channel}: ${msg.content?.slice(0, 300)}`); });

// ---------- automod + XP ----------
client.on('messageCreate', async (msg) => {
  if (msg.author.bot || !msg.guild) return;
  const lower = msg.content.toLowerCase();
  if (cfg.badWords.some(w => lower.includes(w)) || /(discord\.gg\/|free nitro|steam gift)/i.test(msg.content)) {
    await msg.delete().catch(() => {});
    msg.channel.send(`${msg.author} ⚠️ এই ধরনের message allowed না।`).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
    return log(msg.guild, 'AutoMod delete', `${msg.author.tag}: ${msg.content.slice(0, 200)}`);
  }
  const key = `${msg.guild.id}:${msg.author.id}`;
  db.xp[key] = (db.xp[key] || 0) + Math.floor(Math.random() * 10) + 5;
  const level = Math.floor(Math.sqrt(db.xp[key] / 100));
  if (level > (db[`lvl:${key}`] || 0)) {
    db[`lvl:${key}`] = level;
    msg.channel.send({ embeds: [embed('⭐ Level Up!', `${msg.author} এখন Level **${level}**`)] }).catch(() => {});
  }
  save();
});

// ---------- music (Lavalink public nodes, YouTube source) ----------
const lavalink = new LavalinkManager({
  nodes: [
    { id:'millohost', host:'lava-v4.millohost.my.id', port:443, authorization:'https://discord.gg/mjS5J2K3ep', secure:true },
    { id:'vinster', host:'freelavalinkvinster.in', port:443, authorization:'youshallnotpass', secure:true },
  ],
  sendToShard: (guildId, payload) => client.guilds.cache.get(guildId)?.shard?.send(payload),
  autoSkip: true,
  client: { id: '1586231849905160335', username: 'FIVE CITY BANGLADESH' },
});
lavalink.nodeManager.on('connect', n => console.log('lavalink node connected', n.id));
lavalink.nodeManager.on('error', (n,e) => console.error('lavalink node error', n.id, e.message));
lavalink.on('trackStart', (player, track) => {
  const ch = client.channels.cache.get(player.textChannelId);
  ch?.send({ embeds:[embed('🎶 Ekhon bajtese', `[${track.info.title}](${track.info.uri}) | Volume ${player.volume}%`)] }).catch(()=>{});
});
lavalink.on('trackError', (player, track, payload) => {
  console.error('track error', track?.info?.title, payload?.exception?.message);
  const ch = client.channels.cache.get(player.textChannelId);
  ch?.send('⚠️ Bajano gelo na: '+(payload?.exception?.message||'error')).catch(()=>{});
});
client.on('raw', d => lavalink.sendRawData(d));

// ---------- slash commands ----------
const staff = PermissionFlagsBits.ModerateMembers;
const commands = [
  new SlashCommandBuilder().setName('play').setDescription('Gaan bajao').addStringOption(o => o.setName('query').setDescription('Song name / YouTube link / playlist').setRequired(true)),
  new SlashCommandBuilder().setName('queue').setDescription('Queue dekho'),
  new SlashCommandBuilder().setName('skip').setDescription('Skip'),
  new SlashCommandBuilder().setName('stop').setDescription('Music bondho'),
  new SlashCommandBuilder().setName('volume').setDescription('Volume 0-100 (free)').addIntegerOption(o => o.setName('percent').setDescription('Volume percent 0-100').setRequired(true).setMinValue(0).setMaxValue(100)),
  new SlashCommandBuilder().setName('rank').setDescription('Tomar level/XP'),
  new SlashCommandBuilder().setName('ticket').setDescription('Support ticket kholo'),
  new SlashCommandBuilder().setName('creator-apply').setDescription('Creator verification apply'),
  new SlashCommandBuilder().setName('announce').setDescription('Official announcement post').setDefaultMemberPermissions(staff)
    .addStringOption(o => o.setName('text').setDescription('Announcement text').setRequired(true)),
  new SlashCommandBuilder().setName('rules').setDescription('Server rules dekho'),
  new SlashCommandBuilder().setName('kick').setDescription('Member kick').setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addStringOption(o => o.setName('reason').setDescription('Reason')),
  new SlashCommandBuilder().setName('ban').setDescription('Member ban').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addStringOption(o => o.setName('reason').setDescription('Reason')),
  new SlashCommandBuilder().setName('timeout').setDescription('Timeout (minutes)').setDefaultMemberPermissions(staff)
    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addIntegerOption(o => o.setName('minutes').setDescription('Minutes').setRequired(true)),
  new SlashCommandBuilder().setName('purge').setDescription('Message delete').setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName('count').setDescription('Message count').setRequired(true).setMinValue(1).setMaxValue(100)),
  new SlashCommandBuilder().setName('vote').setDescription('Bangladesh server vote guide'),
  new SlashCommandBuilder().setName('music').setDescription('Music guide'),
  new SlashCommandBuilder().setName('gang-apply').setDescription('Gang application'),
  new SlashCommandBuilder().setName('staff-apply').setDescription('Staff application'),
  new SlashCommandBuilder().setName('giveaway').setDescription('Giveaway start').setDefaultMemberPermissions(staff)
    .addStringOption(o => o.setName('prize').setDescription('Prize').setRequired(true)).addIntegerOption(o => o.setName('minutes').setDescription('Minutes').setRequired(true)),
].map(c => c.toJSON());


const MODALS = {
  ticket: ['Support Ticket', [['Problem ki?',2],['Details',2]]],
  creator: ['Influencer Verification', [['Channel link (YT/FB/TikTok)',1],['FiveCity content proof link',1],['In-game name + ID',1]]],
  gang: ['Gang Apply', [['Gang name',1],['Leader in-game name + ID',1],['Member koyjon? Activity ki?',2]]],
  staff: ['Staff Application', [['Boyosh + in-game name/ID',1],['Age staff experience ache?',2],['Keno staff hote chao? Daily koy ghonta active?',2]]],
};
function showModal(i, kind) {
  const [title, fields] = MODALS[kind];
  const m = new ModalBuilder().setCustomId(kind).setTitle(title);
  fields.forEach(([label, style], n) => m.addComponents(new ActionRowBuilder().addComponents(
    new TextInputBuilder().setCustomId(`f${n}`).setLabel(label)
      .setStyle(style === 2 ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(true))));
  return i.showModal(m);
}
async function privateCh(guild, name, user, title, desc) {
  const ch = await guild.channels.create({ name: name.slice(0,90), type: ChannelType.GuildText,
    permissionOverwrites: [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
      { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    ]});
  await ch.send({ embeds: [embed(title, desc)] });
  return ch;
}
async function findOrCreate(guild, part, name, topic) {
  let ch = guild.channels.cache.find(c => c.name.includes(part));
  if (!ch) ch = await guild.channels.create({ name, type: ChannelType.GuildText, topic,
    permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }] });
  return ch;
}

client.on('interactionCreate', async (i) => {
  if (i.isModalSubmit()) {
    const v = [0,1,2].map(n => { try { return i.fields.getTextInputValue(`f${n}`); } catch { return ''; } });
    try {
      if (i.customId === 'creator') {
        await i.deferReply({ ephemeral: true });
        const platform = /(youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|twitch\.tv|instagram\.com)/i.test(v[0]);
        let ok = platform && /^https?:\/\//i.test(v[1] || '');
        if (ok) { const r = await fetch(v[0], { redirect:'follow', headers:{'user-agent':'Mozilla/5.0'} }).catch(()=>null); ok = r && r.status < 400; }
        if (!ok) return i.editReply('❌ Auto-verify fail: channel/proof link thik kore abar /creator-apply dao.');
        const role = i.guild.roles.cache.find(r => r.name === cfg.influencerRoleName);
        if (!role) return i.editReply('⚠️ INFLUENCER role pelam na, staff ke bolo.');
        await i.member.roles.add(role).catch(()=>{});
        const lc = await findOrCreate(i.guild,'creator-log','🎥┆ᴄʀᴇᴀᴛᴏʀ-ʟᴏɢ','Influencer auto-verify log');
        lc.send({ embeds:[embed('✅ Influencer Auto-Verified', `${i.user}\nChannel: ${v[0]}\nProof: ${v[1]}\nGame: ${v[2]}`)] }).catch(()=>{});
        return i.editReply('🎉 Verified! INFLUENCER role diye diyechi.');
      }
      if (i.customId === 'gang' || i.customId === 'staff') {
        const gang = i.customId === 'gang';
        const ch = await privateCh(i.guild, gang ? `gang-${v[0]}` : `staff-${i.user.username}`, i.user,
          gang ? '🏴 Gang Application' : '🛡️ Staff Application',
          `${i.user}\n${v.join('\n')}\nStatus: ⏳ Waiting list — staff review korbe.`);
        const wait = await findOrCreate(i.guild,'waiting-list','⏳┆ᴡᴀɪᴛɪɴɢ-ʟɪꜱᴛ','Gang + Staff waiting list');
        wait.send({ embeds:[embed(gang?'⏳ Waiting List — Gang':'⏳ Waiting List — Staff', `${i.user}\n${v.join('\n')}\nChannel: ${ch}`)] }).catch(()=>{});
        return i.reply({ content:`✅ Application joma hoise, waiting list-e acho: ${ch}`, ephemeral:true });
      }
      const ch = await privateCh(i.guild, `ticket-${i.user.username}`, i.user, '🎫 Support Ticket', `${i.user}\n${v.join('\n')}`);
      return i.reply({ content:`✅ ${ch} khula hoise`, ephemeral:true });
    } catch(e) { console.error(e); return (i.deferred?i.editReply('⚠️ Error'):i.reply({content:'⚠️ Error',ephemeral:true})).catch(()=>{}); }
  }
  if (i.isButton() && i.customId.startsWith('gw:')) {
    const g = db.giveaways[i.customId.slice(3)];
    if (!g) return i.reply({ content: 'Giveaway sesh.', ephemeral: true });
    if (!g.entries.includes(i.user.id)) g.entries.push(i.user.id);
    save();
    return i.reply({ content: `✅ Entry hoise (${g.entries.length} jon)`, ephemeral: true });
  }
  if (!i.isChatInputCommand() || !i.guild) return;
  try {
    switch (i.commandName) {
      case 'play': {
        const vc = i.member.voice.channel;
        if (!vc) return i.reply({ content: 'Age voice channel-e join koro.', ephemeral: true });
        await i.deferReply();
        const query = i.options.getString('query');
        const isUrl = /^https?:\/\//.test(query);
        const player = lavalink.createPlayer({ guildId: i.guild.id, voiceChannelId: vc.id, textChannelId: i.channel.id, volume: cfg.defaultVolume, selfDeaf: true });
        const res = await player.search(isUrl ? { query } : { query, source: 'ytsearch' }, i.user).catch(e=>{console.error('search',e);return null;});
        if (!res?.tracks?.length) return i.editReply('Gaan pelam na.');
        await player.connect();
        const tracks = res.loadType === 'playlist' ? res.tracks : [res.tracks[0]];
        await player.queue.add(tracks);
        await i.editReply({ embeds: [embed('✅ Queue-te jog holo', tracks.length > 1 ? `${tracks.length}ta gaan` : tracks[0].info.title)] });
        if (!player.playing && !player.paused) await player.play();
        break;
      }
      case 'queue': { const p = lavalink.getPlayer(i.guild.id); return i.reply({ embeds: [embed('🎵 Queue', `Ekhon: ${p?.queue.current?.info.title || '-'}\n` + (p?.queue.tracks||[]).slice(0,10).map((t,n)=>`${n+1}. ${t.info.title}`).join('\n'))] }); }
      case 'skip': { const p = lavalink.getPlayer(i.guild.id); if (p) await p.skip(); return i.reply('⏭️ Skip'); }
      case 'stop': { const p = lavalink.getPlayer(i.guild.id); if (p) await p.destroy(); return i.reply('⏹️ Bondho'); }
      case 'volume': { const v = i.options.getInteger('percent'); const p = lavalink.getPlayer(i.guild.id); if (p) await p.setVolume(v); return i.reply(`🔊 Volume **${v}%**`); }
      case 'rank': { const xp = db.xp[`${i.guild.id}:${i.user.id}`] || 0; return i.reply({ embeds: [embed('⭐ Rank', `${i.user} — Level **${Math.floor(Math.sqrt(xp / 100))}**, XP ${xp}`)] }); }
      case 'ticket': return showModal(i,'ticket');
      case 'creator-apply': return showModal(i,'creator');
      case 'gang-apply': return showModal(i,'gang');
      case 'staff-apply': return showModal(i,'staff');
      case 'vote': return i.reply({ embeds:[embed('🇧🇩 Bangladesh Server Vote','geo.five.city te giye **Bangladesh BD** + **Bangla (Bengali)** select kore vote dao.\nVote at geo.five.city — Bangladesh BD + Bangla.')] });
      case 'music': return i.reply({ embeds:[embed('🎵 Music','Voice channel-e join kore `/play <gaan>` dao. Volume: `/volume 10`, queue: `/queue`, skip: `/skip`, stop: `/stop` — sob free, ei bot-ei.')] });
      case 'announce': await i.channel.send({ embeds: [embed('📢 FIVE CITY BANGLADESH', i.options.getString('text'))] }); return i.reply({ content: 'Posted', ephemeral: true });
      case 'rules': return i.reply({ embeds: [embed('📜 Server Rules',
        '1. Respect sobaike\n2. Spam/scam/link spam nishiddho\n3. Hack/cheat promotion nishiddho\n4. Staff decision final\n\nRespect everyone. No spam, scams or cheat promotion.')] });
      case 'kick': await i.options.getMember('user')?.kick(i.options.getString('reason') || ''); log(i.guild, 'Kick', i.options.getUser('user').tag); return i.reply('✅ Kick hoise');
      case 'ban': await i.guild.members.ban(i.options.getUser('user'), { reason: i.options.getString('reason') || '' }); log(i.guild, 'Ban', i.options.getUser('user').tag); return i.reply('✅ Ban hoise');
      case 'timeout': await i.options.getMember('user')?.timeout(i.options.getInteger('minutes') * 60000); return i.reply('✅ Timeout hoise');
      case 'purge': { const n = await i.channel.bulkDelete(i.options.getInteger('count'), true); return i.reply({ content: `🗑️ ${n.size}ta delete`, ephemeral: true }); }
      case 'giveaway': {
        const id = Date.now().toString();
        db.giveaways[id] = { prize: i.options.getString('prize'), entries: [] }; save();
        const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`gw:${id}`).setLabel('🎉 Join').setStyle(ButtonStyle.Success));
        await i.reply({ embeds: [embed('🎁 Giveaway', `Prize: **${db.giveaways[id].prize}**\n${i.options.getInteger('minutes')} minute por winner`)], components: [row] });
        setTimeout(async () => {
          const g = db.giveaways[id]; delete db.giveaways[id]; save();
          const winner = g.entries.length ? `<@${g.entries[Math.floor(Math.random() * g.entries.length)]}>` : 'keu na';
          i.channel.send({ embeds: [embed('🎁 Giveaway Winner', `${winner} — **${g.prize}**`)] }).catch(() => {});
        }, i.options.getInteger('minutes') * 60000);
        break;
      }
    }
  } catch (e) { console.error(e); (i.deferred ? i.editReply('⚠️ Error') : i.reply({ content: '⚠️ Error', ephemeral: true })).catch(() => {}); }
});

client.once('ready', async () => {
  await lavalink.init(client.user);
  console.log(`Online: ${client.user.tag}`);
  client.user.setActivity('FIVE CITY BANGLADESH 🇧🇩 | /play');
  const rest = new REST().setToken(TOKEN);
  const guild = client.guilds.cache.get(cfg.guildId);
  if (guild) await rest.put(Routes.applicationGuildCommands(client.user.id, guild.id), { body: commands });
});
client.login(TOKEN);
