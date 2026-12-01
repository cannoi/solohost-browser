'use strict';
// One-shot generator (v11.2.0): adds Live-tools strings to every locale (i18n.js STR + public/locales/*.json).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const P = {
en: ['Mouse pad','Slide to move the pointer · tap to left-click','Left click','Right click','Double click','Drag','Scroll up','Scroll down','Keyboard','Zoom in','Zoom out','Zoom 1:1','Help','Send','Type or paste text, then tap Send…','Select all','Undo','Close','How to use the Live screen',
 'Left click: slide your finger on the mouse pad to move the pointer to the target, then tap the pad (or press Left click).',
 'Right click: place the pointer on the item, then press Right click to open its menu.',
 'Typing: tap a text field on the page, open the Keyboard ⌨, type or paste your text, then press Send. Enter, Tab and Backspace are on the key row.',
 'Zoom & scroll: ＋/－ to zoom, ▲/▼ to scroll the page. Drag: switch Drag on, then slide on the pad.',
 'Next','Done','Skip','Direct touch on the Live screen is turned off to prevent accidental taps — use the mouse pad.','Live tools are locked while the agent is working.'],
vi: ['Bàn di chuột','Trượt để di chuyển con trỏ · chạm để nhấp trái','Chuột trái','Chuột phải','Nhấp đúp','Kéo','Cuộn lên','Cuộn xuống','Bàn phím','Phóng to','Thu nhỏ','Zoom 1:1','Hướng dẫn','Gửi','Nhập hoặc dán văn bản rồi bấm Gửi…','Chọn tất cả','Hoàn tác','Đóng','Cách thao tác trên màn hình Live',
 'Chuột trái: trượt ngón tay trên bàn di chuột để đưa con trỏ tới vị trí cần bấm, rồi chạm vào bàn di chuột (hoặc bấm nút Chuột trái).',
 'Chuột phải: đặt con trỏ lên mục cần mở menu, rồi bấm nút Chuột phải.',
 'Nhập liệu: bấm vào ô nhập trên trang, mở Bàn phím ⌨, gõ hoặc dán văn bản rồi bấm Gửi. Enter, Tab, Xóa lùi nằm ở hàng phím.',
 'Zoom và cuộn: ＋/－ để phóng to/thu nhỏ, ▲/▼ để cuộn trang. Kéo giữ: bật nút Kéo rồi trượt trên bàn di chuột.',
 'Tiếp','Xong','Bỏ qua','Đã tắt cảm ứng trực tiếp trên màn hình Live để tránh bấm nhầm — hãy dùng bàn di chuột.','Công cụ Live bị khóa khi Agent đang làm việc.'],
zh: ['触控板','滑动移动指针 · 轻点为左键点击','左键','右键','双击','拖动','向上滚动','向下滚动','键盘','放大','缩小','缩放 1:1','帮助','发送','输入或粘贴文本后点击发送…','全选','撤销','关闭','Live 画面操作指南',
 '左键：在触控板上滑动手指，把指针移到目标位置，然后轻点触控板（或按“左键”按钮）。',
 '右键：把指针移到需要打开菜单的项目上，然后按“右键”按钮。',
 '输入：点击网页中的输入框，打开键盘 ⌨，输入或粘贴文字后点击“发送”。Enter、Tab、退格键在按键行中。',
 '缩放与滚动：＋/－ 缩放，▲/▼ 滚动页面。拖动：先打开“拖动”，再在触控板上滑动。',
 '下一步','完成','跳过','为避免误触，Live 画面上的直接触摸已关闭——请使用触控板。','智能体工作时，Live 工具已锁定。'],
es: ['Panel táctil','Desliza para mover el puntero · toca para clic izquierdo','Clic izquierdo','Clic derecho','Doble clic','Arrastrar','Subir','Bajar','Teclado','Acercar','Alejar','Zoom 1:1','Ayuda','Enviar','Escribe o pega texto y pulsa Enviar…','Seleccionar todo','Deshacer','Cerrar','Cómo usar la pantalla Live',
 'Clic izquierdo: desliza el dedo por el panel táctil para llevar el puntero al lugar deseado y luego toca el panel (o pulsa el botón Clic izquierdo).',
 'Clic derecho: coloca el puntero sobre el elemento y pulsa el botón Clic derecho para abrir su menú.',
 'Escribir: toca un campo de la página, abre el Teclado ⌨, escribe o pega el texto y pulsa Enviar. Enter, Tab y Retroceso están en la fila de teclas.',
 'Zoom y desplazamiento: ＋/－ para acercar o alejar, ▲/▼ para desplazar la página. Arrastrar: activa Arrastrar y desliza por el panel.',
 'Siguiente','Listo','Omitir','El tacto directo sobre la pantalla Live está desactivado para evitar toques accidentales: usa el panel táctil.','Las herramientas Live se bloquean mientras el agente trabaja.'],
fr: ['Pavé tactile','Glissez pour déplacer le pointeur · touchez pour un clic gauche','Clic gauche','Clic droit','Double-clic','Glisser','Défiler vers le haut','Défiler vers le bas','Clavier','Zoom avant','Zoom arrière','Zoom 1:1','Aide','Envoyer','Saisissez ou collez du texte puis touchez Envoyer…','Tout sélectionner','Annuler','Fermer','Utiliser l’écran Live',
 'Clic gauche : glissez le doigt sur le pavé tactile pour placer le pointeur, puis touchez le pavé (ou appuyez sur Clic gauche).',
 'Clic droit : placez le pointeur sur l’élément puis appuyez sur Clic droit pour ouvrir son menu.',
 'Saisie : touchez un champ de la page, ouvrez le Clavier ⌨, saisissez ou collez le texte puis appuyez sur Envoyer. Enter, Tab et Retour arrière sont sur la rangée de touches.',
 'Zoom et défilement : ＋/－ pour zoomer, ▲/▼ pour faire défiler. Glisser : activez Glisser puis déplacez le doigt sur le pavé.',
 'Suivant','Terminé','Passer','Le toucher direct sur l’écran Live est désactivé pour éviter les faux clics — utilisez le pavé tactile.','Les outils Live sont verrouillés pendant que l’agent travaille.'],
pt: ['Touchpad','Deslize para mover o ponteiro · toque para clique esquerdo','Clique esquerdo','Clique direito','Clique duplo','Arrastar','Rolar para cima','Rolar para baixo','Teclado','Ampliar','Reduzir','Zoom 1:1','Ajuda','Enviar','Digite ou cole o texto e toque em Enviar…','Selecionar tudo','Desfazer','Fechar','Como usar a tela Live',
 'Clique esquerdo: deslize o dedo no touchpad para levar o ponteiro ao local desejado e depois toque no touchpad (ou no botão Clique esquerdo).',
 'Clique direito: posicione o ponteiro sobre o item e toque em Clique direito para abrir o menu.',
 'Digitar: toque em um campo da página, abra o Teclado ⌨, digite ou cole o texto e toque em Enviar. Enter, Tab e Backspace estão na linha de teclas.',
 'Zoom e rolagem: ＋/－ para ampliar ou reduzir, ▲/▼ para rolar a página. Arrastar: ative Arrastar e deslize no touchpad.',
 'Próximo','Concluir','Pular','O toque direto na tela Live está desativado para evitar cliques acidentais — use o touchpad.','As ferramentas Live ficam bloqueadas enquanto o agente trabalha.'],
hi: ['टचपैड','पॉइंटर हिलाने के लिए फिसलाएँ · बायाँ क्लिक करने के लिए टैप करें','बायाँ क्लिक','दायाँ क्लिक','डबल क्लिक','खींचें','ऊपर स्क्रॉल','नीचे स्क्रॉल','कीबोर्ड','ज़ूम इन','ज़ूम आउट','ज़ूम 1:1','मदद','भेजें','टेक्स्ट लिखें या पेस्ट करें, फिर भेजें दबाएँ…','सब चुनें','पूर्ववत','बंद करें','Live स्क्रीन पर कैसे काम करें',
 'बायाँ क्लिक: टचपैड पर उँगली फिसलाकर पॉइंटर को सही जगह ले जाएँ, फिर टचपैड पर टैप करें (या ‘बायाँ क्लिक’ बटन दबाएँ)।',
 'दायाँ क्लिक: पॉइंटर को आइटम पर रखें और मेन्यू खोलने के लिए ‘दायाँ क्लिक’ दबाएँ।',
 'टाइप करना: पेज के किसी इनपुट बॉक्स पर टैप करें, कीबोर्ड ⌨ खोलें, टेक्स्ट लिखें या पेस्ट करें और ‘भेजें’ दबाएँ। Enter, Tab, Backspace कुंजी पंक्ति में हैं।',
 'ज़ूम और स्क्रॉल: ＋/－ से ज़ूम, ▲/▼ से पेज स्क्रॉल। खींचना: ‘खींचें’ चालू करें और टचपैड पर फिसलाएँ।',
 'अगला','पूरा हुआ','छोड़ें','गलत टैप से बचने के लिए Live स्क्रीन पर सीधा स्पर्श बंद है — टचपैड का उपयोग करें।','एजेंट के काम करते समय Live टूल लॉक रहते हैं।'],
ar: ['لوحة اللمس','مرّر لتحريك المؤشر · انقر للنقر بالزر الأيسر','نقر أيسر','نقر أيمن','نقر مزدوج','سحب','تمرير لأعلى','تمرير لأسفل','لوحة المفاتيح','تكبير','تصغير','تكبير 1:1','مساعدة','إرسال','اكتب أو الصق النص ثم اضغط إرسال…','تحديد الكل','تراجع','إغلاق','كيفية التحكم في شاشة Live',
 'النقر الأيسر: مرّر إصبعك على لوحة اللمس لتحريك المؤشر إلى الموضع المطلوب، ثم انقر على اللوحة (أو اضغط زر «نقر أيسر»).',
 'النقر الأيمن: ضع المؤشر على العنصر ثم اضغط «نقر أيمن» لفتح قائمته.',
 'الكتابة: انقر على حقل في الصفحة، افتح لوحة المفاتيح ⌨، اكتب أو الصق النص ثم اضغط «إرسال». مفاتيح Enter وTab وBackspace في صف المفاتيح.',
 'التكبير والتمرير: ＋/－ للتكبير والتصغير، ▲/▼ لتمرير الصفحة. السحب: فعّل «سحب» ثم مرّر على لوحة اللمس.',
 'التالي','تم','تخطي','تم تعطيل اللمس المباشر على شاشة Live لتجنب النقرات الخاطئة — استخدم لوحة اللمس.','أدوات Live مقفلة أثناء عمل الوكيل.']
};
const KEYS = ['lt_pad','lt_padHint','lt_left','lt_right','lt_double','lt_drag','lt_scrollUp','lt_scrollDown','lt_keyboard','lt_zoomIn','lt_zoomOut','lt_zoomReset','lt_help','lt_send','lt_typePlaceholder','lt_selectAll','lt_undo','lt_close','lt_tourTitle','lt_tour1','lt_tour2','lt_tour3','lt_tour4','lt_next','lt_done','lt_skip','lt_touchNote','lt_locked'];
for (const l of Object.keys(P)) if (P[l].length !== KEYS.length) throw new Error('count mismatch ' + l + ' ' + P[l].length + '/' + KEYS.length);

const f = path.join(root, 'public/i18n.js');
let src = fs.readFileSync(f, 'utf8');
const a = src.indexOf('const STR = ');
const b = src.indexOf('};\n\n  const SUPPORTED');
const crlf = src.includes('\r\n');
if (crlf) src = src.replace(/\r\n/g, '\n');
const a2 = src.indexOf('const STR = ');
const b2 = src.indexOf('};\n\n  const SUPPORTED');
if (a2 < 0 || b2 < 0) throw new Error('STR block not found');
const STR = JSON.parse(src.slice(a2 + 'const STR = '.length, b2 + 1));
for (const l of Object.keys(P)) {
  KEYS.forEach((k, i) => { STR[l][k] = P[l][i]; });
  fs.writeFileSync(path.join(root, 'public/locales', l + '.json'), JSON.stringify(STR[l], null, 2) + '\n');
}
const block = JSON.stringify(STR, null, 2).split('\n').map((x, i) => (i === 0 ? x : '  ' + x)).join('\n');
src = src.slice(0, a2) + 'const STR = ' + block + src.slice(b2 + 1);
src = src.replace('Full strings for: en, vi, zh, es, fr, pt, hi, ar', 'Full strings for: en, vi, zh, es, fr, pt, hi, ar (incl. Live tools, v11.2.0)');
fs.writeFileSync(f, crlf ? src.replace(/\n/g, '\r\n') : src);
console.log('ok', Object.keys(STR.en).length, 'keys per language');
