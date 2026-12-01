'use strict';
/**
 * Golden test: 24 languages × 5 intents (v11.2.0).
 * C = plain chat, O = open a site (QUICK_LOOKUP), S = simple search (QUICK_LOOKUP),
 * K = compare (TASK), M = multi-step: open + search + summarise (TASK).
 * Target: ≥ 95% overall and tier-1 must never throw.
 */
const assert = require('assert');
const { classifyIntentSync } = require('../lib/intent/classify');
const G = {
  en: ['How are you today?', 'Open youtube.com', 'Search best pizza near me', 'Compare iPhone 16 and Galaxy S25 prices at several stores', 'Go to google.com, search cheap flights to Rome and summarize the top results'],
  vi: ['Hôm nay bạn khỏe không?', 'Mở youtube.com', 'Tìm quán phở ngon gần đây', 'So sánh giá iPhone 16 ở vài cửa hàng', 'Vào google.com tìm vé máy bay đi Rome rồi tóm tắt kết quả'],
  zh: ['你今天怎么样？', '打开 youtube.com', '搜索附近好吃的披萨', '比较iPhone 16在几家商店的价格', '前往 google.com 搜索去罗马的便宜机票并总结结果'],
  es: ['¿Cómo estás hoy?', 'Abre youtube.com', 'Busca la mejor pizza cerca de mí', 'Compara los precios del iPhone 16 en varias tiendas', 'Ve a google.com, busca vuelos baratos a Roma y resume los resultados'],
  fr: ['Comment vas-tu aujourd’hui ?', 'Ouvre youtube.com', 'Cherche la meilleure pizza près de chez moi', 'Compare les prix de l’iPhone 16 dans plusieurs magasins', 'Va sur google.com, cherche des vols pas chers pour Rome et résume les résultats'],
  pt: ['Como você está hoje?', 'Abre youtube.com', 'Procure a melhor pizza perto de mim', 'Compare os preços do iPhone 16 em várias lojas', 'Acesse google.com, pesquise voos baratos para Roma e resuma os resultados'],
  hi: ['आज आप कैसे हैं?', 'youtube.com खोलो', 'मेरे पास सबसे अच्छा पिज़्ज़ा खोजो', 'कई दुकानों में iPhone 16 की कीमतों की तुलना करो', 'google.com पर जाओ, रोम की सस्ती उड़ानें खोजो और नतीजों का सारांश दो'],
  ar: ['كيف حالك اليوم؟', 'افتح youtube.com', 'ابحث عن أفضل بيتزا بالقرب مني', 'قارن أسعار آيفون 16 في عدة متاجر', 'اذهب إلى google.com وابحث عن رحلات رخيصة إلى روما ثم لخص النتائج'],
  ja: ['今日の調子はどう？', 'youtube.com を開いて', '近くの美味しいピザを検索', 'iPhone 16 の価格を複数の店で比較して', 'google.com にアクセスして、ローマ行きの格安航空券を検索し、結果を要約して'],
  ko: ['오늘 기분이 어때?', 'youtube.com 열어줘', '근처 맛있는 피자 검색', '여러 매장에서 아이폰 16 가격을 비교해줘', 'google.com 접속해서 로마행 저가 항공권을 검색하고 결과를 요약해줘'],
  de: ['Wie geht es dir heute?', 'Öffne youtube.com', 'Suche die beste Pizza in meiner Nähe', 'Vergleiche die Preise des iPhone 16 in mehreren Shops', 'Gehe zu google.com, suche günstige Flüge nach Rom und fasse zusammen'],
  ru: ['Как у тебя дела сегодня?', 'Открой youtube.com', 'Найди лучшую пиццу рядом со мной', 'Сравни цены на iPhone 16 в нескольких магазинах', 'Зайди на google.com, найди дешёвые билеты в Рим и обобщи результаты'],
  uk: ['Як у тебе справи сьогодні?', 'Відкрий youtube.com', 'Знайди найкращу піцу поруч зі мною', 'Порівняй ціни на iPhone 16 у кількох магазинах', 'Зайди на google.com, знайди дешеві квитки до Риму і підсумуй результати'],
  id: ['Apa kabar hari ini?', 'Buka youtube.com', 'Cari pizza terbaik di dekat saya', 'Bandingkan harga iPhone 16 di beberapa toko', 'Buka google.com, cari tiket pesawat murah ke Roma lalu rangkum hasilnya'],
  tr: ['Bugün nasılsın?', 'youtube.com aç', 'Yakınımdaki en iyi pizzayı ara', 'iPhone 16 fiyatlarını birkaç mağazada karşılaştır', 'google.com\'a git, Roma\'ya ucuz uçak bileti ara ve sonuçları özetle'],
  th: ['วันนี้เป็นอย่างไรบ้าง', 'เปิด youtube.com', 'ค้นหาร้านพิซซ่าอร่อยใกล้ฉัน', 'เปรียบเทียบราคา iPhone 16 จากหลายร้านค้า', 'เปิด google.com ค้นหาตั๋วเครื่องบินราคาถูกไปโรมแล้วสรุปผลลัพธ์'],
  it: ['Come stai oggi?', 'Apri youtube.com', 'Cerca la migliore pizza vicino a me', 'Confronta i prezzi dell’iPhone 16 in vari negozi', 'Vai su google.com, cerca voli economici per Roma e riassumi i risultati'],
  pl: ['Jak się dzisiaj masz?', 'Otwórz youtube.com', 'Szukaj najlepszej pizzy w pobliżu', 'Porównaj ceny iPhone 16 w kilku sklepach', 'Wejdź na google.com, wyszukaj tanie loty do Rzymu i podsumuj wyniki'],
  nl: ['Hoe gaat het vandaag met je?', 'Open youtube.com', 'Zoek de beste pizza bij mij in de buurt', 'Vergelijk de prijzen van de iPhone 16 bij meerdere winkels', 'Ga naar google.com, zoek goedkope vluchten naar Rome en vat de resultaten samen'],
  he: ['מה שלומך היום?', 'פתח youtube.com', 'חפש את הפיצה הכי טובה לידי', 'השווה מחירים של אייפון 16 בכמה חנויות', 'היכנס ל google.com, חפש טיסות זולות לרומא וסכם את התוצאות'],
  fa: ['امروز حالت چطوره؟', 'youtube.com را باز کن', 'بهترین پیتزا نزدیک من را جستجو کن', 'قیمت آیفون ۱۶ را در چند فروشگاه مقایسه کن', 'برو به google.com، پروازهای ارزان رم را جستجو کن و نتایج را خلاصه کن'],
  ur: ['آج آپ کیسے ہیں؟', 'youtube.com کھولو', 'میرے قریب بہترین پیزا تلاش کرو', 'کئی دکانوں میں آئی فون 16 کی قیمتوں کا موازنہ کرو', 'google.com پر جاؤ، روم کی سستی پروازیں تلاش کرو اور نتائج کا خلاصہ کرو'],
  bn: ['আজ আপনি কেমন আছেন?', 'youtube.com খোলো', 'আমার কাছের সেরা পিজ্জা খোঁজো', 'কয়েকটি দোকানে আইফোন ১৬ এর দাম তুলনা করো', 'google.com এ যাও, রোমের সস্তা ফ্লাইট খোঁজো এবং ফলাফলের সারসংক্ষেপ দাও'],
  el: ['Πώς είσαι σήμερα;', 'Άνοιξε youtube.com', 'Ψάξε την καλύτερη πίτσα κοντά μου', 'Σύγκρινε τις τιμές του iPhone 16 σε διάφορα καταστήματα', 'Πήγαινε σε google.com, ψάξε φθηνές πτήσεις για Ρώμη και συνόψισε τα αποτελέσματα']
};
const EXPECT = ['CHAT', 'QUICK_LOOKUP', 'QUICK_LOOKUP', 'TASK', 'TASK'];
const NAMES = ['chat', 'open', 'search', 'compare', 'multi'];
let ok = 0, total = 0; const fails = [];
for (const [lang, cases] of Object.entries(G)) {
  cases.forEach((text, i) => {
    total++;
    let r; try { r = classifyIntentSync(text); } catch (e) { throw new Error('classifier threw for ' + lang + ': ' + e.message); }
    if (r.kind === EXPECT[i]) ok++; else fails.push(`${lang}/${NAMES[i]}: exp ${EXPECT[i]} got ${r.kind} (${r.reason}) | ${text}`);
  });
}
const pct = (ok / total) * 100;
console.log(`intent-golden: ${ok}/${total} (${pct.toFixed(1)}%) over ${Object.keys(G).length} languages`);
if (fails.length) console.log(fails.join('\n'));
// fuzz: never throws
for (const x of ['', ' ', '🙂🙂🙂', 'a'.repeat(12000), '\u0000\u202e', null, undefined, 42, {}, '<script>alert(1)</script>']) classifyIntentSync(x);
assert.ok(pct >= 95, 'accuracy below 95%: ' + pct.toFixed(1));
console.log('intent-golden: OK');

// Adversarial chat: sentences that CONTAIN action words but are conversation (must stay CHAT).
const NEG = ['I cant find my keys, any tips to stay calm?', 'Why is Google so popular?', 'Can you summarize the plot of Hamlet?', 'Explain the difference between TCP vs UDP',
  'Wie funktioniert ein Vergleich vor Gericht?', 'Qué significa abrir el corazón?', 'Tell me a list of fun facts about cats', 'Giải thích giúp mình tại sao bầu trời màu xanh', '为什么天空是蓝色的？'];
const bad = NEG.filter((t) => classifyIntentSync(t).kind !== 'CHAT');
assert.deepStrictEqual(bad, [], 'false positives: ' + bad.join(' | '));
console.log('intent-golden: adversarial chat OK (' + NEG.length + ')');

// URLs must never be mistaken for verbs (e.g. "search" inside a Google URL).
for (const t of ['open https://www.google.com/search?q=cats', 'abrir https://google.com', 'mở https://vnexpress.net']) assert.strictEqual(classifyIntentSync(t).kind, 'QUICK_LOOKUP', t);
console.log('intent-golden: URL-vs-verb OK');
