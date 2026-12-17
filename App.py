"""FAQ Chatbot - Task 2
Flow: FAQs -> preprocess (NLTK) -> TF-IDF -> cosine similarity -> best answer
"""
import os

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from nltk.stem import PorterStemmer
from nltk.tokenize import RegexpTokenizer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
app = Flask(__name__)
CORS(app)

# ---------------------------------------------------------------
# 1. FAQ data (topic: online shopping store)
# ---------------------------------------------------------------
FAQS = [
    {"q": "How can I track my order?",
     "a": "Open My Orders in your account and tap Track Order. You will also get a tracking link by email and SMS once your order ships."},
    {"q": "How do I cancel my order?",
     "a": "Go to My Orders, select the order and tap Cancel. Orders can be cancelled until they are shipped."},
    {"q": "What is your return policy?",
     "a": "You can return most items within 7 days of delivery if they are unused and in original packaging."},
    {"q": "How long does it take to get my refund?",
     "a": "Refunds are processed within 5-7 business days after we receive the returned item."},
    {"q": "What payment methods do you accept?",
     "a": "We accept credit cards, debit cards, UPI, net banking, wallets and cash on delivery."},
    {"q": "Is cash on delivery available?",
     "a": "Yes, cash on delivery is available for orders up to Rs. 10,000 in most locations."},
    {"q": "How long does delivery take?",
     "a": "Standard delivery takes 3-5 business days. Express delivery takes 1-2 business days."},
    {"q": "How much is the shipping charge?",
     "a": "Shipping is free for orders above Rs. 499. Below that, a flat charge of Rs. 40 applies."},
    {"q": "Can I change my delivery address?",
     "a": "You can change the address from My Orders before the order is shipped. After that, please contact support."},
    {"q": "How do I reset my password?",
     "a": "On the login page tap Forgot Password, enter your email and follow the reset link we send you."},
    {"q": "How do I create an account?",
     "a": "Tap Sign Up, enter your name, email and a password, then verify your email with the OTP."},
    {"q": "I received a damaged or wrong product. What should I do?",
     "a": "We are sorry about that. Raise a request in My Orders within 48 hours with a photo and we will replace it or refund you."},
    {"q": "How do I use a coupon code?",
     "a": "Enter the code in the Apply Coupon box on the cart page. The discount shows before you pay."},
    {"q": "How can I contact customer support?",
     "a": "Email support@shopeasy.com or call 1800-123-456 between 9 AM and 9 PM, Monday to Saturday."},
    {"q": "Do you deliver internationally?",
     "a": "Right now we deliver only within India. International shipping is coming soon."},
    {"q": "Is my payment information secure?",
     "a": "Yes. All payments are encrypted and we never store your full card details."},
]

SMALL_TALK = {
    "greeting": (["hi", "hello", "hey", "hii", "vanakkam"],
                 "Hello! I am the ShopEasy assistant. Ask me about orders, delivery, returns or payments."),
    "thanks": (["thanks", "thank", "thankyou", "nandri"],
               "You're welcome! Anything else I can help with?"),
    "bye": (["bye", "goodbye", "exit"],
            "Goodbye! Have a great day."),
}

# ---------------------------------------------------------------
# 2. Text preprocessing (NLTK: tokenizer + stemmer, no downloads)
# ---------------------------------------------------------------
tokenizer = RegexpTokenizer(r"[a-z0-9]+")
stemmer = PorterStemmer()
STOPWORDS = {
    "a", "an", "the", "is", "are", "am", "was", "were", "be", "to", "of", "in",
    "on", "for", "and", "or", "i", "me", "my", "you", "your", "it", "do", "does",
    "can", "how", "what", "when", "where", "which", "who", "will", "would",
    "should", "this", "that", "with", "at", "by", "we", "have", "has", "if",
    "please", "tell", "about",
}


def preprocess(text: str) -> str:
    tokens = tokenizer.tokenize(text.lower())          # lowercase + tokenize + remove punctuation
    tokens = [t for t in tokens if t not in STOPWORDS]  # remove stopwords
    return " ".join(stemmer.stem(t) for t in tokens)    # stemming


# ---------------------------------------------------------------
# 3. Vectorize FAQs once at startup (TF-IDF)
# ---------------------------------------------------------------
vectorizer = TfidfVectorizer(ngram_range=(1, 2))
faq_vectors = vectorizer.fit_transform([preprocess(f["q"] + " " + f["a"]) for f in FAQS])

THRESHOLD = 0.15


def get_answer(user_text: str) -> dict:
    words = set(tokenizer.tokenize(user_text.lower()))
    for _, (keys, reply) in SMALL_TALK.items():
        if words and words.issubset(set(keys) | STOPWORDS) and words & set(keys):
            return {"answer": reply, "matched": None, "score": 1.0}

    cleaned = preprocess(user_text)
    if not cleaned:
        return {"answer": "Please type your question.", "matched": None, "score": 0.0}

    # 4. Cosine similarity between user question and every FAQ
    scores = cosine_similarity(vectorizer.transform([cleaned]), faq_vectors)[0]
    best = int(scores.argmax())
    score = float(scores[best])

    if score < THRESHOLD:
        return {
            "answer": "Sorry, I could not find an answer to that. Try rephrasing, or email support@shopeasy.com.",
            "matched": None,
            "score": round(score, 2),
        }
    return {"answer": FAQS[best]["a"], "matched": FAQS[best]["q"], "score": round(score, 2)}


# ---------------------------------------------------------------
# 5. Routes
# ---------------------------------------------------------------
@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/<path:name>")
def assets(name):
    if name in ("script.js", "style.css"):  # serve only UI files, never source code
        return send_from_directory(BASE_DIR, name)
    return "Not found", 404


@app.route("/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()
    if not message:
        return jsonify({"answer": "Please type your question.", "matched": None, "score": 0}), 400
    return jsonify(get_answer(message))


@app.route("/faqs")
def faqs():
    return jsonify([f["q"] for f in FAQS]) 


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=True)
    