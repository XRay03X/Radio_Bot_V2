require("dotenv").config();

const fs = require("node:fs");
const { spawn } = require("node:child_process");
const { DateTime } = require("luxon");
const cron = require("node-cron");

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActivityType,
} = require("discord.js");

const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  StreamType,
  entersState,
} = require("@discordjs/voice");

const TOKEN = process.env.DISCORD_TOKEN;
const DAILY_CHANNEL_ID = process.env.DAILY_CHANNEL_ID || "";
const NEW_YEAR_CHANNEL_ID = process.env.NEW_YEAR_CHANNEL_ID || DAILY_CHANNEL_ID;
const GUILD_ID = process.env.GUILD_ID || "";
const TIME_ZONE = "Europe/Budapest";

if (!TOKEN) {
  throw new Error("A DISCORD_TOKEN nincs beállítva a .env fájlban.");
}

function loadJson(filename, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filename, "utf8"));
  } catch (error) {
    console.error(`⚠️ Nem sikerült betölteni: ${filename}: ${error.message}`);
    return fallback;
  }
}

const radios = loadJson("radiok.json", {});
const namedays = loadJson("nevnapok.json", {});
const birthdays = loadJson("szulinapok.json", {});

if (!radios || typeof radios !== "object" || Array.isArray(radios)) {
  throw new Error("A radiok.json formátuma hibás: kulcs-URL objektum szükséges.");
}

const radioEntries = Object.entries(radios).filter(
  ([name, url]) => typeof name === "string" && typeof url === "string" && url.trim()
);

if (radioEntries.length === 0) {
  throw new Error("A radiok.json nem tartalmaz használható rádióadókat.");
}

const radioNames = new Set(radioEntries.map(([name]) => name));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

const guildAudio = new Map();

function getTodayNamedays(month, day) {
  const monthData = namedays?.[String(month)] ?? {};
  const dayData = monthData?.[String(day)] ?? {};
  if (!dayData || typeof dayData !== "object" || Array.isArray(dayData)) return [];
  const main = Array.isArray(dayData.main) ? dayData.main : [];
  return main.filter((name) => typeof name === "string" && name.trim());
}

function getTodayBirthdays(month, day) {
  if (!birthdays || typeof birthdays !== "object" || Array.isArray(birthdays)) return [];

  const formats = new Set([
    `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    `${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")}`,
    `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`,
  ]);

  const result = [];
  for (const [name, data] of Object.entries(birthdays)) {
    const date = typeof data === "string" ? data : data?.date;
    if (typeof date === "string" && formats.has(date)) result.push(name);
  }
  return result;
}

function dailyMessage() {
  const now = DateTime.now().setZone(TIME_ZONE);
  const names = getTodayNamedays(now.month, now.day);
  const birthdayNames = getTodayBirthdays(now.month, now.day);

  let message = `💜 **${now.toFormat("yyyy. MM. dd.")}**\n\n`;
  message += names.length
    ? `🌸 **Mai névnapok:** ${names.join(", ")}\n`
    : "🌸 **Mai névnapok:** nincs adat\n";

  if (birthdayNames.length) {
    message += `🎂 **Ma születésnapos:** ${birthdayNames.join(", ")}\n`;
  }
  return message;
}

async function fetchTextChannel(channelId) {
  if (!channelId) return null;
  try {
    const channel = await client.channels.fetch(channelId);
    return channel && channel.isTextBased() ? channel : null;
  } catch (error) {
    console.error(`Nem érhető el a(z) ${channelId} csatorna:`, error.message);
    return null;
  }
}

async function sendDailyMessage(channel = null) {
  const target = channel || await fetchTextChannel(DAILY_CHANNEL_ID);
  if (!target) {
    console.warn("⚠️ A napi üzenet csatornája nem található. Ellenőrizd a DAILY_CHANNEL_ID értékét.");
    return false;
  }
  await target.send(dailyMessage());
  return true;
}

function buildCommands() {
  const playCommand = new SlashCommandBuilder()
    .setName("play")
    .setDescription("Rádió indítása")
    .addStringOption((option) => {
      option
        .setName("ado")
        .setDescription("Válaszd ki a rádióadót")
        .setRequired(true);

      // Discord legfeljebb 25 választ enged egy opcióhoz.
      option.addChoices(
        ...radioEntries.slice(0, 25).map(([name]) => ({ name, value: name }))
      );
      return option;
    });

  const dailyCommand = new SlashCommandBuilder()
    .setName("daily")
    .setDescription("A napi névnapi és születésnapi üzenet tesztelése")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

  return [
    new SlashCommandBuilder()
      .setName("csatlakozz")
      .setDescription("A bot belép a hangcsatornádba"),
    playCommand,
    new SlashCommandBuilder()
      .setName("stop")
      .setDescription("Rádiólejátszás leállítása"),
    new SlashCommandBuilder()
      .setName("left")
      .setDescription("A bot kilép a hangcsatornából"),
    dailyCommand,
    new SlashCommandBuilder()
      .setName("radiok")
      .setDescription("Elérhető rádióadók listázása"),
    new SlashCommandBuilder()
      .setName("hp")
      .setDescription("A bot parancsainak súgója"),
  ].map((command) => command.toJSON());
}

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);
  const commands = buildCommands();

  if (GUILD_ID) {
    // A korábbi Node/Python verziókból megmaradt globális parancsok törlése.
    // Az új parancsokat ezután kizárólag erre a szerverre regisztráljuk.
    await rest.put(Routes.applicationCommands(client.application.id), {
      body: [],
    });
    console.log("🧹 Régi globális slash parancsok törölve.");

    await rest.put(
      Routes.applicationGuildCommands(client.application.id, GUILD_ID),
      { body: commands }
    );
    console.log(`✅ Slash parancsok regisztrálva a(z) ${GUILD_ID} szerveren.`);
  } else {
    await rest.put(Routes.applicationCommands(client.application.id), {
      body: commands,
    });
    console.log("✅ Globális slash parancsok regisztrálva (a megjelenésük eltarthat egy ideig).");
  }
}

function stopGuildAudio(guildId) {
  const current = guildAudio.get(guildId);
  if (!current) return;

  try { current.player.stop(true); } catch {}
  try { current.ffmpeg?.kill("SIGKILL"); } catch {}
  try { current.connection.destroy(); } catch {}
  guildAudio.delete(guildId);
}

async function connectToMemberChannel(interaction) {
  const member = interaction.member;
  const channel = member?.voice?.channel;

  if (!channel) {
    throw new Error("Először lépj be egy hangcsatornába!");
  }

  const existing = guildAudio.get(interaction.guildId);
  if (existing?.connection) {
    if (existing.connection.joinConfig.channelId !== channel.id) {
      existing.connection.destroy();
      guildAudio.delete(interaction.guildId);
    } else {
      return existing;
    }
  }

  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: interaction.guildId,
    adapterCreator: interaction.guild.voiceAdapterCreator,
    selfDeaf: true,
  });

  connection.on("error", (error) => {
    console.error("Voice connection hiba:", error);
  });

  await entersState(connection, VoiceConnectionStatus.Ready, 20_000);

  const player = createAudioPlayer();
  connection.subscribe(player);

  const state = { connection, player, ffmpeg: null, radio: null };
  guildAudio.set(interaction.guildId, state);
  return state;
}

function startRadio(state, radioName, streamUrl) {
  if (state.ffmpeg) {
    try { state.ffmpeg.kill("SIGKILL"); } catch {}
    state.ffmpeg = null;
  }
  state.player.stop(true);

  // FFmpeg nyers, 48 kHz-es sztereó PCM-et ad át.
  // Az @discordjs/voice végzi az Opus-kódolást és a Discord voice küldést.
  const ffmpeg = spawn("ffmpeg", [
    "-hide_banner",
    "-loglevel", "warning",
    "-reconnect", "1",
    "-reconnect_streamed", "1",
    "-reconnect_delay_max", "5",
    "-i", streamUrl,
    "-vn",
    "-f", "s16le",
    "-ar", "48000",
    "-ac", "2",
    "pipe:1",
  ], { stdio: ["ignore", "pipe", "pipe"] });

  ffmpeg.stderr.on("data", (chunk) => {
    const line = chunk.toString().trim();
    if (line) console.log(`[FFmpeg ${radioName}] ${line}`);
  });

  ffmpeg.on("error", (error) => {
    console.error(`FFmpeg indítási hiba (${radioName}):`, error);
  });

  ffmpeg.on("close", (code, signal) => {
    console.log(`FFmpeg leállt (${radioName}), code=${code}, signal=${signal}`);
  });

  const resource = createAudioResource(ffmpeg.stdout, {
    inputType: StreamType.Raw,
    inlineVolume: false,
  });

  state.ffmpeg = ffmpeg;
  state.radio = radioName;
  state.player.play(resource);
}

client.once("ready", async () => {
  console.log(`✅ Bejelentkezve mint ${client.user.tag}`);
  client.user.setActivity("/play • rádió", { type: ActivityType.Listening });

  try {
    await registerCommands();
  } catch (error) {
    console.error("❌ Slash parancs regisztrációs hiba:", error);
  }

  // Minden nap 08:00-kor (magyar idő szerint) napi névnapi üzenet.
  cron.schedule("0 8 * * *", async () => {
    console.log("📅 Napi üzenet küldése...");
    await sendDailyMessage();
  }, { timezone: TIME_ZONE });

  // Január 1-jén éjfélkor, a napi névnapi üzenettől függetlenül.
  cron.schedule("0 0 1 1 *", async () => {
    const channel = await fetchTextChannel(NEW_YEAR_CHANNEL_ID);
    if (!channel) {
      console.warn("⚠️ Az újévi üzenet csatornája nem található.");
      return;
    }
    const year = DateTime.now().setZone(TIME_ZONE).year;
    await channel.send(`🎉 **${year}! BUÉK! 🥳**`);
    console.log(`🎆 Újévi üzenet elküldve: ${year}`);
  }, { timezone: TIME_ZONE });

  console.log("⏰ Időzítések elindítva: daily 08:00, BUÉK január 1. 00:00 (Europe/Budapest).");
  console.log(`📻 Betöltött rádióadók: ${radioEntries.map(([name]) => name).join(", ")}`);
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  try {
    if (interaction.commandName === "hp") {
      await interaction.reply({
        ephemeral: true,
        content:
          "**PIBOX rádióbot – parancsok**\n" +
          "`/csatlakozz` – belép a hangcsatornádba\n" +
          "`/play ado:<rádió>` – rádió indítása\n" +
          "`/stop` – lejátszás leállítása\n" +
          "`/left` – kilépés a hangcsatornából\n" +
          "`/radiok` – elérhető rádiók\n" +
          "`/daily` – napi üzenet tesztelése (admin)",
      });
      return;
    }

    if (interaction.commandName === "radiok") {
      await interaction.reply({
        ephemeral: true,
        content: `📻 **Elérhető rádiók:**\n${radioEntries.map(([name]) => `• \`${name}\``).join("\n")}`,
      });
      return;
    }

    if (interaction.commandName === "csatlakozz") {
      await interaction.deferReply();
      const state = await connectToMemberChannel(interaction);
      const channelName = interaction.member.voice.channel.name;
      await interaction.editReply(`🎙️ Csatlakoztam a(z) **${channelName}** csatornához.`);
      return;
    }

    if (interaction.commandName === "play") {
      const radioName = interaction.options.getString("ado", true);
      if (!radioNames.has(radioName)) {
        await interaction.reply({ content: "❌ Ismeretlen rádióadó. Használd a `/radiok` parancsot.", ephemeral: true });
        return;
      }

      await interaction.deferReply();
      const state = await connectToMemberChannel(interaction);
      const streamUrl = radios[radioName];
      startRadio(state, radioName, streamUrl);
      await interaction.editReply(`📻 Elindítottam: **${radioName}**`);
      console.log(`▶️ Lejátszás elindítva: ${radioName}`);
      return;
    }

    if (interaction.commandName === "stop") {
      const state = guildAudio.get(interaction.guildId);
      if (!state) {
        await interaction.reply({ content: "ℹ️ Nem szól rádió.", ephemeral: true });
        return;
      }
      if (state.ffmpeg) {
        try { state.ffmpeg.kill("SIGKILL"); } catch {}
        state.ffmpeg = null;
      }
      state.player.stop(true);
      state.radio = null;
      await interaction.reply("⏹️ Lejátszás leállítva.");
      return;
    }

    if (interaction.commandName === "left") {
      if (!guildAudio.has(interaction.guildId)) {
        await interaction.reply({ content: "ℹ️ Nem vagyok hangcsatornában.", ephemeral: true });
        return;
      }
      stopGuildAudio(interaction.guildId);
      await interaction.reply("👋 Kiléptem a hangcsatornából.");
      return;
    }

    if (interaction.commandName === "daily") {
      await interaction.deferReply({ ephemeral: true });
      const sent = await sendDailyMessage(interaction.channel);
      await interaction.editReply(
        sent
          ? "✅ A napi névnapi/születésnapi üzenetet elküldtem."
          : "❌ Nem sikerült elküldeni a napi üzenetet. Nézd meg a konténer logját."
      );
    }
  } catch (error) {
    console.error(`Hiba a /${interaction.commandName} parancsnál:`, error);
    const message = `❌ ${error.message || "Ismeretlen hiba történt."}`;
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

client.on("error", (error) => console.error("Discord kliens hiba:", error));

client.login(TOKEN);
