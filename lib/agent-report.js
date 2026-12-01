'use strict';
const fs = require('fs');
const path = require('path');
const agentEvidence = require('./agent-evidence');
const agentLinks = require('./agent-links');
function clip(s,n){s=String(s||'');return s.length<=n?s:s.slice(0,n)+'…';}
function uniq(arr){const out=[],seen=new Set();for(const x of arr||[]){const k=String(x||'').trim();if(k&&!seen.has(k)){seen.add(k);out.push(k);}}return out;}
function extractUrls(text){return agentLinks.extractUrls(text);}
function isMediaUrl(u){return /\.(png|jpe?g|gif|webp|svg|mp4|webm|m3u8|mp3|ogg)(\?|$)/i.test(u)||/youtube\.com\/watch|youtu\.be\/|vimeo\.com\//i.test(u);}
function domain(url){try{return new URL(url).hostname.replace(/^www\./,'');}catch(_){return '';}}
const REPORT_TEXT = {
  en:{title:'Browser Agent report',summary:'Result summary',coverage:'Research coverage',found:'Found',opened:'Opened',verified:'Verified',hosts:'Independent hosts',target:'Target',findings:'Evidence-backed findings',collected:'collected',steps:'Steps taken',sources:'Evidence ledger sources',media:'Media',scope:'Scope & limitations',ledger:'Ledger evidence entries',read:'opened/read evidence pages',serp:'Search results (SERP) are candidates, not evidence for factual claims.',errors:'Technical errors/limitations',noEvidence:'No opened-page evidence was recorded; search snippets should not be treated as verified facts.',time:'Collection time',links:'Links are listed only when present in this task’s evidence ledger.',unverified:'[unverified citation]',linkOmitted:'[link omitted: not in task evidence ledger]',notVerified:'⚠ Not independently verified.',evidence:'Collected evidence',titleFile:'Browser Agent Report'},
  vi:{title:'Báo cáo Browser Agent',summary:'Tóm tắt kết quả',coverage:'Độ phủ nghiên cứu',found:'Tìm thấy',opened:'Đã mở',verified:'Đã xác minh',hosts:'Host độc lập',target:'Mục tiêu',findings:'Phát hiện có bằng chứng',collected:'thu thập',steps:'Các bước đã thực hiện',sources:'Nguồn có trong sổ bằng chứng',media:'Ảnh / media',scope:'Phạm vi & hạn chế',ledger:'Số bằng chứng trong sổ',read:'trang đã đọc/ghi nhận',serp:'Kết quả tìm kiếm (SERP) chỉ là ứng viên, không được coi là bằng chứng nội dung.',errors:'Lỗi/hạn chế kỹ thuật',noEvidence:'Chưa có bằng chứng từ trang đã mở; không nên xem các đoạn trích tìm kiếm là dữ kiện đã xác minh.',time:'Thời điểm thu thập',links:'Báo cáo chỉ liệt kê liên kết lấy từ sổ bằng chứng của nhiệm vụ này.',unverified:'[trích dẫn chưa xác minh]',linkOmitted:'[đã bỏ liên kết chưa có trong sổ bằng chứng]',notVerified:'⚠ Chưa xác minh độc lập.',evidence:'Bằng chứng đã thu thập',titleFile:'Báo cáo Browser Agent'},
  zh:{title:'浏览器代理报告',summary:'结果摘要',coverage:'研究覆盖范围',found:'发现',opened:'已打开',verified:'已验证',hosts:'独立主机',target:'目标',findings:'有证据支持的发现',collected:'已收集',steps:'执行步骤',sources:'证据来源',media:'媒体',scope:'范围与限制',ledger:'证据记录数',read:'已打开/读取的证据页面',serp:'搜索结果仅为候选项，不能作为事实证据。',errors:'技术错误/限制',noEvidence:'没有记录已打开页面的证据；搜索摘要不应视为已验证事实。',time:'收集时间',links:'仅列出本任务证据记录中的链接。',unverified:'[未验证的引用]',linkOmitted:'[已省略证据记录之外的链接]',notVerified:'⚠ 未独立验证。',evidence:'已收集的证据',titleFile:'浏览器代理报告'},
  es:{title:'Informe de Browser Agent',summary:'Resumen de resultados',coverage:'Cobertura de investigación',found:'Encontrados',opened:'Abiertos',verified:'Verificados',hosts:'Dominios independientes',target:'Objetivo',findings:'Hallazgos respaldados por evidencia',collected:'recopilado',steps:'Pasos realizados',sources:'Fuentes del registro de evidencia',media:'Multimedia',scope:'Alcance y limitaciones',ledger:'Entradas de evidencia',read:'páginas de evidencia abiertas/leídas',serp:'Los resultados de búsqueda son candidatos, no pruebas de afirmaciones factuales.',errors:'Errores/limitaciones técnicas',noEvidence:'No se registró evidencia de páginas abiertas; los fragmentos de búsqueda no son hechos verificados.',time:'Hora de recopilación',links:'Solo se enumeran enlaces presentes en el registro de evidencia de esta tarea.',unverified:'[cita no verificada]',linkOmitted:'[enlace omitido: no está en el registro de evidencia]',notVerified:'⚠ No verificado de forma independiente.',evidence:'Evidencia recopilada',titleFile:'Informe de Browser Agent'},
  fr:{title:'Rapport Browser Agent',summary:'Résumé des résultats',coverage:'Couverture de recherche',found:'Trouvés',opened:'Ouverts',verified:'Vérifiés',hosts:'Hôtes indépendants',target:'Objectif',findings:'Constats étayés par des preuves',collected:'collecté',steps:'Étapes effectuées',sources:'Sources du registre de preuves',media:'Médias',scope:'Portée et limites',ledger:'Entrées du registre',read:'pages de preuve ouvertes/lues',serp:'Les résultats de recherche sont des candidats, pas des preuves factuelles.',errors:'Erreurs/limites techniques',noEvidence:'Aucune preuve de page ouverte n’a été enregistrée ; les extraits de recherche ne sont pas des faits vérifiés.',time:'Heure de collecte',links:'Seuls les liens présents dans le registre de preuves de cette tâche sont listés.',unverified:'[citation non vérifiée]',linkOmitted:'[lien omis : absent du registre de preuves]',notVerified:'⚠ Non vérifié indépendamment.',evidence:'Preuves collectées',titleFile:'Rapport Browser Agent'},
  pt:{title:'Relatório do Browser Agent',summary:'Resumo dos resultados',coverage:'Cobertura da pesquisa',found:'Encontrados',opened:'Abertos',verified:'Verificados',hosts:'Hosts independentes',target:'Meta',findings:'Descobertas com evidências',collected:'coletado',steps:'Etapas realizadas',sources:'Fontes do registro de evidências',media:'Mídia',scope:'Escopo e limitações',ledger:'Registros de evidência',read:'páginas de evidência abertas/lidas',serp:'Resultados de busca são candidatos, não evidências de fatos.',errors:'Erros/limitações técnicas',noEvidence:'Nenhuma evidência de página aberta foi registrada; trechos de busca não são fatos verificados.',time:'Horário da coleta',links:'Somente links presentes no registro de evidências desta tarefa são listados.',unverified:'[citação não verificada]',linkOmitted:'[link omitido: fora do registro de evidências]',notVerified:'⚠ Não verificado independentemente.',evidence:'Evidências coletadas',titleFile:'Relatório do Browser Agent'},
  id:{title:'Laporan Browser Agent',summary:'Ringkasan hasil',coverage:'Cakupan riset',found:'Ditemukan',opened:'Dibuka',verified:'Terverifikasi',hosts:'Host independen',target:'Target',findings:'Temuan berbukti',collected:'dikumpulkan',steps:'Langkah yang dilakukan',sources:'Sumber dalam catatan bukti',media:'Media',scope:'Cakupan & batasan',ledger:'Entri bukti',read:'halaman bukti yang dibuka/dibaca',serp:'Hasil pencarian adalah kandidat, bukan bukti fakta.',errors:'Kesalahan/keterbatasan teknis',noEvidence:'Tidak ada bukti halaman yang dibuka; cuplikan pencarian bukan fakta terverifikasi.',time:'Waktu pengumpulan',links:'Hanya tautan dalam catatan bukti tugas ini yang dicantumkan.',unverified:'[kutipan belum diverifikasi]',linkOmitted:'[tautan dihapus: tidak ada dalam catatan bukti]',notVerified:'⚠ Belum diverifikasi secara independen.',evidence:'Bukti yang dikumpulkan',titleFile:'Laporan Browser Agent'},
  ko:{title:'브라우저 에이전트 보고서',summary:'결과 요약',coverage:'조사 범위',found:'발견',opened:'열람',verified:'검증',hosts:'독립 호스트',target:'목표',findings:'근거가 있는 발견',collected:'수집됨',steps:'수행 단계',sources:'증거 원장 출처',media:'미디어',scope:'범위 및 제한',ledger:'증거 항목',read:'열람/읽은 증거 페이지',serp:'검색 결과는 후보일 뿐 사실의 증거가 아닙니다.',errors:'기술 오류/제한',noEvidence:'열람한 페이지의 증거가 기록되지 않았습니다. 검색 스니펫은 검증된 사실이 아닙니다.',time:'수집 시간',links:'이 작업의 증거 원장에 있는 링크만 표시합니다.',unverified:'[검증되지 않은 인용]',linkOmitted:'[증거 원장에 없는 링크 생략]',notVerified:'⚠ 독립적으로 검증되지 않았습니다.',evidence:'수집된 증거',titleFile:'브라우저 에이전트 보고서'},
  ja:{title:'Browser Agent レポート',summary:'結果の概要',coverage:'調査範囲',found:'発見',opened:'閲覧',verified:'検証済み',hosts:'独立ホスト',target:'目標',findings:'証拠に基づく発見',collected:'収集',steps:'実行した手順',sources:'証拠台帳の情報源',media:'メディア',scope:'範囲と制限',ledger:'証拠台帳の項目',read:'閲覧・読み取り済みの証拠ページ',serp:'検索結果は候補であり、事実の証拠ではありません。',errors:'技術的なエラー／制限',noEvidence:'閲覧ページの証拠は記録されていません。検索スニペットを検証済みの事実として扱わないでください。',time:'収集時刻',links:'このタスクの証拠台帳にあるリンクのみを掲載します。',unverified:'[未検証の引用]',linkOmitted:'[証拠台帳にないリンクを省略]',notVerified:'⚠ 独立した検証は未実施です。',evidence:'収集した証拠',titleFile:'Browser Agent レポート'},
  th:{title:'รายงาน Browser Agent',summary:'สรุปผลลัพธ์',coverage:'ขอบเขตการวิจัย',found:'พบ',opened:'เปิดแล้ว',verified:'ตรวจสอบแล้ว',hosts:'โฮสต์อิสระ',target:'เป้าหมาย',findings:'ข้อค้นพบที่มีหลักฐาน',collected:'รวบรวม',steps:'ขั้นตอนที่ดำเนินการ',sources:'แหล่งข้อมูลในบัญชีหลักฐาน',media:'สื่อ',scope:'ขอบเขตและข้อจำกัด',ledger:'รายการหลักฐาน',read:'หน้าเว็บหลักฐานที่เปิด/อ่าน',serp:'ผลการค้นหาเป็นเพียงตัวเลือก ไม่ใช่หลักฐานของข้อเท็จจริง',errors:'ข้อผิดพลาด/ข้อจำกัดทางเทคนิค',noEvidence:'ไม่มีการบันทึกหลักฐานจากหน้าเว็บที่เปิด และไม่ควรถือว่าข้อความตัวอย่างจากการค้นหาเป็นข้อเท็จจริงที่ยืนยันแล้ว',time:'เวลาที่รวบรวม',links:'แสดงเฉพาะลิงก์ที่อยู่ในบัญชีหลักฐานของงานนี้',unverified:'[การอ้างอิงที่ยังไม่ยืนยัน]',linkOmitted:'[ละเว้นลิงก์ที่ไม่มีในบัญชีหลักฐาน]',notVerified:'⚠ ยังไม่ได้ตรวจสอบอย่างอิสระ',evidence:'หลักฐานที่รวบรวม',titleFile:'รายงาน Browser Agent'},
  bn:{title:'Browser Agent প্রতিবেদন',summary:'ফলাফলের সারাংশ',coverage:'গবেষণার পরিধি',found:'পাওয়া গেছে',opened:'খোলা হয়েছে',verified:'যাচাই হয়েছে',hosts:'স্বতন্ত্র হোস্ট',target:'লক্ষ্য',findings:'প্রমাণসমর্থিত তথ্য',collected:'সংগ্রহ',steps:'সম্পন্ন ধাপ',sources:'প্রমাণ তালিকার উৎস',media:'মিডিয়া',scope:'পরিধি ও সীমাবদ্ধতা',ledger:'প্রমাণের এন্ট্রি',read:'খোলা/পড়া প্রমাণের পৃষ্ঠা',serp:'অনুসন্ধান ফলাফল সম্ভাব্য উৎস, তথ্যের প্রমাণ নয়।',errors:'প্রযুক্তিগত ত্রুটি/সীমাবদ্ধতা',noEvidence:'খোলা পৃষ্ঠার কোনো প্রমাণ নথিভুক্ত হয়নি; অনুসন্ধানের স্নিপেট যাচাইকৃত তথ্য নয়।',time:'সংগ্রহের সময়',links:'শুধু এই কাজের প্রমাণ তালিকায় থাকা লিংক দেখানো হয়েছে।',unverified:'[যাচাই না করা উদ্ধৃতি]',linkOmitted:'[প্রমাণ তালিকায় নেই এমন লিংক বাদ]',notVerified:'⚠ স্বাধীনভাবে যাচাই করা হয়নি।',evidence:'সংগৃহীত প্রমাণ',titleFile:'Browser Agent প্রতিবেদন'},
  fil:{title:'Ulat ng Browser Agent',summary:'Buod ng resulta',coverage:'Saklaw ng pananaliksik',found:'Natagpuan',opened:'Binuksan',verified:'Na-verify',hosts:'Mga independiyenteng host',target:'Target',findings:'Mga natuklasang may ebidensya',collected:'nakolekta',steps:'Mga hakbang na ginawa',sources:'Mga source sa talaan ng ebidensya',media:'Media',scope:'Saklaw at mga limitasyon',ledger:'Mga entry ng ebidensya',read:'mga pahinang binuksan/binasa',serp:'Mga kandidato ang resulta ng paghahanap, hindi patunay ng mga pahayag.',errors:'Mga teknikal na error/limitasyon',noEvidence:'Walang naitalang ebidensya mula sa binuksang pahina; hindi beripikadong katotohanan ang mga snippet.',time:'Oras ng pagkolekta',links:'Mga link lamang mula sa talaan ng ebidensya ng gawaing ito ang nakalista.',unverified:'[hindi beripikadong sipi]',linkOmitted:'[inalis ang link: wala sa talaan ng ebidensya]',notVerified:'⚠ Hindi pa independiyenteng nabe-verify.',evidence:'Nakolektang ebidensya',titleFile:'Ulat ng Browser Agent'},
  ru:{title:'Отчёт Browser Agent',summary:'Итоги',coverage:'Охват исследования',found:'Найдено',opened:'Открыто',verified:'Проверено',hosts:'Независимые хосты',target:'Цель',findings:'Выводы с подтверждениями',collected:'собрано',steps:'Выполненные шаги',sources:'Источники из реестра доказательств',media:'Медиа',scope:'Объём и ограничения',ledger:'Записи доказательств',read:'открытые/прочитанные страницы',serp:'Результаты поиска — кандидаты, а не доказательства фактов.',errors:'Технические ошибки/ограничения',noEvidence:'Доказательства с открытых страниц не записаны; поисковые фрагменты не являются проверенными фактами.',time:'Время сбора',links:'Указаны только ссылки из реестра доказательств этой задачи.',unverified:'[непроверенная ссылка]',linkOmitted:'[ссылка удалена: отсутствует в реестре доказательств]',notVerified:'⚠ Независимая проверка не выполнена.',evidence:'Собранные доказательства',titleFile:'Отчёт Browser Agent'},
  de:{title:'Browser-Agent-Bericht',summary:'Ergebnisübersicht',coverage:'Rechercheabdeckung',found:'Gefunden',opened:'Geöffnet',verified:'Verifiziert',hosts:'Unabhängige Hosts',target:'Ziel',findings:'Belegte Erkenntnisse',collected:'gesammelt',steps:'Durchgeführte Schritte',sources:'Quellen im Evidenzprotokoll',media:'Medien',scope:'Umfang und Einschränkungen',ledger:'Evidenzeinträge',read:'geöffnete/gelesene Belegseiten',serp:'Suchergebnisse sind Kandidaten, keine Belege für Tatsachen.',errors:'Technische Fehler/Einschränkungen',noEvidence:'Es wurden keine Belege geöffneter Seiten erfasst; Suchausschnitte sind keine verifizierten Fakten.',time:'Erfassungszeit',links:'Aufgeführt werden nur Links aus dem Evidenzprotokoll dieser Aufgabe.',unverified:'[nicht verifizierter Verweis]',linkOmitted:'[Link ausgelassen: nicht im Evidenzprotokoll]',notVerified:'⚠ Nicht unabhängig verifiziert.',evidence:'Gesammelte Belege',titleFile:'Browser-Agent-Bericht'},
  hi:{title:'Browser Agent रिपोर्ट',summary:'परिणाम सारांश',coverage:'अनुसंधान कवरेज',found:'मिले',opened:'खोले गए',verified:'सत्यापित',hosts:'स्वतंत्र होस्ट',target:'लक्ष्य',findings:'साक्ष्य-समर्थित निष्कर्ष',collected:'एकत्रित',steps:'किए गए चरण',sources:'साक्ष्य रजिस्टर के स्रोत',media:'मीडिया',scope:'दायरा और सीमाएँ',ledger:'साक्ष्य प्रविष्टियाँ',read:'खोले/पढ़े गए साक्ष्य पृष्ठ',serp:'खोज परिणाम संभावित स्रोत हैं, तथ्यात्मक दावों का प्रमाण नहीं।',errors:'तकनीकी त्रुटियाँ/सीमाएँ',noEvidence:'खोले गए पृष्ठों का कोई साक्ष्य दर्ज नहीं हुआ; खोज स्निपेट सत्यापित तथ्य नहीं हैं।',time:'संग्रह समय',links:'केवल इस कार्य के साक्ष्य रजिस्टर में मौजूद लिंक सूचीबद्ध हैं।',unverified:'[असत्यापित उद्धरण]',linkOmitted:'[लिंक हटाया गया: साक्ष्य रजिस्टर में मौजूद नहीं]',notVerified:'⚠ स्वतंत्र रूप से सत्यापित नहीं।',evidence:'एकत्रित साक्ष्य',titleFile:'Browser Agent रिपोर्ट'},
  ar:{title:'تقرير Browser Agent',summary:'ملخص النتائج',coverage:'نطاق البحث',found:'تم العثور على',opened:'تم فتح',verified:'تم التحقق',hosts:'مضيفون مستقلون',target:'الهدف',findings:'نتائج مدعومة بالأدلة',collected:'تم جمعها',steps:'الخطوات المنفذة',sources:'مصادر سجل الأدلة',media:'الوسائط',scope:'النطاق والقيود',ledger:'مدخلات سجل الأدلة',read:'صفحات الأدلة المفتوحة/المقروءة',serp:'نتائج البحث مرشحة وليست دليلاً على الادعاءات الواقعية.',errors:'الأخطاء/القيود التقنية',noEvidence:'لم يتم تسجيل أدلة من صفحات مفتوحة؛ مقتطفات البحث ليست حقائق مؤكدة.',time:'وقت الجمع',links:'تُدرج الروابط الموجودة في سجل أدلة هذه المهمة فقط.',unverified:'[استشهاد غير متحقق منه]',linkOmitted:'[تم حذف الرابط: غير موجود في سجل الأدلة]',notVerified:'⚠ لم يتم التحقق بشكل مستقل.',evidence:'الأدلة التي تم جمعها',titleFile:'تقرير Browser Agent'},
  tr:{title:'Browser Agent Raporu',summary:'Sonuç özeti',coverage:'Araştırma kapsamı',found:'Bulunan',opened:'Açılan',verified:'Doğrulanan',hosts:'Bağımsız sunucular',target:'Hedef',findings:'Kanıtlarla desteklenen bulgular',collected:'toplandı',steps:'Yapılan adımlar',sources:'Kanıt kayıt defteri kaynakları',media:'Medya',scope:'Kapsam ve sınırlamalar',ledger:'Kanıt kayıtları',read:'açılan/okunan kanıt sayfaları',serp:'Arama sonuçları adaydır; olgusal iddiaların kanıtı değildir.',errors:'Teknik hatalar/sınırlamalar',noEvidence:'Açılan sayfalardan kanıt kaydedilmedi; arama parçaları doğrulanmış gerçekler değildir.',time:'Toplama zamanı',links:'Yalnızca bu görevin kanıt kayıt defterindeki bağlantılar listelenir.',unverified:'[doğrulanmamış atıf]',linkOmitted:'[bağlantı çıkarıldı: kanıt kayıt defterinde yok]',notVerified:'⚠ Bağımsız olarak doğrulanmadı.',evidence:'Toplanan kanıtlar',titleFile:'Browser Agent Raporu'}
};
function reportText(lang,key){const code=String(lang||'en').split('-')[0];return (REPORT_TEXT[code]&&REPORT_TEXT[code][key])||(REPORT_TEXT.en[key]||key);}

function buildAgentReport(task){
  const lang=String(task.lang||'en').split('-')[0], vi=lang==='vi', tx=(key)=>reportText(lang,key), wm=task.workMemory||{}, history=Array.isArray(task.history)?task.history:[];
  const summaryRaw=String(task.message||task.lastDoneSummary||tx('summary')).trim();
  const ledger=agentEvidence.loadLedger(task.id).filter(e=>e&&e.url&&e.kind!=='serp'&&agentLinks.canonicalizeUrl(e.url)&&!['captcha','search_results','redirector','invalid'].includes(agentLinks.classifyUrl(e.url)));
  const findings=ledger.filter(e=>e.kind!=='serp').map(e=>({id:e.id,title:e.title||domain(e.url),url:agentLinks.canonicalizeUrl(e.url),snippet:String(e.snippet||'').trim(),publishedAt:e.publishedAt||null,kind:e.kind||'page',source:e.source||domain(e.url)}));
  const stepLines=history.map((h,i)=>{const a=h.action||{};let action=typeof a==='string'?a:(a.type||'');if(a.url)action+=' '+a.url;if(a.query)action+=' q='+a.query;return {n:h.step||h.n||i+1,action:action||h.text||'step',url:h.url||(a.url||''),ok:h.ok,thought:h.thought||h.text||''};}).filter(x=>x.action||x.url);
  // Sources are ledger-backed only. Free text/LLM-authored URLs never become report references.
  const refs=uniq(ledger.map(e=>agentLinks.canonicalizeUrl(e.url))).filter(u=>!['captcha','search_results','redirector','invalid'].includes(agentLinks.classifyUrl(u)));
  const media=refs.filter(isMediaUrl), sources=refs.filter(u=>!isMediaUrl(u));
  const errors=Array.isArray(task.errors)?task.errors:[];
  const sourceStatus=task.sourcesStatus||{};
  const lines=['# '+tx('title'),'','## '+tx('summary'),summaryRaw,''];
  try{const cov=agentEvidence.researchCoverage(task.id,{target:task.researchTarget});if(cov){lines.push('## '+tx('coverage'));lines.push(tx('found')+': '+cov.found+' · '+tx('opened')+': '+cov.opened+' · '+tx('verified')+': '+cov.verified+' · '+tx('hosts')+': '+cov.independentHosts+(cov.target!=null?(' · '+tx('target')+': '+cov.target+' ('+(cov.targetMet?'met':'not met')+')'):''));if(cov.limitations)lines.push('*'+(cov.limitations)+'*');lines.push('');}}catch(_){}
  if(findings.length){lines.push('## '+tx('findings'));findings.slice(0,80).forEach((f,i)=>{const time=f.publishedAt?(' · '+f.publishedAt):(' · '+tx('collected')+' '+new Date().toISOString());lines.push(`${i+1}. ${clip(f.snippet||f.title,500)} — [${f.title||f.source} · ${f.source}]( ${f.url} ) [${f.id}]${time}`.replace(/\]\(\s+/g,'](').replace(/\s+\)/g,')'));});lines.push('');}
  if(stepLines.length){lines.push('## '+tx('steps'));stepLines.slice(-40).forEach(s=>lines.push(`${s.n}. ${s.action}${s.url?' — '+s.url:''}`));lines.push('');}
  if(sources.length){lines.push('## '+tx('sources'));sources.slice(0,60).forEach((u,i)=>{const e=ledger.find(x=>agentLinks.canonicalizeUrl(x.url)===u);lines.push(`${i+1}. [${(e&&e.title)||domain(u)} · ${domain(u)}](${u})${e&&e.publishedAt?' · '+e.publishedAt:''} · [${e&&e.id||'E?'}]`);});lines.push('');}
  if(media.length){lines.push('## '+tx('media'));media.slice(0,30).forEach((u,i)=>lines.push(`${i+1}. ${u}`));lines.push('');}
  lines.push('## '+tx('scope'));
  lines.push(`${tx('ledger')}: ${ledger.length}; ${tx('read')}: ${findings.length}. ${tx('serp')}`);
  const statusEntries=Object.entries(sourceStatus); if(statusEntries.length) statusEntries.forEach(([host,v])=>lines.push(`- ${host}: ${v.status||'unknown'}${v.reason?' — '+v.reason:''}`));
  if(errors.length){lines.push(tx('errors')+':');errors.slice(-20).forEach(e=>lines.push(`- ${clip(e.message||e.reason||'Unknown error',240)}`));}
  if(!findings.length) lines.push(tx('noEvidence'));
  lines.push('',`## ${tx('time')}`,`${new Date().toISOString()} (UTC)`,'',tx('links'));
  return {partial:!!task.partial,markdown:lines.join('\n'),summary:summaryRaw,findings:findings.slice(0,80),steps:stepLines.slice(-40),links:sources.slice(0,60),media:media.slice(0,30),visited:sources.slice(0,40),linkChecks:sources.map(url=>({url,status:'opened_in_task_ledger',checkedAt:(ledger.find(e=>agentLinks.canonicalizeUrl(e.url)===url)||{}).fetchedAt||null})),task:clip(task.task||'',2000),errors:errors.slice(-20),evidenceCount:ledger.length,generatedAt:new Date().toISOString()};
}
function groundSummary(task, raw) {
  let msg = String(raw || '').trim();
  // Strip HTML attribute leakage from double-encoded links
  msg = msg.replace(/\s*target="_blank"\s*rel="noopener noreferrer">/gi, ' ');
  msg = msg.replace(/<\/?a\b[^>]*>/gi, '');
  const ledger = agentEvidence.loadLedger(task.id).filter(e => e && e.url && e.kind !== 'serp' && !['captcha','search_results','redirector','invalid'].includes(agentLinks.classifyUrl(e.url)));
  const byId = new Map(ledger.map(e => [String(e.id), e]));
  const allowed = new Set(ledger.map(e => agentLinks.canonicalizeUrl(e.url)).filter(Boolean));
  const allowedHosts = new Set([...allowed].map(domain).filter(Boolean));
  for (const url of agentLinks.extractUrls(msg)) {
    const can = agentLinks.canonicalizeUrl(url);
    if (!allowed.has(can)) {
      const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      msg = msg.replace(new RegExp(escaped, 'g'), reportText(task.lang,'linkOmitted'));
    }
  }
  msg = msg.replace(/\[(E\d+)\]/g, (full, id) => {
    const e = byId.get(id); if (!e) return reportText(task.lang,'unverified');
    const url = agentLinks.canonicalizeUrl(e.url);
    return '[' + clip(e.title || e.source || domain(url), 100) + ' · ' + domain(url) + '](' + url + ') [' + id + ']';
  });
  const hasEvidence = ledger.length > 0;
  const lines = msg.split('\n').map(line => {
    const lt = line.trim();
    if (!lt || /^#{1,6}\s/.test(lt) || /^[-*_]{3,}$/.test(lt) || /^\|/.test(lt) || /^⚠/.test(lt) || /^---/.test(lt)) return line;
    if (/\[E\d+\]/i.test(lt)) return line;
    if (/\[[^\]]+\]\(https?:\/\/[^)]+\)/.test(lt) && [...allowed].some(u => lt.includes(u))) return line;
    if ([...allowedHosts].some(h => h && lt.toLowerCase().includes(h))) return line;
    if (!hasEvidence && (/^[-*]\s+/.test(lt) || /^\d+[.)]\s+/.test(lt)) && lt.length > 40) {
      if (/⚠/.test(lt)) return line;
      return line + ' '+reportText(task.lang,'notVerified');
    }
    return line;
  });
  return lines.join('\n');
}

function finalizeDoneMessage(task,summary){
  let msg=String(summary||task.message||'').trim();
  const report=buildAgentReport(Object.assign({},task,{message:msg,lastDoneSummary:msg}));
  if(msg.length<80||/^(done\.?|xong\.?|hoàn thành\.?|completed\.?)$/i.test(msg))msg=report.markdown;
  else {
    msg = groundSummary(task, msg);
    if(report.evidenceCount && !/\[E\d+\]/.test(msg)){
      msg=msg+'\n\n---\n\n'+'## '+reportText(task.lang,'evidence')+'\n'+report.findings.slice(0,30).map((f,i)=>`${i+1}. ${clip(f.snippet||f.title,500)} — [${f.title||f.source}](${f.url}) [${f.id}]`).join('\n');
    }
  }
  if(msg.length>120000)msg=msg.slice(0,120000)+'\n…';
  report.markdown = report.markdown || msg;
  // Auto-generate downloadable report files (.md + .html)
  try {
    const files = writeReportFiles(task, Object.assign({}, report, { markdown: report.markdown || msg }));
    if (files && files.ok) {
      report.files = { md: files.mdName, html: files.htmlName, baseName: files.baseName };
      if (task) task.reportFiles = report.files;
    }
  } catch (_) {}
  return {message:msg,report};
}
module.exports={buildAgentReport,finalizeDoneMessage,extractUrls,isMediaUrl,groundSummary,writeReportFiles,resolveReportFile,reportDir};

function reportDir() {
  const base = process.env.SOLOHOST_DATA_DIR || path.join(process.cwd(), 'data');
  const dir = path.join(base, 'agent-reports');
  try { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); } catch (_) {}
  return dir;
}

function safeFileSlug(s) {
  return String(s || 'report')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'report';
}

function markdownToSimpleHtml(md, title) {
  const esc = (s) => String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let body = esc(md);
  body = body
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^\- (.+)$/gm, '<li>$1</li>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>\n');
  // wrap consecutive li
  body = body.replace(/(?:<li>.*?<\/li>\s*)+/gs, (m) => '<ul>' + m + '</ul>');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + esc(title || 'Agent Report') + '</title>'
    + '<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:860px;margin:28px auto;padding:0 18px;line-height:1.55;color:#111}'
    + 'a{color:#1d4ed8;word-break:break-all}h1,h2,h3{margin:1.2em 0 .45em}ul{padding-left:1.3em}'
    + '.meta{color:#666;font-size:13px;margin-bottom:1.5em}hr{border:none;border-top:1px solid #e5e7eb;margin:1.5em 0}</style>'
    + '</head><body><p class="meta">SoloHost Browser Agent</p><p>' + body + '</p></body></html>';
}

/**
 * Persist markdown + HTML report files for a completed (or partial) agent task.
 * Returns { ok, mdPath, htmlPath, baseName, dir } or { ok:false, error }.
 */
function writeReportFiles(task, report) {
  try {
    const rep = report || (task && task.report) || buildAgentReport(task);
    const md = String(rep.markdown || '').trim();
    if (!md) return { ok: false, error: 'empty_report' };
    const dir = reportDir();
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const slug = safeFileSlug((task && (task.brief || task.task)) || task.id || 'task');
    const baseName = 'agent-report-' + safeFileSlug(task.id || 'x').slice(0, 24) + '-' + slug + '-' + ts;
    const mdPath = path.join(dir, baseName + '.md');
    const htmlPath = path.join(dir, baseName + '.html');
    const title = reportText(task && task.lang,'titleFile');
    const header = [
      '---',
      'taskId: ' + (task && task.id || ''),
      'generatedAt: ' + (rep.generatedAt || new Date().toISOString()),
      'status: ' + (task && task.status || ''),
      'partial: ' + !!(task && task.partial),
      '---',
      ''
    ].join('\n');
    fs.writeFileSync(mdPath, header + md + '\n', { mode: 0o600 });
    fs.writeFileSync(htmlPath, markdownToSimpleHtml(md, title), { mode: 0o600 });
    const files = {
      ok: true,
      baseName,
      dir,
      mdPath,
      htmlPath,
      mdName: baseName + '.md',
      htmlName: baseName + '.html',
      generatedAt: new Date().toISOString()
    };
    if (task) {
      task.reportFiles = {
        md: files.mdName,
        html: files.htmlName,
        baseName: files.baseName,
        generatedAt: files.generatedAt
      };
    }
    return files;
  } catch (e) {
    return { ok: false, error: String(e.message || e).slice(0, 200) };
  }
}

function resolveReportFile(taskId, format) {
  const dir = reportDir();
  const fmt = String(format || 'md').toLowerCase() === 'html' ? 'html' : 'md';
  const id = String(taskId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!id) return null;
  try {
    const idShort = id.slice(0, 12);
    const names = fs.readdirSync(dir).filter((n) => (n.includes(id) || n.includes(idShort)) && n.endsWith('.' + fmt));
    if (!names.length) return null;
    names.sort();
    const name = names[names.length - 1];
    const full = path.join(dir, name);
    return { path: full, name, format: fmt };
  } catch (_) {
    return null;
  }
}

