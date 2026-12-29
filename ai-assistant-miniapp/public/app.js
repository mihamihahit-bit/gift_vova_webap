const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); }
const initData = tg?.initData || "";
const headers = { "Content-Type": "application/json", "X-Telegram-Init-Data": initData };
const messages = document.getElementById("messages");
const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const send = document.getElementById("sendButton");
const name = tg?.initDataUnsafe?.user?.first_name;
if (name) document.getElementById("userName").textContent = ", " + name;
function addMessage(role, text) {
  const node = document.createElement("div");
  node.className = "message " + role;
  node.textContent = text;
  messages.appendChild(node);
  messages.scrollTop = messages.scrollHeight;
}
async function sendMessage(text) {
  if (!text.trim() || send.disabled) return;
  const welcome = messages.querySelector(".welcome-message");
  if (welcome) welcome.remove();
  addMessage("user", text);
  input.value = "";
  send.disabled = true;
  const wait = document.createElement("div");
  wait.className = "message assistant";
  wait.textContent = "✦ Думаю...";
  messages.appendChild(wait);
  try {
    const response = await fetch("/api/chat", { method: "POST", headers, body: JSON.stringify({ message: text }) });
    const data = await response.json();
    wait.remove();
    if (!response.ok) throw new Error(data.error || "Не удалось получить ответ.");
    addMessage("assistant", data.answer);
  } catch (error) {
    wait.remove();
    addMessage("assistant", error.message);
  } finally { send.disabled = false; input.focus(); }
}
form.addEventListener("submit", e => { e.preventDefault(); sendMessage(input.value); });
document.querySelectorAll("[data-prompt]").forEach(button => button.addEventListener("click", () => sendMessage(button.dataset.prompt)));
document.getElementById("clearHint").addEventListener("click", () => {
  messages.innerHTML = '<div class="welcome-message"><div class="bot-dot">✦</div><div><strong>Начнём заново!</strong><p>Напиши новый вопрос или выбери карточку выше.</p></div></div>';
});
document.getElementById("profileButton").addEventListener("click", () => {
  if (tg?.showPopup) tg.showPopup({ title: "Твой профиль", message: name ? "Привет, " + name + "!" : "Открой приложение через Telegram, чтобы увидеть профиль.", buttons: [{ type: "ok" }] });
  else alert("Профиль Telegram появится при запуске Mini App внутри Telegram.");
});
input.addEventListener("input", () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 110) + "px"; });
