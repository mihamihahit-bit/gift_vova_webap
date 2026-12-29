require("dotenv").config();
const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Bot, Keyboard } = require("grammy");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const WEBAPP_URL = (process.env.WEBAPP_URL || "").replace(/\/$/, "");
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "chats.json");
fs.mkdirSync(DATA_DIR, { recursive: true });
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

function readChats() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return {}; }
}
function writeChats(data) {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, DATA_FILE);
}
function verifyInitData(initData) {
  if (!process.env.BOT_TOKEN || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Date.now() / 1000 - authDate > 86400) return null;
  const checkString = [...params.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key + "=" + value).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(process.env.BOT_TOKEN).digest();
  const expected = crypto.createHmac("sha256", secret).update(checkString).digest("hex");
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const user = JSON.parse(params.get("user") || "{}");
    return user.id ? user : null;
  } catch { return null; }
}
function requireTelegramUser(req, res, next) {
  const user = verifyInitData(req.get("x-telegram-init-data") || "");
  if (user) { req.tgUser = user; return next(); }
  if (process.env.ALLOW_DEV_AUTH === "true") {
    req.tgUser = { id: 1, first_name: "Гость" };
    return next();
  }
  return res.status(401).json({ error: "Открой приложение через Telegram." });
}
app.get("/health", (_req, res) => res.json({ ok: true, service: "vova-ai-miniapp" }));
app.get("/api/me", requireTelegramUser, (req, res) => {
  res.json({ user: { id: req.tgUser.id, name: req.tgUser.first_name || "Друг" } });
});
app.get("/api/history", requireTelegramUser, (req, res) => {
  const chats = readChats();
  res.json({ messages: chats[String(req.tgUser.id)] || [] });
});
app.post("/api/chat", requireTelegramUser, async (req, res) => {
  const text = String(req.body?.message || "").trim();
  if (!text || text.length > 2000) return res.status(400).json({ error: "Сообщение должно быть от 1 до 2000 символов." });
  const chats = readChats();
  const id = String(req.tgUser.id);
  const history = chats[id] || [];
  if (history.filter(m => m.role === "user").length >= 40) history.splice(0, 2);
  history.push({ role: "user", content: text, at: Date.now() });
  let answer;
  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + process.env.OPENAI_API_KEY },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
          instructions: "Ты дружелюбный полезный AI-помощник. Отвечай на русском, если пользователь пишет по-русски. Будь точным и честно говори о неизвестном.",
          input: history.slice(-12).map(m => ({ role: m.role, content: m.content }))
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message || "AI provider error");
      answer = payload.output?.flatMap(item => item.content || []).filter(c => c.type === "output_text").map(c => c.text).join("\n") || "Не получилось сформировать ответ. Попробуй ещё раз.";
    } catch (error) {
      history.pop();
      chats[id] = history; writeChats(chats);
      return res.status(502).json({ error: "AI временно недоступен. Проверь API-ключ в настройках сервера." });
    }
  } else {
    answer = "Я пока работаю в демонстрационном режиме. Подключи OPENAI_API_KEY в переменных FadeHost, чтобы я мог отвечать на вопросы с помощью AI.\n\nТвоё сообщение: «" + text.slice(0, 300) + "»";
  }
  history.push({ role: "assistant", content: answer, at: Date.now() });
  chats[id] = history.slice(-80);
  writeChats(chats);
  res.json({ answer });
});

if (process.env.BOT_TOKEN) {
  const bot = new Bot(process.env.BOT_TOKEN);
  bot.command("start", async (ctx) => {
    const keyboard = WEBAPP_URL
      ? new Keyboard().webApp("✨ Открыть AI-помощника", WEBAPP_URL).resized()
      : new Keyboard().text("✨ Mini App скоро").resized();
    await ctx.reply("Привет! Я твой AI-помощник. Задавай вопросы, проси идеи и помогай себе быстрее справляться с задачами.", { reply_markup: keyboard });
  });
  bot.command("help", (ctx) => ctx.reply("Нажми кнопку «Открыть AI-помощника», чтобы начать диалог."));
  bot.catch((err) => console.error("Telegram bot error:", err));
  bot.start().then(() => console.log("Telegram bot started")).catch(console.error);
} else {
  console.log("BOT_TOKEN is empty: web app starts without Telegram bot.");
}

app.listen(PORT, () => console.log("Web app listening on port " + PORT));
