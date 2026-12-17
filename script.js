// Leave empty when the page is served by the Flask app (same link).
// If the page is hosted on GitHub Pages, put your Render URL here,
// e.g. const BACKEND_URL = "https://faqchatbot.onrender.com";
const BACKEND_URL = "";

// ---------- Offline mode (runs in the browser when the server is not reachable) ----------
const FAQS = [
 {
  "q": "How can I track my order?",
  "a": "Open My Orders in your account and tap Track Order. You will also get a tracking link by email and SMS once your order ships."
 },
 {
  "q": "How do I cancel my order?",
  "a": "Go to My Orders, select the order and tap Cancel. Orders can be cancelled until they are shipped."
 },
 {
  "q": "What is your return policy?",
  "a": "You can return most items within 7 days of delivery if they are unused and in original packaging."
 },
 {
  "q": "How long does it take to get my refund?",
  "a": "Refunds are processed within 5-7 business days after we receive the returned item."
 },
 {
  "q": "What payment methods do you accept?",
  "a": "We accept credit cards, debit cards, UPI, net banking, wallets and cash on delivery."
 },
 {
  "q": "Is cash on delivery available?",
  "a": "Yes, cash on delivery is available for orders up to Rs. 10,000 in most locations."
 },
 {
  "q": "How long does delivery take?",
  "a": "Standard delivery takes 3-5 business days. Express delivery takes 1-2 business days."
 },
 {
  "q": "How much is the shipping charge?",
  "a": "Shipping is free for orders above Rs. 499. Below that, a flat charge of Rs. 40 applies."
 },
 {
  "q": "Can I change my delivery address?",
  "a": "You can change the address from My Orders before the order is shipped. After that, please contact support."
 },
 {
  "q": "How do I reset my password?",
  "a": "On the login page tap Forgot Password, enter your email and follow the reset link we send you."
 },
 {
  "q": "How do I create an account?",
  "a": "Tap Sign Up, enter your name, email and a password, then verify your email with the OTP."
 },
 {
  "q": "I received a damaged or wrong product. What should I do?",
  "a": "We are sorry about that. Raise a request in My Orders within 48 hours with a photo and we will replace it or refund you."
 },
 {
  "q": "How do I use a coupon code?",
  "a": "Enter the code in the Apply Coupon box on the cart page. The discount shows before you pay."
 },
 {
  "q": "How can I contact customer support?",
  "a": "Email support@shopeasy.com or call 1800-123-456 between 9 AM and 9 PM, Monday to Saturday."
 },
 {
  "q": "Do you deliver internationally?",
  "a": "Right now we deliver only within India. International shipping is coming soon."
 },
 {
  "q": "Is my payment information secure?",
  "a": "Yes. All payments are encrypted and we never store your full card details."
 }
];
const STOP = new Set("a an the is are am was were be to of in on for and or i me my you your it do does can how what when where which who will would should this that with at by we have has if please tell about".split(" "));
function stem(w) {
  return w.replace(/(ing|edly|ed|ly|es|s)$/,"").replace(/(.)\1$/,"$1");
}
function prep(t) {
  return (t.toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w)).map(stem);
}
const docs = FAQS.map(f => prep(f.q + " " + f.a));
const df = {};
docs.forEach(d => new Set(d).forEach(w => df[w] = (df[w] || 0) + 1));
const N = docs.length;
const idf = w => Math.log((1 + N) / (1 + (df[w] || 0))) + 1;
function vec(tokens) {
  const v = {};
  tokens.forEach(w => v[w] = (v[w] || 0) + 1);
  for (const w in v) v[w] *= idf(w);
  return v;
}
function cos(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (const w in a) { na += a[w] * a[w]; if (b[w]) dot += a[w] * b[w]; }
  for (const w in b) nb += b[w] * b[w];
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
const docVecs = docs.map(vec);
function localAnswer(text) {
  const words = text.toLowerCase().match(/[a-z]+/g) || [];
  if (words.length && words.every(w => ["hi","hello","hey","hii","vanakkam"].includes(w)))
    return { answer: "Hello! Ask me about orders, delivery, returns or payments.", matched: null, score: 1 };
  const q = vec(prep(text));
  let best = 0, score = 0;
  docVecs.forEach((d, i) => { const s = cos(q, d); if (s > score) { score = s; best = i; } });
  if (score < 0.15)
    return { answer: "Sorry, I could not find an answer to that. Try rephrasing, or email support@shopeasy.com.", matched: null, score: +score.toFixed(2) };
  return { answer: FAQS[best].a, matched: FAQS[best].q, score: +score.toFixed(2) };
}


const chat = document.getElementById("chat");
const form = document.getElementById("form");
const input = document.getElementById("input");
const chips = document.getElementById("chips");

function addMessage(text, who, note) {
  const div = document.createElement("div");
  div.className = "msg " + who;
  div.textContent = text;
  if (note) {
    const s = document.createElement("small");
    s.textContent = note;
    div.appendChild(s);
  }
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

async function ask(question) {
  addMessage(question, "user");
  const typing = addMessage("Typing...", "bot");
  let data;
  try {
    const res = await fetch(BACKEND_URL + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question }),
    });
    if (!res.ok) throw new Error("server error");
    data = await res.json();
  } catch (err) {
    data = localAnswer(question); // server not reachable -> answer in the browser
  }
  typing.remove();
  const note = data.matched ? "Matched FAQ: " + data.matched + " (" + data.score + ")" : "";
  addMessage(data.answer, "bot", note);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  input.value = "";
  ask(q);
});

async function init() {
  addMessage("Hello! I am the ShopEasy assistant. Ask me anything, or tap a question below.", "bot");
  try {
    const res = await fetch(BACKEND_URL + "/faqs");
    const list = await res.json();
    list.slice(0, 6).forEach((q) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = q;
      b.onclick = () => ask(q);
      chips.appendChild(b);
    });
  } catch (e) {
    FAQS.slice(0, 6).forEach((f) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = f.q;
      b.onclick = () => ask(f.q);
      chips.appendChild(b);
    });
  }
}
init();
