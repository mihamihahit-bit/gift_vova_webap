require("dotenv").config();

const { Bot, InlineKeyboard } = require("grammy");
const fs = require("node:fs");
const path = require("node:path");

const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID || 0);

if (!BOT_TOKEN) {
  throw new Error("BOT_TOKEN is missing. Add it to your environment variables.");
}
if (!Number.isSafeInteger(ADMIN_ID) || ADMIN_ID <= 0) {
  throw new Error("ADMIN_ID must be a valid Telegram numeric user ID.");
}

const bot = new Bot(BOT_TOKEN);
const dataDir = path.join(__dirname, "..", "data");
const ordersFile = path.join(dataDir, "orders.json");

const services = {
  video_promo: {
    title: "Реклама TikTok-видео",
    description: "Подготовка и настройка рекламного продвижения ролика для реальной аудитории. Рекламный бюджет согласуется отдельно.",
    price: 150
  },
  profile_promo: {
    title: "Продвижение TikTok-профиля",
    description: "Подготовка кампании для привлечения заинтересованных зрителей в профиль. Без гарантии подписок; рекламный бюджет согласуется отдельно.",
    price: 180
  },
  creator: {
    title: "Поиск блогеров для рекламы",
    description: "Подбор подходящих авторов и подготовка предложения о рекламном сотрудничестве.",
    price: 200
  },
  plan: {
    title: "Контент-план на 7 дней",
    description: "Идеи роликов и структура публикаций на неделю.",
    price: 120
  },
  audit: {
    title: "Аудит TikTok-профиля",
    description: "Разбор оформления профиля и рекомендации по улучшению.",
    price: 75
  }
};

function ensureStorage() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(ordersFile)) fs.writeFileSync(ordersFile, "[]", "utf8");
}

function readOrders() {
  ensureStorage();
  try {
    return JSON.parse(fs.readFileSync(ordersFile, "utf8"));
  } catch {
    return [];
  }
}

function writeOrders(orders) {
  ensureStorage();
  fs.writeFileSync(ordersFile, JSON.stringify(orders, null, 2), "utf8");
}

function isAdmin(ctx) {
  return ctx.from?.id === ADMIN_ID;
}

function mainKeyboard() {
  return new InlineKeyboard()
    .text("🛍 Услуги", "catalog")
    .row()
    .text("📦 Мои заказы", "my_orders")
    .row()
    .text("ℹ️ Помощь", "help");
}

function catalogKeyboard() {
  const keyboard = new InlineKeyboard();
  for (const [id, service] of Object.entries(services)) {
    keyboard.text(`${service.title} — ⭐${service.price}`, `service:${id}`).row();
  }
  keyboard.text("⬅️ Назад", "home");
  return keyboard;
}

bot.command("start", async (ctx) => {
  await ctx.reply(
    "Привет! Это «Накрутка от Вовчика» 👋\n\nЗдесь можно заказать продвижение TikTok: рекламные кампании для видео и профиля, поиск блогеров, контент-план и аудит. Работаем с реальной аудиторией и рекламными размещениями. Боты и фальшивые подписчики не продаются.",
    { reply_markup: mainKeyboard() }
  );
});

bot.command("admin", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("⛔ Эта команда доступна только администратору.");
  const orders = readOrders();
  const paid = orders.filter((o) => o.status === "paid").length;
  await ctx.reply(
    `👑 Админ-панель\nВсего заказов: ${orders.length}\nОплачено: ${paid}\n\nКоманды:\n/orders — последние заказы\n/stats — статистика`
  );
});

bot.command("stats", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("⛔ Нет доступа.");
  const orders = readOrders();
  const paid = orders.filter((o) => o.status === "paid");
  const stars = paid.reduce((sum, o) => sum + o.amount, 0);
  await ctx.reply(`📊 Статистика\nЗаказов: ${orders.length}\nОплачено: ${paid.length}\nПолучено: ⭐${stars}`);
});

bot.command("orders", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("⛔ Нет доступа.");
  const orders = readOrders().slice(-15).reverse();
  if (!orders.length) return ctx.reply("Пока заказов нет.");
  const lines = orders.map((o) =>
    `#${o.id} | ${o.serviceTitle} | ⭐${o.amount} | ${o.status} | user ${o.userId}`
  );
  await ctx.reply("📦 Последние заказы:\n\n" + lines.join("\n"));
});

bot.callbackQuery("home", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.editMessageText("Главное меню 👇", { reply_markup: mainKeyboard() });
});

bot.callbackQuery("catalog", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.editMessageText("Выбери услугу:", { reply_markup: catalogKeyboard() });
});

bot.callbackQuery("help", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.editMessageText(
    "По вопросам заказа напиши администратору. Оплата услуг принимается в Telegram Stars. После оплаты администратор согласует детали кампании, ссылки и рекламный бюджет. Стоимость рекламы/размещений не входит в цену настройки, если отдельно не указано.",
    { reply_markup: new InlineKeyboard().text("⬅️ Назад", "home") }
  );
});

bot.callbackQuery("my_orders", async (ctx) => {
  await ctx.answerCallbackQuery();
  const orders = readOrders().filter((o) => o.userId === ctx.from.id);
  if (!orders.length) {
    return ctx.editMessageText("У тебя пока нет заказов.", {
      reply_markup: new InlineKeyboard().text("⬅️ Назад", "home")
    });
  }
  const lines = orders.slice(-10).reverse().map((o) =>
    `#${o.id} — ${o.serviceTitle} — ⭐${o.amount} — ${o.status === "paid" ? "оплачен" : "ожидает оплаты"}`
  );
  await ctx.editMessageText("Твои заказы:\n\n" + lines.join("\n"), {
    reply_markup: new InlineKeyboard().text("⬅️ Назад", "home")
  });
});

bot.callbackQuery(/^service:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const serviceId = ctx.match[1];
  const service = services[serviceId];
  if (!service) return ctx.reply("Услуга не найдена.");

  const orderId = `${Date.now()}-${ctx.from.id}`;
  const orders = readOrders();
  orders.push({
    id: orderId,
    userId: ctx.from.id,
    username: ctx.from.username || null,
    serviceId,
    serviceTitle: service.title,
    amount: service.price,
    status: "pending",
    createdAt: new Date().toISOString()
  });
  writeOrders(orders);

  await ctx.replyWithInvoice(
    service.title,
    service.description,
    orderId,
    "XTR",
    [{ label: service.title, amount: service.price }]
  );
});

bot.on("pre_checkout_query", async (ctx) => {
  await ctx.answerPreCheckoutQuery(true);
});

bot.on("message:successful_payment", async (ctx) => {
  const payment = ctx.message.successful_payment;
  const orders = readOrders();
  const order = orders.find((o) => o.id === payment.invoice_payload);
  if (!order) {
    await ctx.reply("Оплата получена, но заказ не найден. Напиши администратору и укажи время платежа.");
    return;
  }
  order.status = "paid";
  order.telegramPaymentChargeId = payment.telegram_payment_charge_id;
  order.paidAt = new Date().toISOString();
  writeOrders(orders);

  await ctx.reply("✅ Оплата получена! Администратор скоро свяжется с тобой для выполнения заказа.");
  try {
    await bot.api.sendMessage(
      ADMIN_ID,
      `💸 Новая оплата!\nЗаказ: #${order.id}\nУслуга: ${order.serviceTitle}\nСумма: ⭐${order.amount}\nПокупатель: ${ctx.from.username ? "@" + ctx.from.username : ctx.from.id}`
    );
  } catch (error) {
    console.error("Could not notify admin:", error.message);
  }
});

bot.catch((error) => {
  console.error("Bot error:", error);
});

bot.start();
console.log("«Накрутка от Вовчика» is running.");
