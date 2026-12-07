// Built-in sample lessons, used in demo mode (no AI key) so the whole app can be tried.
const L = (t, r, en, ml) => ({ t, r, en, ml });
export const SAMPLES = {
  kannada: {
    title: "My Home (sample)", subject: "kannada", lang: "kn",
    lines: [
      L("ಇದು ನನ್ನ ಮನೆ.", "idu nanna mane", "This is my house.", "ഇത് എന്റെ വീടാണ്."),
      L("ಅಮ್ಮ ಹಾಲು ಕೊಟ್ಟರು.", "amma haalu kottaru", "Mother gave milk.", "അമ്മ പാൽ തന്നു."),
      L("ಅಪ್ಪ ಪುಸ್ತಕ ಓದುತ್ತಾರೆ.", "appa pustaka oduttaare", "Father reads a book.", "അച്ഛൻ പുസ്തകം വായിക്കുന്നു."),
      L("ಮನೆ ಮುಂದೆ ಮರ ಇದೆ.", "mane munde mara ide", "There is a tree in front of the house.", "വീടിന്റെ മുന്നിൽ ഒരു മരമുണ്ട്."),
      L("ಮರದಲ್ಲಿ ಹೂವು ಇದೆ.", "maradalli hoovu ide", "There is a flower on the tree.", "മരത്തിൽ പൂവുണ്ട്."),
    ],
    words: [
      { t: "ಅಮ್ಮ", r: "amma", en: "mother", ml: "അമ്മ", emoji: "👩" },
      { t: "ಅಪ್ಪ", r: "appa", en: "father", ml: "അച്ഛൻ", emoji: "👨" },
      { t: "ಮನೆ", r: "mane", en: "house", ml: "വീട്", emoji: "🏠" },
      { t: "ನೀರು", r: "neeru", en: "water", ml: "വെള്ളം", emoji: "💧" },
      { t: "ಹಾಲು", r: "haalu", en: "milk", ml: "പാൽ", emoji: "🥛" },
      { t: "ಹೂವು", r: "hoovu", en: "flower", ml: "പൂവ്", emoji: "🌸" },
      { t: "ಮರ", r: "mara", en: "tree", ml: "മരം", emoji: "🌳" },
      { t: "ಪುಸ್ತಕ", r: "pustaka", en: "book", ml: "പുസ്തകം", emoji: "📖" },
    ],
    qa: [
      { q: L("ಅಮ್ಮ ಏನು ಕೊಟ್ಟರು?", "amma enu kottaru?", "What did mother give?", "അമ്മ എന്താണ് തന്നത്?"), a: L("ಅಮ್ಮ ಹಾಲು ಕೊಟ್ಟರು.", "amma haalu kottaru", "Mother gave milk.", "അമ്മ പാൽ തന്നു.") },
      { q: L("ಅಪ್ಪ ಏನು ಓದುತ್ತಾರೆ?", "appa enu oduttaare?", "What does father read?", "അച്ഛൻ എന്താണ് വായിക്കുന്നത്?"), a: L("ಅಪ್ಪ ಪುಸ್ತಕ ಓದುತ್ತಾರೆ.", "appa pustaka oduttaare", "Father reads a book.", "അച്ഛൻ പുസ്തകം വായിക്കുന്നു.") },
    ],
    maths: [],
    quiz: [
      { q: "What is ‘ಮನೆ’ in English?", opts: ["House", "Tree", "Milk", "Book"], ans: 0, why: "ಮನೆ (mane) means house." },
      { q: "What is ‘ನೀರು’ in English?", opts: ["Flower", "Water", "Father", "Tree"], ans: 1, why: "ನೀರು (neeru) means water." },
      { q: "Who read a book?", opts: ["Mother", "Tree", "Father", "Flower"], ans: 2, why: "ಅಪ್ಪ (father) reads a book." },
    ],
  },
  maths: {
    title: "Add and Subtract (sample)", subject: "maths", lang: "en",
    lines: [], words: [], qa: [],
    maths: [
      { q: "Ravi has 8 apples. His friend gives him 5 more. How many apples now?", type: "add", a: 8, b: 5, emoji: "🍎", steps: ["Start with 8 apples.", "Add 5 more apples.", "Count all: 8 + 5 = 13."], answer: "13 apples", ml: "8 ആപ്പിളും 5 ആപ്പിളും കൂട്ടിയാൽ 13 ആപ്പിൾ." },
      { q: "There are 12 birds on a tree. 4 fly away. How many birds are left?", type: "sub", a: 12, b: 4, emoji: "🐦", steps: ["Start with 12 birds.", "Take away 4 birds.", "12 − 4 = 8 birds are left."], answer: "8 birds", ml: "12 പക്ഷികളിൽ നിന്ന് 4 എണ്ണം പോയാൽ 8 പക്ഷികൾ ബാക്കി." },
      { q: "3 plates have 4 laddus each. How many laddus in all?", type: "mul", a: 3, b: 4, emoji: "🟠", steps: ["There are 3 groups.", "Each group has 4 laddus.", "3 × 4 = 12 laddus."], answer: "12 laddus", ml: "3 പ്ലേറ്റിൽ 4 വീതം ആകെ 12 ലഡ്ഡു." },
      { q: "Count the stars.", type: "count", a: 7, b: 0, emoji: "⭐", steps: ["Touch each star and count.", "There are 7 stars."], answer: "7 stars", ml: "ആകെ 7 നക്ഷത്രങ്ങൾ." },
      { q: "Share 8 sweets between 2 friends equally.", type: "div", a: 8, b: 2, emoji: "🍬", steps: ["Make 2 groups.", "Put 1 sweet in each group again and again.", "Each friend gets 4 sweets."], answer: "4 sweets each", ml: "8 മിഠായി 2 പേർക്ക് തുല്യമായി: ഓരോരുത്തർക്കും 4." },
    ],
    quiz: [
      { q: "6 + 7 = ?", opts: ["12", "13", "14", "11"], ans: 1, why: "6 + 7 = 13." },
      { q: "15 − 6 = ?", opts: ["8", "10", "9", "7"], ans: 2, why: "15 − 6 = 9." },
      { q: "2 × 5 = ?", opts: ["7", "12", "10", "25"], ans: 2, why: "2 groups of 5 is 10." },
    ],
  },
};
