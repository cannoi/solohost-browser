'use strict';
/**
 * Natural phrasing (v11.3.0): polite requests, desire forms, inflected verbs, live-info questions,
 * code-mixed text, and Latin-script language identification — tier 1 only (no LLM).
 * Honest scope: phrases were written by the maintainers of the dictionary, so scores are optimistic;
 * tier 2 (LLM) covers what the dictionary cannot.
 */
const assert = require('assert');
const c = require('../lib/intent/classify');
// per language: [polite open, desire compare, polite explain (chat), live weather question]
const N = {
  en: ['Could you please open youtube.com for me?', 'I\'d like to compare prices of two laptops in several shops', 'Could you explain how photosynthesis works?', 'What\'s the weather in Paris today?'],
  vi: ['Bạn mở giúp mình youtube.com nhé', 'Mình muốn so sánh giá hai chiếc laptop ở vài cửa hàng', 'Bạn có thể giải thích quang hợp hoạt động thế nào không?', 'Thời tiết ở Paris hôm nay thế nào?'],
  zh: ['请帮我打开 youtube.com', '我想比较两台笔记本电脑在几家商店的价格', '你能解释一下光合作用是怎么回事吗？', '今天巴黎的天气怎么样？'],
  es: ['¿Puedes abrir youtube.com por favor?', 'Quisiera comparar los precios de dos portátiles en varias tiendas', '¿Puedes explicarme cómo funciona la fotosíntesis?', '¿Cómo está el clima hoy en París?'],
  fr: ['Peux-tu ouvrir youtube.com s\'il te plaît ?', 'Je voudrais comparer les prix de deux ordinateurs portables dans plusieurs magasins', 'Peux-tu m\'expliquer comment fonctionne la photosynthèse ?', 'Quelle est la météo à Paris aujourd\'hui ?'],
  pt: ['Você pode abrir youtube.com, por favor?', 'Gostaria de comparar os preços de dois notebooks em várias lojas', 'Você pode me explicar como funciona a fotossíntese?', 'Como está o clima em Paris hoje?'],
  de: ['Kannst du bitte youtube.com öffnen?', 'Ich möchte die Preise von zwei Laptops in mehreren Shops vergleichen', 'Kannst du erklären, wie Photosynthese funktioniert?', 'Wie ist das Wetter heute in Paris?'],
  ru: ['Можешь открыть youtube.com, пожалуйста?', 'Я хочу сравнить цены на два ноутбука в нескольких магазинах', 'Можешь объяснить, как работает фотосинтез?', 'Какая сегодня погода в Париже?'],
  ja: ['youtube.com を開いてください', '2台のノートパソコンの価格を複数の店で比較したいです', '光合成の仕組みを説明してもらえますか？', '今日のパリの天気はどうですか？'],
  ko: ['youtube.com 좀 열어 주세요', '노트북 두 대의 가격을 여러 매장에서 비교하고 싶어요', '광합성이 어떻게 작동하는지 설명해 주실 수 있나요?', '오늘 파리 날씨 어때요?'],
  id: ['Tolong buka youtube.com', 'Saya ingin membandingkan harga dua laptop di beberapa toko', 'Bisakah kamu menjelaskan cara kerja fotosintesis?', 'Bagaimana cuaca di Paris hari ini?'],
  tr: ['Lütfen youtube.com\'u açar mısın?', 'İki dizüstü bilgisayarın fiyatlarını birkaç mağazada karşılaştırmak istiyorum', 'Fotosentezin nasıl çalıştığını açıklar mısın?', 'Bugün Paris\'te hava durumu nasıl?'],
  it: ['Puoi aprire youtube.com per favore?', 'Vorrei confrontare i prezzi di due portatili in diversi negozi', 'Puoi spiegarmi come funziona la fotosintesi?', 'Com\'è il meteo oggi a Parigi?'],
  ar: ['هل يمكنك فتح youtube.com من فضلك؟', 'أريد مقارنة أسعار حاسوبين محمولين في عدة متاجر', 'هل يمكنك أن تشرح لي كيف تعمل عملية التمثيل الضوئي؟', 'كيف الطقس اليوم في باريس؟'],
  hi: ['कृपया youtube.com खोलो', 'मैं दो लैपटॉप की कीमतों की कई दुकानों में तुलना करना चाहता हूँ', 'क्या आप समझा सकते हैं कि प्रकाश संश्लेषण कैसे काम करता है?', 'आज पेरिस में मौसम कैसा है?'],
  th: ['ช่วยเปิด youtube.com ให้หน่อย', 'ฉันอยากเปรียบเทียบราคาแล็ปท็อปสองเครื่องจากหลายร้านค้า', 'ช่วยอธิบายหน่อยว่าการสังเคราะห์แสงทำงานอย่างไร', 'วันนี้อากาศที่ปารีสเป็นอย่างไร?'],
  pl: ['Czy możesz otworzyć youtube.com?', 'Chciałbym porównać ceny dwóch laptopów w kilku sklepach', 'Czy możesz wyjaśnić, jak działa fotosynteza?', 'Jaka jest dziś pogoda w Paryżu?'],
  nl: ['Kun je youtube.com openen?', 'Ik wil de prijzen van twee laptops bij meerdere winkels vergelijken', 'Kun je uitleggen hoe fotosynthese werkt?', 'Wat voor weer is het vandaag in Parijs?']
};
const EXP = ['QUICK_LOOKUP', 'TASK', 'CHAT', 'QUICK_LOOKUP'];
const NAME = ['polite-open', 'desire-compare', 'polite-explain', 'live-weather'];
let ok = 0, total = 0; const fails = [];
for (const [l, cases] of Object.entries(N)) cases.forEach((t, i) => {
  total++; const r = c.classifyTier1(t);
  if (r.kind === EXP[i]) ok++; else fails.push(`${l}/${NAME[i]}: exp ${EXP[i]} got ${r.kind} (${r.reason}) | ${t}`);
});
console.log(`intent-natural: ${ok}/${total} (${(ok / total * 100).toFixed(1)}%) over ${Object.keys(N).length} languages`);
if (fails.length) console.log(fails.join('\n'));
assert.ok(ok / total >= 0.95, 'natural-phrasing accuracy below 95%');

// code-mixed / colloquial
const MIX = [['so sánh price iPhone 16 giúp mình', 'TASK'], ['check giá vàng hôm nay', 'QUICK_LOOKUP'], ['open youtube giúp mình', 'QUICK_LOOKUP'], ['帮我 compare 两个手机的价格', 'TASK']];
for (const [t, k] of MIX) {
  const r = c.classifyTier1(t);
  // low-confidence results are expected to be refined by the LLM; the rule-based default must at least be consistent or flagged
  assert.ok(r.kind === k || r.confidence < 0.75, `mixed: "${t}" got ${r.kind}@${r.confidence} (${r.reason})`);
}

// Latin-script language id (reply language) by stop-words
const LID = { en: 'Can you tell me what the best way to learn this is', es: 'Quiero saber cómo puedo hacer esto con mi cuenta', fr: 'Je voudrais savoir comment faire pour ouvrir un compte', pt: 'Eu quero saber como fazer isso com a minha conta', de: 'Ich möchte wissen wie das mit meinem Konto funktioniert', it: 'Vorrei sapere come posso fare questo con il mio conto', nl: 'Ik wil weten hoe dit werkt met mijn account', id: 'Saya ingin tahu bagaimana cara ini bisa dilakukan', tr: 'Bunu nasıl yapabileceğimi bilmek istiyorum ve bir de', pl: 'Chciałbym wiedzieć jak to zrobić i co z tym dalej', vi: 'Tôi không biết làm thế nào để có được điều này', ro: 'Nu știu cum să fac asta și ce este mai bine', sv: 'Jag vill veta hur det här fungerar och vad det kostar' };
let lid = 0; const lidBad = [];
for (const [l, t] of Object.entries(LID)) { const got = c.detectScriptLang(t); if (got === l) lid++; else lidBad.push(l + '→' + got); }
console.log(`intent-natural: language-id ${lid}/${Object.keys(LID).length}` + (lidBad.length ? ' misses: ' + lidBad.join(', ') : ''));
assert.ok(lid >= Object.keys(LID).length - 1, 'Latin language-id too weak');
// never "und"→wrong reply language: ambiguous short text stays 'und' (router falls back to 'en')
assert.strictEqual(c.detectLatin('ok'), 'und');
console.log('intent-natural: OK');
