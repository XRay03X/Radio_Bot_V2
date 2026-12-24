# 📻 PIBOX Radio Bot

**Saját üzemeltetésű Discord rádióbot Node.js alapokon.**

Hallgasd kedvenc online rádióadóidat közvetlenül a Discord hangcsatornáin! A PIBOX Radio Bot egyszerűen kezelhető, Dockerrel futtatható, és akár egy Raspberry Pi-n is folyamatosan üzemelhet.

<p align="center">

  ![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=for-the-badge&logo=node.js&logoColor=white)
  ![Discord.js](https://img.shields.io/badge/Discord.js-14.x-5865F2?style=for-the-badge&logo=discord&logoColor=white)
  ![Docker](https://img.shields.io/badge/Docker-Támogatott-2496ED?style=for-the-badge&logo=docker&logoColor=white)
  ![Raspberry Pi](https://img.shields.io/badge/Raspberry%20Pi-Támogatott-C51A4A?style=for-the-badge&logo=raspberrypi&logoColor=white)

</p>

---

## ✨ Funkciók

- 🎵 **Online rádióhallgatás** – Rádióadók lejátszása közvetlenül Discord hangcsatornákon.
- 🎙️ **Hangcsatorna-kezelés** – Csatlakozás és kilépés egyszerű parancsokkal.
- 📡 **Több rádióadó támogatása** – Saját rádióadók kezelése JSON konfigurációs fájlból.
- 🎂 **Születésnapi értesítések** – Automatikus születésnapi köszöntések.
- 📅 **Névnapi értesítések** – Napi névnapi üzenetek reggel 8 órakor.
- 🎆 **Újévi köszöntés** – Automatikus BUÉK üzenet január 1-jén éjfélkor.
- 🐳 **Docker támogatás** – Egyszerű telepítés és üzemeltetés konténerben.
- 🍓 **Raspberry Pi kompatibilitás** – Alacsony fogyasztású otthoni szervereken is futtatható.

## 🤖 Parancsok

| Parancs | Leírás |
|---|---|
| `/csatlakozz` | Csatlakozás a saját hangcsatornádhoz |
| `/play` | Kiválasztott rádióadó elindítása |
| `/stop` | Aktuális lejátszás leállítása |
| `/left` | Kilépés a hangcsatornából |
| `/radiok` | Elérhető rádióadók listázása |
| `/daily` | Napi értesítések tesztelése (csak adminisztrátoroknak) |
| `/hp` | Súgó megjelenítése |

## 🛠️ Szükséges összetevők

- Node.js 22 vagy újabb
- Docker (ajánlott)
- FFmpeg
- Discord alkalmazás és bot token
- Discord szerver és hangcsatorna

## 🚀 Telepítés

### 1. Repository klónozása

```bash
git clone https://github.com/FELHASZNALONEV/pibox-radio-bot.git
cd pibox-radio-bot
```

### 2. Környezeti változók beállítása

Hozz létre egy `.env` fájlt a projekt gyökérkönyvtárában:

```env
DISCORD_TOKEN=DISCORD_BOT_TOKEN
GUILD_ID=DISCORD_SZERAZONOSITO
DAILY_CHANNEL_ID=SZOVEGES_CSATORNA_AZONOSITO
NEW_YEAR_CHANNEL_ID=SZOVEGES_CSATORNA_AZONOSITO
```

**Fontos:** A Discord bot token bizalmas adat! Soha ne töltsd fel GitHubra, és ne oszd meg másokkal.

### 3. Rádióadók beállítása

A rádióadók a `radiok.json` fájlban konfigurálhatók.

Példa:

```json
{
  "radio1": "https://pelda.hu/stream",
  "retro": "https://pelda.hu/retro"
}
```

A saját rádióadóidat és azok közvetlen stream címeit itt adhatod hozzá.

### 4. Függőségek telepítése

```bash
npm install
```

### 5. Bot indítása

```bash
npm start
```

## 🐳 Docker használata

### Docker image elkészítése

```bash
docker build -t pibox-radio-bot .
```

### Konténer indítása

```bash
docker run -d \
  --name pibox-radio-bot \
  --restart unless-stopped \
  --env-file .env \
  -v "$PWD/radiok.json:/app/radiok.json:ro" \
  -v "$PWD/nevnapok.json:/app/nevnapok.json:ro" \
  -v "$PWD/szulinapok.json:/app/szulinapok.json:ro" \
  pibox-radio-bot
```

### Naplók megtekintése

```bash
docker logs -f pibox-radio-bot
```

### Konténer leállítása

```bash
docker stop pibox-radio-bot
```

## 📁 Projekt felépítése

```text
pibox-radio-bot/
├── bot.js
├── package.json
├── Dockerfile
├── .dockerignore
├── .env
├── radiok.json
├── nevnapok.json
├── szulinapok.json
└── README.md
```

## ⚙️ Konfigurációs fájlok

| Fájl | Feladat |
|---|---|
| `bot.js` | A bot fő programkódja |
| `radiok.json` | Rádióadók és stream URL-ek |
| `nevnapok.json` | Névnapi adatbázis |
| `szulinapok.json` | Születésnapi adatbázis |
| `.env` | Tokenek és környezeti változók |
| `Dockerfile` | Docker image konfiguráció |

## 🕒 Automatikus értesítések

A bot a `Europe/Budapest` időzónát használja.

| Esemény | Időpont |
|---|---|
| Névnapi és születésnapi értesítés | Minden nap 08:00 |
| Újévi köszöntés | Január 1. 00:00 |

## 🔐 Discord jogosultságok

A bot működéséhez szükséges jogosultságok:

- Csatornák megtekintése
- Üzenetek küldése
- Üzenetelőzmények visszaolvasása
- Csatlakozás hangcsatornához
- Beszéd
- Voice Activity használata

Szükséges OAuth2 hatókörök:

- `bot`
- `applications.commands`

A slash parancsok használatához nincs szükség privilegizált Gateway Intentek bekapcsolására.

## 🍓 Raspberry Pi és saját szerver

A PIBOX Radio Bot otthoni szervereken történő folyamatos üzemeltetésre készült.

A Docker használatával egyszerűen telepíthető, frissíthető és karbantartható, így akár egy Raspberry Pi is képes folyamatosan biztosítani a Discord rádiószolgáltatást.

## 📜 Licenc

A projekt MIT licenc alatt érhető el.

---

<p align="center">

  **Készült ❤️-tel a Discord és a rádiózás kedvelőinek.**

  © PIBOX

</p>
