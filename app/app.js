{
const PAGE=new URL('.',location.href).href;
const $=i=>document.getElementById(i),DAY=864e5;
const h=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uniq=a=>[...new Set(a)],pl=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
/* ---------- fingerprints and the tamper-evident log (RFC 6962 tree) ---------- */
const K=[],H0=[];{let n=2,c=0;const f=x=>((x-Math.floor(x))*2**32)|0;while(c<64){let p=true;for(let i=2;i*i<=n;i++)if(n%i===0){p=false;break}if(p){if(c<8)H0.push(f(Math.sqrt(n)));K.push(f(Math.cbrt(n)));c++}n++}}
function sha(bytes){
  const l=bytes.length,b=new Uint8Array(((l+8>>6)+1)*64);b.set(bytes);b[l]=128;
  const v=new DataView(b.buffer);v.setUint32(b.length-4,l*8);
  const H=H0.slice(),w=new Int32Array(64),r=(x,n)=>x>>>n|x<<32-n;
  for(let o=0;o<b.length;o+=64){
    for(let i=0;i<16;i++)w[i]=v.getInt32(o+i*4);
    for(let i=16;i<64;i++){const a=w[i-15],e=w[i-2];w[i]=w[i-16]+(r(a,7)^r(a,18)^a>>>3)+w[i-7]+(r(e,17)^r(e,19)^e>>>10)|0}
    let[a,c,d,e,f,g,j,k]=H;
    for(let i=0;i<64;i++){const t=k+(r(f,6)^r(f,11)^r(f,25))+(f&g^~f&j)+K[i]+w[i]|0,u=(r(a,2)^r(a,13)^r(a,22))+(a&c^a&d^c&d)|0;k=j;j=g;g=f;f=e+t|0;e=d;d=c;c=a;a=t+u|0}
    [a,c,d,e,f,g,j,k].forEach((x,i)=>H[i]=H[i]+x|0)}
  return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('')}
const enc=new TextEncoder(),unhex=s=>s.match(/../g).map(x=>parseInt(x,16));
const canon=o=>Array.isArray(o)?'['+o.map(canon)+']':o&&typeof o==='object'?'{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canon(o[k]))+'}':JSON.stringify(o);
const body=e=>({id:e.id,type:e.type,at:e.at,role:e.role,d:e.d});
const leaf=e=>sha([0,...enc.encode(e.salt+canon(body(e)))]);
const node=(a,b)=>sha([1,...unhex(a),...unhex(b)]);
const cut=n=>{let k=1;while(k*2<n)k*=2;return k};
const root=L=>L.length===0?sha([]):L.length===1?L[0]:node(root(L.slice(0,cut(L.length))),root(L.slice(cut(L.length))));
const path=(m,L)=>{if(L.length<2)return[];const k=cut(L.length);return m<k?[...path(m,L.slice(0,k)),['R',root(L.slice(k))]]:[...path(m-k,L.slice(k)),['L',root(L.slice(0,k))]]};
const climb=(x,p)=>p.reduce((a,[s,b])=>s==='R'?node(a,b):node(b,a),x);

/* ---------- passport codes: 10 characters plus a check character ---------- */
const AB='23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const chk=s=>AB[[...s].reduce((a,c,i)=>a+(i+2)*AB.indexOf(c),0)%31];
const mk=rnd=>{let s='';for(let i=0;i<10;i++)s+=AB[Math.floor(rnd()*31)];return s+chk(s)};
const show=c=>c.slice(0,4)+'-'+c.slice(4,8)+'-'+c.slice(8);
const clean=s=>String(s).toUpperCase().replace(/[^0-9A-Z]/g,'');
const crnd=()=>crypto.getRandomValues(new Uint32Array(1))[0]/2**32;
const uid=()=>{const t=Date.now().toString(16).padStart(12,'0');return t+[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('')};

/* ---------- reference lists ---------- */
const ROLES={officer:'Livestock officer',vet:'Veterinarian',farm:'Farm manager',agg:'Market or collection centre',driver:'Transport operator',abattoir:'Slaughterhouse operator',inspector:'Meat inspector',process:'Processing manager',halal:'Halal certifier',export:'Export officer',store:'Supermarket manager',buyer:'Shopper or buyer'};
/* species: label, meat, usual sample carcass weight in kg, breeds with drawing colours */
const SP={
cattle:['Cattle','Beef',150,{'White Fulani':['#ece4d8','#b9a894'],'Boran':['#c9a27c','#987350'],'Nelore':['#dcd8d2','#a9a29a'],'Angus':['#40352f','#241c18'],'Brahman':['#b9aea2','#8a7e72'],'Hereford':['#9a4524','#6e2c12']}],
goat:['Goat','Goat meat',12,{'Red Sokoto':['#a8481f','#7f3112'],'Kano Brown':['#7b5233','#583820'],'Sahel':['#f1e8dc','#cdbfae'],'Boer':['#e9ded0','#a5552c'],'West African Dwarf':['#4a403b','#2b2421'],'Jamnapari':['#efe6da','#c7b7a4']}],
sheep:['Sheep','Lamb and mutton',18,{'Yankasa':['#f3ebdf','#cbbba7'],'Balami':['#f6f0e6','#d2c4b2'],'Dorper':['#ece3d6','#bdac98'],'Merino':['#efe4d0','#c8b491'],'Awassi':['#e8d9c2','#b89a76']}],
camel:['Camel','Camel meat',200,{'Dromedary':['#cf9f63','#a67640'],'Somali':['#dcb98a','#b08a5a']}],
buffalo:['Buffalo','Buffalo meat',180,{'Murrah':['#4a413c','#2f2926'],'Nili-Ravi':['#5b4c43','#3a2f29']}],
pig:['Pig','Pork',70,{'Large White':['#eeb3a4','#d08c7e'],'Duroc':['#a85a38','#7c3d22']}],
chicken:['Poultry flock','Chicken',300,{'Broiler':['#f0e7da','#c9b8a3'],'Kuroiler':['#b9531d','#7a3010'],'Local chicken':['#8d4a22','#5b2c12']}]};
const OTHER='Local or other breed';
const CC='AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
const PLACE={market:'Demo Market',abattoir:'Demo Slaughterhouse',store:'Demo Supermarket'};
const COMMON=['NG','KE','ZA','SA','AE','GB','BR','AU','IN','ID','US'];
const DOCS=['Health certificate','Halal certificate','Packing list','Commercial invoice','Traceability record'];
const HS={alive:'The animal was alive before the cut',name:'The name of Allah was said just before the cut',cut:'One cut with a sharp knife, through the throat and main neck vessels',bleed:'The blood drained fully'};
const NAMES={register:'Registered',feed:'Feed recorded',vaccinate:'Vaccination recorded',treat:'Treatment recorded',approve:'Vet approved the treatment',missing:'Reported missing or stolen',found:'Found again',offer:'Handover offered',accept:'Handover accepted',depart:'Left by road',arrive:'Arrived and counted',ante:'Health check before slaughter',slaughter:'Slaughter recorded',inspect:'Meat inspection recorded',batch:'Meat batch created',halal:'Halal certificate recorded',halalstop:'Halal certificate suspended',export:'Export file updated',ship:'Chilled delivery left',receive:'Supermarket received it',shelf:'Packs put on the shelf',recall:'Batch recalled'};

/* ---------- languages: the shopper's page only ---------- */
const LG={en:'English',ar:'العربية',fr:'Français',es:'Español',ha:'Hausa'},LI={ar:0,fr:1,es:2,ha:3};
const TR={'Verified':['موثّق','Vérifié','Verificado','An tabbatar'],'Partly verified':['موثّق جزئيًا','Vérifié en partie','Verificado en parte','An tabbatar da wani bangare'],'Warning':['تحذير','Attention','Advertencia','Gargadi'],
'Every record matches its seal, and nothing expected is missing.':['كل السجلات مطابقة لختمها ولا ينقص شيء متوقع.','Chaque enregistrement correspond à son sceau et rien ne manque.','Cada registro coincide con su sello y no falta nada.','Kowane bayani ya dace da hatiminsa, kuma babu abin da ya rage.'],
'Missing':['ناقص','Il manque','Falta','Abin da ya rage'],'vaccination record':['سجل التطعيم','le dossier de vaccination','el registro de vacunación','bayanin rigakafi'],'meat inspection':['فحص اللحوم','l’inspection de la viande','la inspección de la carne','binciken nama'],'halal certificate':['شهادة الحلال','le certificat halal','el certificado halal','takardar shaidar halal'],'supermarket record':['سجل المتجر','l’enregistrement du supermarché','el registro del supermercado','bayanin babban kanti'],'seal on the newest records':['ختم أحدث السجلات','le sceau des derniers enregistrements','el sello de los últimos registros','hatimin sababbin bayanai'],'clearance for slaughter':['تصريح الذبح','l’autorisation d’abattage','la autorización de sacrificio','izinin yanka'],
'The records no longer match their seal. Something was changed after it was recorded.':['السجلات لم تعد مطابقة لختمها. تم تغيير شيء بعد تسجيله.','Les enregistrements ne correspondent plus à leur sceau. Une donnée a été modifiée après coup.','Los registros ya no coinciden con su sello. Algo se cambió después de registrarse.','Bayanai ba su dace da hatiminsu ba. An canza wani abu bayan an rubuta shi.'],
'This product has been recalled. Do not eat or sell it.':['تم سحب هذا المنتج. لا تأكله ولا تبعه.','Ce produit est rappelé. Ne le consommez pas et ne le vendez pas.','Este producto ha sido retirado. No lo coma ni lo venda.','An janye wannan kaya. Kada a ci ko a sayar da shi.'],
'The halal trail is broken.':['سلسلة الحلال مقطوعة.','La chaîne halal est rompue.','La cadena halal está rota.','Tsarin halal ya katse.'],'It was too warm on arrival at the supermarket.':['كانت درجة حرارته مرتفعة عند الوصول إلى المتجر.','Il était trop chaud à l’arrivée au supermarché.','Llegó demasiado caliente al supermercado.','Ya yi zafi fiye da kima da ya isa babban kanti.'],'This animal has been reported missing or stolen.':['تم الإبلاغ عن فقدان أو سرقة هذا الحيوان.','Cet animal est signalé disparu ou volé.','Este animal fue denunciado como perdido o robado.','An ba da rahoton bacewa ko satar wannan dabba.'],
'Product':['المنتج','Produit','Producto','Kaya'],'Animal':['الحيوان','Animal','Animal','Dabba'],'Breed':['السلالة','Race','Raza','Irin dabba'],'Comes from':['المصدر','Origine','Origen','Daga ina'],'Slaughtered':['تاريخ الذبح','Abattu le','Sacrificado','Ranar yanka'],'Not recorded':['غير مسجل','Non enregistré','Sin registro','Ba a rubuta ba'],'Meat inspection':['فحص اللحوم','Inspection de la viande','Inspección de la carne','Binciken nama'],'Passed':['ناجح','Conforme','Aprobada','Ya wuce'],'Incomplete':['غير مكتمل','Incomplète','Incompleta','Bai cika ba'],'Vaccines':['التطعيمات','Vaccins','Vacunas','Rigakafi'],'None recorded':['لا يوجد','Aucun enregistré','Ninguna registrada','Babu'],'Sold at':['يباع في','Vendu à','Se vende en','Inda ake sayarwa'],'Use by':['صالح حتى','À consommer avant','Consumir antes de','A yi amfani kafin'],'Temperature on arrival':['الحرارة عند الوصول','Température à l’arrivée','Temperatura al llegar','Zafi lokacin isowa'],'Blockchain':['سلسلة الكتل','Blockchain','Blockchain','Blockchain'],'Status':['الحالة','Statut','Estado','Matsayi'],
'Halal trail':['مسار الحلال','Traçabilité halal','Trazabilidad halal','Tsarin halal'],'This product is not sold as halal.':['هذا المنتج لا يباع كحلال.','Ce produit n’est pas vendu comme halal.','Este producto no se vende como halal.','Ba a sayar da wannan a matsayin halal ba.'],
'Permitted animal':['حيوان مباح','Animal permis','Animal permitido','Dabbar da aka halatta'],'Healthy and alive before slaughter':['سليم وحي قبل الذبح','Sain et vivant avant l’abattage','Sano y vivo antes del sacrificio','Lafiyayye kuma da rai kafin yanka'],'Slaughtered by a named Muslim slaughterer':['ذبحه مسلم معروف الهوية','Abattu par un sacrificateur musulman identifié','Sacrificado por un musulmán identificado','Musulmi sananne ne ya yanka'],'The name of Allah was said':['ذُكر اسم الله','Le nom d’Allah a été prononcé','Se pronunció el nombre de Alá','An ambaci sunan Allah'],'Correct cut, and the blood drained':['ذبح صحيح وتصفية الدم','Coupe correcte et saignée complète','Corte correcto y sangrado completo','Yanka daidai kuma jini ya fita'],'Kept apart during processing':['فُصل أثناء التصنيع','Séparé pendant la transformation','Separado durante el procesamiento','An ware shi wajen sarrafawa'],'Kept apart in transport':['فُصل أثناء النقل','Séparé pendant le transport','Separado durante el transporte','An ware shi wajen sufuri'],'Kept apart in the supermarket':['فُصل في المتجر','Séparé au supermarché','Separado en el supermercado','An ware shi a kanti'],'Certificate from a named certifier':['شهادة من جهة معروفة','Certificat d’un organisme identifié','Certificado de un organismo identificado','Takarda daga sananniyar hukuma'],'Not recorded yet':['لم يُسجل بعد','Pas encore enregistré','Aún sin registrar','Ba a rubuta ba tukuna'],
'Sample data only. This is not a real product or certificate.':['بيانات تجريبية فقط. هذا ليس منتجًا أو شهادة حقيقية.','Données d’exemple. Ce n’est ni un vrai produit ni un vrai certificat.','Solo datos de ejemplo. No es un producto ni un certificado real.','Bayanan gwaji ne kawai. Ba kaya ko takarda ta gaskiya ba ce.'],
'Beef':['لحم بقر','Bœuf','Carne de res','Naman sa'],'Goat meat':['لحم ماعز','Viande de chèvre','Carne de cabra','Naman akuya'],'Lamb and mutton':['لحم ضأن','Viande de mouton','Carne de cordero','Naman tunkiya'],'Camel meat':['لحم إبل','Viande de chameau','Carne de camello','Naman rakumi'],'Buffalo meat':['لحم جاموس','Viande de buffle','Carne de búfalo','Naman bauna'],'Pork':['لحم خنزير','Porc','Cerdo','Naman alade'],'Chicken':['دجاج','Poulet','Pollo','Naman kaza'],
'Cattle':['بقر','Bovin','Vacuno','Sa'],'Goat':['ماعز','Chèvre','Cabra','Akuya'],'Sheep':['غنم','Mouton','Oveja','Tunkiya'],'Camel':['إبل','Chameau','Camello','Rakumi'],'Buffalo':['جاموس','Buffle','Búfalo','Bauna'],'Pig':['خنزير','Porc','Cerdo','Alade'],'Poultry flock':['قطيع دواجن','Lot de volailles','Lote de aves','Garken kaji']};
const t=s=>S.lang==='en'?s:TR[s]?.[LI[S.lang]]||s;

/* ---------- the shared settings and stored records ---------- */
const LS='ltdemo2';let S={ep:'0',mine:[],role:'officer',net:true,lang:'en',unit:'kg',f:''};
try{S={...S,...JSON.parse(localStorage.getItem(LS)||'{}')}}catch{}
const keep=()=>{try{localStorage.setItem(LS,JSON.stringify(S))}catch{}};
const loc=(tr)=>tr&&S.lang!=='en'?S.lang:'en-GB';
const fd=(x,tr)=>new Date(x).toLocaleDateString(loc(tr),{day:'numeric',month:'short',year:'numeric'});
const ft=x=>new Date(x).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const land=(c,tr)=>{try{return new Intl.DisplayNames([loc(tr)],{type:'region'}).of(c)}catch{return c}};
const lab=p=>p?[p.n,p.r,land(p.c)].filter(Boolean).join(', '):'';
const area=(p,tr)=>[p.r,land(p.c,tr)].filter(Boolean).join(', ');
const wt=k=>S.unit==='lb'?(k*2.20462).toFixed(1)+' lb':(+k).toFixed(1)+' kg';
const at=(kind,c)=>({n:PLACE[kind],r:'',c});
const who=a=>`${SP[a.species][0]} ${a.tag}`;

/* ---------- sample records: fixed dates, so their seal never changes ---------- */
const D0=Date.UTC(2026,11,27);
function sample(){
  let s=4242;const rnd=()=>((s=s*16807%2147483647)-1)/2147483646,ev=[];let n=0;
  const add=(ago,hr,role,type,d)=>{n++;ev.push({id:'sample'+String(n).padStart(3,'0'),type,at:D0-ago*DAY+hr*36e5,role,d,salt:sha([n,9,1]).slice(0,24),base:1})};
  const F=(n,r,c)=>({n,r,c}),A=[['cattle','White Fulani','Male',30,F('Demo Farm One','Kano','NG'),1],['cattle','White Fulani','Male',28,F('Demo Farm One','Kano','NG'),1],['cattle','Nelore','Male',26,F('Demo Farm Two','Mato Grosso','BR'),1],['cattle','Nelore','Male',27,F('Demo Farm Two','Mato Grosso','BR'),1],['goat','Red Sokoto','Male',13,F('Demo Farm Three','Sokoto','NG'),1],['goat','Red Sokoto','Male',14,F('Demo Farm Three','Sokoto','NG'),1],['sheep','Merino','Female',18,F('Demo Farm Four','Victoria','AU'),1],['camel','Somali','Male',48,F('Demo Farm Five','Garissa','KE'),1],['buffalo','Murrah','Female',36,F('Demo Farm Six','Punjab','IN'),1],['chicken','Broiler','Mixed',1,F('Demo Farm Seven','Kaduna','NG'),500],['pig','Large White','Female',6,F('Demo Farm Eight','Yorkshire','GB'),1],['sheep','Yankasa','Male',11,F('Demo Farm One','Kano','NG'),1],['goat','Boer','Male',10,F('Demo Farm Nine','Free State','ZA'),1]];
  const k=A.map(()=>mk(rnd)),tag=i=>String(101+i).padStart(4,'0');
  A.forEach((a,i)=>add(i===12?6:90-i,8,'officer','register',{code:k[i],tag:tag(i),species:a[0],breed:a[1],sex:a[2],age:a[3],method:a[0]==='chicken'?'Birth record':'Teeth',farm:a[4],head:a[5],official:''}));
  const vac=(ago,ix,p)=>add(ago,9,'vet','vaccinate',{animals:ix.map(i=>k[i]),product:p,lot:'SAMPLE-V-'+ix[0],dose:'Sample dose'});
  vac(60,[0,1,2,3],'Foot-and-mouth vaccine');vac(59,[4,5,6,11],'PPR vaccine');vac(58,[8],'Foot-and-mouth vaccine');vac(57,[7],'Anthrax vaccine');vac(56,[9],'Newcastle disease vaccine');vac(55,[10],'Erysipelas vaccine');
  add(50,8,'farm','feed',{animals:[k[0],k[1]],feed:'Cottonseed cake and hay',lot:'SAMPLE-F-1'});
  /* one full journey: market, road, slaughter, inspection, batch, certificate, delivery, shelf */
  const go=(ix,ago,kg,bc,pc,to,no,docs)=>{const c=A[ix[0]][4].c,cs=ix.map(i=>k[i]),M=at('market',c),X=at('abattoir',c),St=at('store',to),r='S'+ix[0],m=SP[A[ix[0]][0]][1];
    add(ago,9,'farm','offer',{ref:'H'+r,animals:cs,from:A[ix[0]][4],to:M});add(ago,12,'agg','accept',{ref:'H'+r});
    add(ago-1,6,'driver','depart',{trip:'T'+r,animals:cs,from:M,to:X,vehicle:'Demo truck 1',permit:'SAMPLE-MP-'+ix[0],count:cs.length});add(ago-1,14,'abattoir','arrive',{trip:'T'+r,count:cs.length});
    cs.forEach(x=>add(ago-2,6,'inspector','ante',{code:x,fit:true}));
    cs.forEach((x,i)=>add(ago-2,8+i,'abattoir','slaughter',{code:x,carcass:'C-'+tag(ix[i]),kg:kg[i],halal:true,man:'SAMPLE-SL-01',steps:Object.keys(HS),stun:'None'}));
    cs.forEach(x=>add(ago-2,12,'inspector','inspect',{code:x,pass:true}));
    add(ago-3,9,'process','batch',{code:bc,animals:cs,species:A[ix[0]][0],product:m,cut:'Chilled cuts',kg:Math.round(kg.reduce((a,b)=>a+b)*.8*10)/10,apart:true});
    add(ago-4,10,'halal','halal',{batch:bc,no,by:'Demo Halal Certifier',until:D0+365*DAY});
    if(docs)add(ago-4,15,'export','export',{batch:bc,docs});
    add(ago-5,5,'driver','ship',{ship:'D'+r,batch:bc,from:X,to:St,limit:4,apart:true,vehicle:'Demo chilled truck 2'});add(ago-6,9,'store','receive',{ship:'D'+r,temp:2.8,ok:true});
    add(ago-6,11,'store','shelf',{code:pc,batch:bc,packs:120,useby:D0+20*DAY,apart:true})};
  const b=[mk(rnd),mk(rnd),mk(rnd)],p=[mk(rnd),mk(rnd),mk(rnd)];
  go([0,1],20,[152,147.5],b[0],p[0],'NG','SAMPLE-HC-001');go([2,3],24,[236,241],b[1],p[1],'AE','SAMPLE-HC-002',DOCS);go([4,5],12,[12.2,11.9],b[2],p[2],'NG','SAMPLE-HC-003');
  add(9,9,'officer','treat',{ref:'M1',animals:[k[7]],medicine:'Oxytetracycline',dose:'Sample dose',days:28,ok:false});
  add(4,7,'farm','missing',{code:k[11]});
  add(3,9,'farm','offer',{ref:'H9',animals:[k[6]],from:A[6][4],to:at('market','AU')});add(3,12,'agg','accept',{ref:'H9'});
  add(2,6,'driver','depart',{trip:'T9',animals:[k[6]],from:at('market','AU'),to:at('abattoir','AU'),vehicle:'Demo truck 5',permit:'',count:1});
  ev.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1));
  return{ev,an:[{id:'S1',at:D0+11*36e5,n:ev.length,ids:[],root:root(ev.map(leaf)),base:1}],pack:p[0],batch:b[0]}}
const B=sample();
let db=null,remote=null,PR={},tamper=null,M,busy=false,saveErr=false;
const added=()=>{const m=new Map();for(const e of remote||[])if(e.v===2&&e.ep===S.ep)m.set(e.id,e);for(const e of S.mine)if(!e.synced||!remote||Date.now()-e.synced<15e3)m.set(e.id,e);return[...m.values()].sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1))};
const waiting=()=>S.mine.filter(e=>!e.synced).length;

/* ---------- replay every record in order to get the present state ---------- */
function build(){
  const anchors=[...B.an],evs=[...B.ev];for(const e of added())e.type==='anchor'?anchors.push({id:e.id,at:e.at,...e.d}):evs.push(e);
  const list=evs.map(e=>tamper&&e.id===tamper.id?{...e,d:tamper.d,changed:1}:e),m={evs:list,anchors,a:{},b:{},k:{},trips:{},offers:{},treats:{},ships:{},byId:{}};
  for(const e of list){m.byId[e.id]=e;const d=e.d,one=c=>{const a=m.a[c];if(a)a.ev.push(e);return a||{}},each=f=>(d.animals||[]).forEach(c=>m.a[c]&&f(one(c))),old=(l,f)=>l.forEach(c=>m.a[c]&&f(one(c))),bat=()=>{const b=m.b[d.batch];if(b)b.ev.push(e);return b||{}};
    switch(e.type){
    case'register':if(!m.a[d.code]&&SP[d.species])m.a[d.code]={...d,ev:[e],place:d.farm,status:'On farm',vac:[],treats:[],feed:[],mine:!e.base,been:[d.farm],hand:0};break;
    case'feed':each(a=>a.feed.push(d));break;case'vaccinate':each(a=>a.vac.push({...d,at:e.at}));break;
    case'treat':{const x=m.treats[d.ref]={...d,end:e.at+d.days*DAY};each(a=>a.treats.push(x));break}
    case'approve':{const x=m.treats[d.ref];if(x){x.ok=true;old(x.animals,()=>{})}break}
    case'missing':one(d.code).missing=e.at;break;case'found':one(d.code).missing=null;break;
    case'offer':m.offers[d.ref]={...d};each(a=>a.offer=d.ref);break;
    case'accept':{const o=m.offers[d.ref];if(o&&!o.done){o.done=1;old(o.animals,a=>{a.offer=null;a.place=o.to;a.status='At market';a.hand++;a.been.push(o.to)})}break}
    case'depart':m.trips[d.trip]={...d,at:e.at};each(a=>a.status='In transit');break;
    case'arrive':{const x=m.trips[d.trip];if(x&&!x.done){x.done=1;x.got=d.count;old(x.animals,a=>{a.status='At slaughterhouse';a.place=x.to;a.hand++;a.been.push(x.to)})}break}
    case'ante':one(d.code).fit=d.fit;break;
    case'slaughter':{const a=one(d.code);a.status='Slaughtered';a.kill={...d,at:e.at};break}
    case'inspect':one(d.code).pass=d.pass;break;
    case'batch':m.b[d.code]={...d,at:e.at,ev:[e],mine:!e.base,packs:[],place:m.a[d.animals[0]]?.place};each(a=>a.batch=d.code);break;
    case'halal':bat().halal={...d,at:e.at};break;case'halalstop':{const b=bat();if(b.halal)b.halal.stop=d.why;break}
    case'export':bat().docs=d.docs;break;case'recall':bat().recall=d.why;break;
    case'ship':{const b=bat();m.ships[d.ship]=b.ship={...d,at:e.at};break}
    case'receive':{const x=m.ships[d.ship],b=x&&m.b[x.batch];if(b&&!x.done){x.done=1;x.temp=d.temp;x.ok=d.ok;b.place=x.to;b.ev.push(e)}break}
    case'shelf':{const b=bat();if(b.packs){m.k[d.code]={...d,store:b.place};b.packs.push(m.k[d.code])}break}}}
  const L={};list.forEach(e=>L[e.id]=leaf(e));m.leaf=L;
  m.cover=a=>[...list.slice(0,a.n).map(e=>e.id),...a.ids];
  anchors.forEach(a=>{const c=m.cover(a);a.good=c.every(i=>L[i])&&root(c.map(i=>L[i]))===a.root;a.size=c.length;a.proof=PR[a.root]});
  const first={};[...anchors].reverse().forEach(a=>m.cover(a).forEach(i=>first[i]=a));m.sealOf=i=>first[i];M=m}
const clear=a=>{const x=a.treats.filter(x=>!x.ok||x.end>Date.now());return x.length?{no:1,why:x.some(x=>!x.ok)?'Treatment waiting for vet approval':'Medicine waiting period ends '+fd(Math.max(...x.map(x=>x.end)))}:{why:'No medicine hold'}};
const chainOf=a=>!a?['Not sealed yet','warn']:a.proof?.state==='confirmed'?[`In Bitcoin block ${a.proof.block}, ${fd(a.proof.time)}`,'ok']:a.proof?.state==='sent'?['Sent, waiting for a Bitcoin block','warn']:['Sealed, not on a blockchain yet','warn'];
/* the halal trail: true, false, or null when that step has not happened yet */
function trail(b){const as=b.animals.map(c=>M.a[c]).filter(Boolean),ks=as.map(a=>a.kill).filter(Boolean),has=x=>ks.length===as.length&&ks.every(k=>k.halal&&k.steps.includes(x)),s=b.ship;
  return[['Permitted animal',b.species!=='pig',t(SP[b.species][0])],['Healthy and alive before slaughter',as.every(a=>a.fit===true)&&has('alive'),''],['Slaughtered by a named Muslim slaughterer',ks.every(k=>k.halal&&k.man),uniq(ks.map(k=>k.man)).join(', ')],['The name of Allah was said',has('name'),''],['Correct cut, and the blood drained',has('cut')&&has('bleed'),uniq(ks.map(k=>k.stun).filter(x=>x&&x!=='None')).join(', ')],['Kept apart during processing',!!b.apart,''],['Certificate from a named certifier',b.halal?!b.halal.stop:null,b.halal?b.halal.by+', '+b.halal.no:''],['Kept apart in transport',s?!!s.apart:null,''],['Kept apart in the supermarket',b.packs.length?b.packs.every(p=>p.apart):null,'']]}
const isHalal=b=>b.species!=='pig'&&b.animals.every(c=>M.a[c]?.kill?.halal);

/* ---------- signing and saving ---------- */
async function sign(e){try{
  const n=LS+'key_'+e.role;let j=JSON.parse(localStorage.getItem(n)||'null');const alg={name:'ECDSA',namedCurve:'P-256'};
  if(!j){const k=await crypto.subtle.generateKey(alg,true,['sign','verify']);j=await crypto.subtle.exportKey('jwk',k.privateKey);localStorage.setItem(n,JSON.stringify(j))}
  const k=await crypto.subtle.importKey('jwk',j,alg,false,['sign']);
  const s=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,enc.encode(leaf(e)));
  e.sig=btoa(String.fromCharCode(...new Uint8Array(s)));e.pub={kty:'EC',crv:'P-256',x:j.x,y:j.y}}catch{}return e}
async function sigOk(e){try{const k=await crypto.subtle.importKey('jwk',{...e.pub},{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,Uint8Array.from(atob(e.sig),c=>c.charCodeAt(0)),enc.encode(leaf(e)))}catch{return null}}
async function record(type,d,role=S.role){
  const e={v:2,id:uid(),type,at:Date.now(),role,d:JSON.parse(JSON.stringify(d)),salt:uid().slice(8)};if(type!=='anchor')await sign(e);
  S.mine.push(e);keep();render();sync();return e}
async function sync(){if(!S.net)return;S.mine.forEach(e=>e.synced||=Date.now());keep();render();return;
  try{for(const e of S.mine.filter(e=>!e.synced)){const{synced,...x}=e;await db.doc('events/'+e.id).set(JSON.parse(JSON.stringify({...x,ep:S.ep})));e.synced=Date.now();saveErr=false}}
  catch{saveErr=true}busy=false;keep();render()}
async function connect(){DL={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}};try{PR=await(await fetch('proofs.json')).json();render()}catch{}return;
  try{db.doc('demo/meta').onSnapshot(s=>{const x=s.exists&&s.data();if(x&&x.ep!==S.ep){S.ep=x.ep;S.mine=S.mine.filter(e=>!e.synced);tamper=null;keep();render()}},()=>{});
    db.collection('proofs').onSnapshot(q=>{PR={};q.docs.forEach(x=>PR[x.id]=x.data());render()},()=>{});
    db.collection('events').onSnapshot(q=>{if(q.metadata?.fromCache&&!q.docs.length)return;remote=q.docs.map(x=>x.data());render()},()=>{});sync()}catch{db=null}}
async function restart(){const old=(remote||[]).map(e=>e.id),ep=uid();
  if(db){try{await db.doc('demo/meta').set({ep})}catch{toast('Could not restart: this link only lets you view.');return}}
  S.ep=ep;S.mine=[];S.net=true;tamper=null;keep();location.hash='home';render();toast('Demo restarted.');
  if(db)for(const id of old)try{await db.doc('events/'+id).delete()}catch{}}
/* ---------- drawings ---------- */
const TG=(x,y,t,r=8)=>`<g transform="rotate(${r} ${x} ${y})"><rect x="${x-17}" y="${y-12}" width="34" height="25" rx="4" fill="#ffd02e" stroke="#b98d00"/><circle cx="${x}" cy="${y-8}" r="2.200" fill="#8a6a00"/><text x="${x}" y="${y+8}" text-anchor="middle" font-family="Barlow Semi Condensed,sans-serif" font-weight="700" font-size="13" fill="#24140e">${t}</text></g>`;
const leg=(x,y,w,c,f='#231714',k=0)=>`<path d="M${x} ${y} L${x+w*.1+k} ${232} H${x+w*.75+k} L${x+w} ${y}Z" fill="${c}"/><path d="M${x+w*.05+k} 228h${w*.75}v11h${-w*.85}z" fill="${f}"/>`;
const ART={
sheep:(a,b,t)=>`${leg(104,150,17,'#4a3a33')}${leg(196,150,17,'#4a3a33')}
<path d="M64 86 C66 66 88 58 102 66 C112 50 136 50 146 62 C158 48 184 50 190 64 C206 56 226 66 226 82 C242 90 244 112 234 122 C238 140 222 156 206 152 C196 166 172 168 162 158 C150 170 126 168 118 158 C104 168 82 160 80 146 C62 144 52 126 60 112 C50 102 54 90 64 86Z" fill="${a}"/>
<path d="M62 124 C100 148 180 150 236 114 C240 138 222 156 206 152 C196 166 172 168 162 158 C150 170 126 168 118 158 C104 168 82 160 80 146 C68 144 60 134 62 124Z" fill="${b}" opacity=".6"/>
${leg(82,146,18,'#5c4a41')}${leg(214,144,18,'#5c4a41')}
<path d="M222 62 C224 42 246 34 262 42 L292 74 C298 84 292 94 280 94 L256 94 C236 94 222 80 222 62Z" fill="#5c4a41"/><path d="M216 62 C214 40 238 28 254 38 C258 50 244 60 232 62Z" fill="${a}"/>
<path d="M240 58 C224 56 210 66 208 80 C224 86 242 76 246 66Z" fill="#46372f"/><circle cx="264" cy="60" r="4" fill="#140c09"/><circle cx="265.500" cy="58.500" r="1.200" fill="#fff"/><path d="M292 80 l-8 6" stroke="#231714" stroke-width="2"/>${TG(218,86,t)}`,
cattle:(a,b,t,buf)=>`${leg(100,146,20,b)}${leg(204,146,20,b)}
<path d="M56 88 C46 110 46 150 40 178 L48 178 C54 150 56 120 66 100Z" fill="${b}"/><path d="M38 176 l12 0 l-4 20 l-6 0z" fill="#231714"/>
<path d="M56 84 C70 66 120 72 160 74 ${buf?'C180 74 196 70 210 66':'C176 74 178 44 200 42 C218 42 220 58 226 62'} L262 44 L278 84 C262 96 254 110 246 126 C242 146 222 160 196 162 C160 170 116 168 92 160 C60 152 46 116 56 84Z" fill="${a}"/>
<path d="M60 128 C100 154 190 156 250 116 C242 146 222 160 196 162 C160 170 116 168 92 160 C74 156 64 142 60 128Z" fill="${b}" opacity=".5"/><path d="M262 88 C258 118 246 136 232 142 C236 122 242 104 250 90Z" fill="${b}"/>
${leg(70,140,22,a)}${leg(222,138,22,a)}
${buf?`<path d="M252 44 C232 26 206 34 200 54 C216 44 236 48 250 58Z" fill="#6e6258"/><path d="M262 40 C246 20 220 22 212 36 C228 32 246 38 256 50Z" fill="#9b8c7e"/>`:`<path d="M252 40 C236 30 232 10 242 -4 C242 14 252 26 264 34Z" fill="#8d7c6a"/><path d="M266 36 C262 20 270 4 284 -4 C278 12 280 26 280 38Z" fill="#e9dfcf"/>`}
<path d="M248 46 C254 32 278 30 288 42 L306 82 C310 96 300 104 288 102 L276 100 C258 92 246 70 248 46Z" fill="${a}"/><path d="M298 82 C310 84 312 100 300 104 C290 106 284 100 286 92Z" fill="#3a2a24"/><circle cx="280" cy="58" r="4.500" fill="#140c09"/><circle cx="281.500" cy="56.500" r="1.300" fill="#fff"/>
<path d="M256 52 C240 46 224 52 218 64 C232 74 250 72 260 62Z" fill="${b}"/>${TG(230,76,t)}`,
camel:(a,b,t)=>`${leg(108,140,16,b,'#4d3a2a')}${leg(194,140,16,b,'#4d3a2a')}
<path d="M58 98 C50 116 52 134 46 150 L54 152 C60 136 62 120 68 108Z" fill="${b}"/>
<path d="M56 100 C66 82 96 84 114 72 C126 40 142 26 154 28 C170 32 172 60 188 78 C206 88 222 96 238 88 C250 78 246 44 252 24 L276 26 C274 60 274 96 256 118 C242 136 222 146 200 150 C160 158 112 156 88 148 C62 140 48 120 56 100Z" fill="${a}"/>
<path d="M60 124 C104 144 190 146 254 118 C242 136 222 146 200 150 C160 158 112 156 88 148 C72 144 62 134 60 124Z" fill="${b}" opacity=".5"/>
${leg(78,134,18,a,'#4d3a2a')}${leg(214,134,18,a,'#4d3a2a')}
<path d="M250 26 C250 10 268 4 280 10 L308 24 C318 30 314 44 302 46 L276 46 C260 46 250 38 250 26Z" fill="${a}"/><path d="M310 38 l-14 2" stroke="#3a2a24" stroke-width="2.500"/><circle cx="278" cy="21" r="3.800" fill="#140c09"/><path d="M262 10 C258 0 248 0 246 4 C248 12 254 16 260 18Z" fill="${b}"/>${TG(248,28,t,-6)}`,
pig:(a,b,t)=>`${leg(104,160,20,b)}${leg(196,160,20,b)}
<path d="M58 112 C44 112 40 98 48 92 C56 88 60 98 52 100" fill="none" stroke="${b}" stroke-width="5" stroke-linecap="round"/>
<path d="M54 124 C52 84 100 74 150 76 C190 76 222 78 244 92 L250 146 C236 172 200 184 150 184 C92 186 56 166 54 124Z" fill="${a}"/><path d="M58 142 C100 170 196 168 250 140 C238 172 200 184 150 184 C100 186 66 170 58 142Z" fill="${b}" opacity=".5"/>
${leg(74,160,22,a)}${leg(216,158,22,a)}
<path d="M226 92 C244 80 268 86 278 102 L300 116 C308 124 306 142 296 146 L268 150 C242 152 222 134 220 114Z" fill="${a}"/><ellipse cx="301" cy="131" rx="8" ry="15" fill="${b}"/><circle cx="302" cy="125" r="2" fill="#5a2a26"/><circle cx="302" cy="136" r="2" fill="#5a2a26"/><circle cx="270" cy="110" r="4" fill="#140c09"/><path d="M252 92 C240 76 226 78 220 86 C224 104 238 112 250 110Z" fill="${b}"/>${TG(224,108,t)}`,
chicken:(a,b,t)=>`<g stroke="#d9962b" stroke-width="7" stroke-linecap="round" fill="none"><path d="M146 190 V232 M130 238 L146 232 L164 238"/><path d="M178 190 V232 M162 238 L178 232 L198 238"/></g>
<path d="M92 118 C62 108 50 74 62 48 C74 58 82 60 86 74 C90 54 100 48 108 44 C110 66 116 84 126 96Z" fill="${b}"/>
<path d="M88 112 C110 96 150 116 176 100 C194 86 188 48 212 36 C236 30 250 48 246 68 C240 98 246 120 236 150 C224 186 194 202 158 202 C116 202 82 160 88 112Z" fill="${a}"/>
<path d="M112 128 C136 118 172 126 194 142 C184 170 150 180 128 168 C114 158 108 142 112 128Z" fill="${b}"/>
<path d="M206 40 C200 24 212 20 216 28 C218 14 232 14 232 26 C240 18 250 26 242 42 C232 34 216 34 206 40Z" fill="#d5251f"/><path d="M244 54 L268 62 L244 70Z" fill="#e9a531"/><path d="M240 72 C250 80 248 94 240 96 C232 92 232 80 236 72Z" fill="#d5251f"/><circle cx="230" cy="54" r="4" fill="#140c09"/>${TG(186,206,t,0)}`};
ART.goat=(a,b,t)=>`<g fill="${b}"><path d="M103 150 L100 188 L106 236 L119 236 L117 190 L128 156Z"/><path d="M196 150 L196 192 L200 236 L213 236 L212 190 L218 150Z"/></g>
<path d="M62 92 C48 84 40 66 46 54 C56 58 68 72 76 86Z" fill="${b}"/>
<path d="M62 98 C78 78 118 80 150 84 C180 87 196 82 208 66 L226 36 L262 58 C254 84 246 100 240 122 C234 148 214 164 190 166 C158 172 128 172 104 164 C74 158 54 126 62 98Z" fill="${a}"/>
<path d="M70 134 C100 158 176 164 238 126 C232 150 212 164 190 166 C158 172 128 172 104 164 C88 160 76 148 70 134Z" fill="${b}" opacity=".55"/>
<g fill="${a}"><path d="M70 122 C62 150 78 168 78 190 L74 236 L88 236 L94 192 C102 176 112 162 108 138Z"/><path d="M212 134 L218 190 L220 236 L234 236 L234 188 L240 124Z"/></g>
<g fill="#231714"><path d="M73 228h16v11h-18z"/><path d="M105 229h15v10h-16z"/><path d="M199 229h15v10h-16z"/><path d="M219 228h16v11h-17z"/></g>
<path d="M240 30 C232 10 214 0 196 4 C212 10 220 22 226 38Z" fill="#5b4a3e"/><path d="M250 28 C246 8 230 -2 212 0 C228 8 234 20 238 34Z" fill="#85705f"/>
<path d="M226 38 C234 24 254 22 266 32 L302 62 C308 70 304 82 292 84 L268 84 C250 84 230 66 226 38Z" fill="${a}"/>
<path d="M286 84 C288 100 282 112 274 118 C272 106 268 96 270 84Z" fill="${b}"/>
<path d="M303 66 C308 72 304 80 297 82 L292 74Z" fill="#2c1b16"/><ellipse cx="265" cy="48" rx="5" ry="4.5" fill="#1c100c"/><circle cx="266.500" cy="46.500" r="1.300" fill="#fff"/>
<path d="M240 44 C222 46 210 62 212 84 C228 84 244 68 248 52Z" fill="${b}"/>
${TG(222,86,t)}`;

const draw=(sp,breed,tag='')=>{const c=SP[sp][3],[a,b]=c[breed]||Object.values(c)[0];return`<svg viewBox="0 -8 330 256" role="img" aria-label="Drawing of a ${h(SP[sp][0].toLowerCase())} with a yellow tag"><ellipse cx="160" cy="240" rx="118" ry="6" fill="#0003"/>${sp==='buffalo'?ART.cattle(a,b,h(tag),1):ART[sp](a,b,h(tag))}</svg>`};
const pic=a=>draw(a.species,a.breed,a.tag);
const qr=c=>{if(!window.qrcode)return'';try{const q=qrcode(0,'M');q.addData(PAGE+'#d-'+c);q.make();return`<div class="qr" role="img" aria-label="QR code for ${show(c)}">${q.createSvgTag({cellSize:4,margin:0,scalable:true})}</div>`}catch{return''}};
const chip=(x,k='')=>`<span class="chip ${k}">${h(x)}</span>`;
const stat=e=>{const a=M.sealOf(e.id);if(e.changed)return chip('Changed after recording','bad');if(a)return a.proof?.state==='confirmed'?chip('On the blockchain','ok'):chip('Sealed','ok');return e.synced||e.base?chip('Recorded, not sealed yet','warn'):chip('Recorded with no signal','warn')};
const line=e=>{const d=e.d;switch(e.type){
  case'register':return`${SP[d.species][0]}, ${d.breed}, ${d.head>1?pl(d.head,'bird'):d.sex.toLowerCase()}, about ${pl(d.age,'month')} old, ${lab(d.farm)}`;
  case'feed':return`${d.feed}, batch ${d.lot}`;case'vaccinate':return`${d.product}, batch ${d.lot}`;
  case'treat':return`${d.medicine}, ${d.days}-day waiting period, ${d.ok?'recorded by a vet':'needs vet approval'}`;
  case'approve':return M.treats[d.ref]?.medicine||'';case'offer':return`${lab(d.from)} to ${lab(d.to)}`;case'accept':return'The receiver signed too, so both sides agree';
  case'depart':return`${d.count} loaded, ${lab(d.from)} to ${lab(d.to)}`;case'arrive':{const x=M.trips[d.trip];return`${d.count} counted${x?`, ${x.animals.length} left`:''}`}
  case'ante':return d.fit?'Healthy and fit for slaughter':'Not fit for slaughter';
  case'slaughter':return`Carcass ${d.carcass}, ${wt(d.kg)}, ${d.halal?'halal, slaughterer '+d.man:'not halal'}`;case'inspect':return d.pass?'Passed':'Not passed';
  case'batch':return`${d.product}, ${d.cut.toLowerCase()}, ${wt(d.kg)}`;case'halal':return`${d.no}, ${d.by}`;case'halalstop':case'recall':return d.why;
  case'export':return`${d.docs.length} of ${DOCS.length} documents on file`;case'ship':return`${lab(d.from)} to ${lab(d.to)}, at most ${d.limit} °C`;
  case'receive':return`${d.temp} °C on arrival, ${d.ok?'seal unbroken':'seal broken'}`;case'shelf':return`${d.packs} packs, use by ${fd(d.useby)}`}return''};
const history=ev=>`<ol class="tl">${[...ev].reverse().map(e=>`<li><button data-ev="${h(e.id)}"><strong>${h(NAMES[e.type])}</strong>${h(line(e))}<br><small>${ft(e.at)} · ${h(ROLES[e.role])}</small><br>${stat(e)}</button></li>`).join('')}</ol>`;
const card=a=>{const c=clear(a);return`<a class="card goat" href="#animal-${a.code}">${pic(a)}<span><h3>${h(who(a))}</h3><small>${h(a.breed)}, ${h(land(a.farm.c))}</small><br>${a.missing?chip('Missing','bad'):chip(a.status,a.status==='In transit'?'warn':'')}${c.no&&a.status!=='Slaughtered'?chip('Medicine hold','bad'):''}</span></a>`};
const dl=r=>`<dl>${r.map(x=>`<div><dt>${h(x[0])}</dt><dd>${x[3]?x[1]:h(x[1])}<small>${h(x[2]||'')}</small></dd></div>`).join('')}</dl>`;
const trailHtml=b=>`<ul class="trail">${trail(b).map(([n,ok,d])=>`<li><b class="${ok?'ok':ok===false?'bad':'warn'}" aria-hidden="true">${ok?'✓':ok===false?'×':'…'}</b><span>${h(t(n))}<small style="display:block">${h(ok===null?t('Not recorded yet'):ok?d:d||'')}${ok===false?' ✕':''}</small></span></li>`).join('')}</ul>`;

/* ---------- guided journey ---------- */
function story(){
  const g=Object.values(M.a).filter(a=>a.mine).pop(),b=g?.batch&&M.b[g.batch],i=['On farm','At market','In transit','At slaughterhouse','Slaughtered'].indexOf(g?.status),hal=g?g.kill?g.kill.halal:g.species!=='pig':true,s=b?.ship,k=b?.packs[0];
  const steps=[['Farm'],['Register an animal','officer','register',!!g],['Record its vaccination','vet','vaccinate',!!g?.vac.length],['Sell it to the market','farm','offer',!!g?.offer||i>0],
  ['Market and road'],['Accept the handover','agg','accept',i>0],['Load it for the slaughterhouse','driver','depart',i>1],['Count it on arrival','abattoir','arrive',i>2],
  ['Slaughter'],['Check its health before slaughter','inspector','ante',g?.fit!=null],[hal?'Record the halal slaughter':'Record the slaughter','abattoir','slaughter',!!g?.kill],['Inspect the meat','inspector','inspect',g?.pass!=null],
  [hal?'Processing and halal certificate':'Processing'],['Cut and pack a meat batch','process','batch',!!b],...(hal?[['Certify the batch as halal','halal','halal',!!b?.halal]]:[]),
  ['Supermarket'],['Send it chilled to a supermarket','driver','ship',!!s],['Receive it and check the temperature','store','receive',!!s?.done],['Put packs on the shelf','store','shelf',!!k],['Seal all the records','process','anchor',!!k&&!!M.sealOf(b.ev.findLast(e=>e.type==='shelf').id)],['Scan the pack as a shopper','buyer','check',false]];
  return{g,b,k,steps}}
const CAN={officer:['register','feed','treat'],vet:['vaccinate','treat','approve'],farm:['offer','feed','treat','missing','found'],agg:['accept'],driver:['depart','ship'],abattoir:['arrive','slaughter'],inspector:['ante','inspect'],process:['batch','recall'],halal:['halal','halalstop'],export:['export'],store:['receive','shelf'],buyer:['check']};
const DO={register:'Register an animal',feed:'Record feed',vaccinate:'Record a vaccination',treat:'Record a treatment',approve:'Approve a treatment',missing:'Report missing or stolen',found:'Mark as found',offer:'Hand over animals',accept:'Accept a handover',depart:'Load animals for a trip',arrive:'Count an arrival',ante:'Health check before slaughter',slaughter:'Record slaughter',inspect:'Inspect the meat',batch:'Create a meat batch',halal:'Record halal certificate',halalstop:'Suspend a halal certificate',export:'Prepare export file',ship:'Send a chilled delivery',receive:'Receive a delivery',shelf:'Put packs on the shelf',recall:'Recall a batch',check:'Check a QR code'};
const alerts=()=>{const o=[];for(const a of Object.values(M.a)){if(a.status==='Slaughtered')continue;const l='animal-'+a.code;if(a.missing)o.push([`${who(a)} is reported missing or stolen`,l]);if(!a.vac.length)o.push([`${who(a)} has no vaccination on record`,l]);if(a.treats.some(x=>!x.ok))o.push([`${who(a)} has a treatment waiting for a vet`,l])}
  for(const x of Object.values(M.trips)){if(!x.done&&Date.now()-x.at>DAY)o.push([`A trip in ${land(x.to.c)} has not confirmed arrival after a day`,'animal-'+x.animals[0]]);if(x.done&&x.got!==x.animals.length)o.push([`Count difference: ${x.animals.length} left, ${x.got} arrived`,'animal-'+x.animals[0]]);if(x.from.c!==x.to.c&&!x.permit)o.push(['A trip crossed a border with no permit number','animal-'+x.animals[0]])}
  for(const b of Object.values(M.b)){const l='batch-'+b.code;if(b.recall)o.push([`${b.product} batch ${show(b.code)} is recalled`,l]);if(isHalal(b)&&trail(b).some(x=>x[1]===false))o.push([`The halal trail is broken on batch ${show(b.code)}`,l]);if(b.ship?.done&&b.ship.temp>b.ship.limit)o.push([`Batch ${show(b.code)} arrived too warm`,l])}
  return o};
/* what a shopper is told */
function verdict(b,a){const evs=b?uniq([...b.ev,...b.animals.flatMap(c=>M.a[c]?.ev||[])]):a.ev,as=b?b.animals.map(c=>M.a[c]).filter(Boolean):[a],bad=[],q=[];
  if(evs.some(e=>{const s=M.sealOf(e.id);return s&&!s.good}))bad.push('The records no longer match their seal. Something was changed after it was recorded.');
  if(b?.recall)bad.push('This product has been recalled. Do not eat or sell it.');if(a&&!b&&a.missing)bad.push('This animal has been reported missing or stolen.');
  if(b&&isHalal(b)&&trail(b).some(x=>x[1]===false))bad.push('The halal trail is broken.');if(b?.ship?.done&&b.ship.temp>b.ship.limit)bad.push('It was too warm on arrival at the supermarket.');
  if(as.some(x=>!x.vac.length))q.push('vaccination record');if(b){if(as.some(x=>x.pass!==true))q.push('meat inspection');if(isHalal(b)&&!b.halal)q.push('halal certificate');if(!b.packs.length)q.push('supermarket record')}else if(clear(a).no&&!a.kill)q.push('clearance for slaughter');
  if(evs.some(e=>!M.sealOf(e.id)))q.push('seal on the newest records');
  const seals=uniq(evs.map(e=>M.sealOf(e.id)).filter(Boolean)),worst=seals.find(s=>s.proof?.state!=='confirmed')||seals.sort((x,y)=>y.at-x.at)[0];
  return{as,chain:chainOf(worst),r:bad.length?['bad','Warning',bad.map(t).join(' ')]:q.length?['warn','Partly verified',t('Missing')+': '+q.map(t).join(', ')+'.']:['ok','Verified',t('Every record matches its seal, and nothing expected is missing.')]}}

/* ---------- pages ---------- */
const V={
home(){const{g,b,steps}=story(),i=steps.findIndex(s=>s[1]&&!s[3]),n=steps[i],al=alerts();let c=0;
  return`<section class="hero"><div class="wrap"><div class="txt"><h1>${g?`${h(who(g))} is on its way`:'Every animal, from farm to supermarket'}</h1><p>${g?`Next: ${h(n[0].toLowerCase())}. The ${h(ROLES[n[1]].toLowerCase())} signs this step.`:'Choose any livestock in any country. Sign each step as the person who would do it, then scan the pack as a shopper.'}</p><button class="btn tag" data-step="${i}">${h(n[0])}</button></div>${g?pic(g):`<div class="herd">${[['camel','','0108',34],['cattle','White Fulani','0101',32],['sheep','','0107',23],['goat','','0105',22],['chicken','Kuroiler','0110',14]].map(x=>draw(x[0],x[1],x[2]).replace('<svg','<svg style="width:'+x[3]+'%"')).join('')}</div>`}</div></section>
<div class="wrap"><div class="cols"><section><h2>The journey</h2><ol class="steps">${steps.map((s,k)=>s[1]?(c++,`<li class="${s[3]?'done':k===i?'now':''}"><span class="dot">${s[3]?'✓':c}</span><span>${h(s[0])}<br><small>${h(ROLES[s[1]])}</small></span>${k===i?`<button class="btn" data-step="${k}">Start</button>`:'<span></span>'}</li>`):`<h3>${h(s[0])}</h3>`).join('')}</ol></section>
<section><h2>Other tasks for this role</h2><p class="s">You are the ${h(ROLES[S.role].toLowerCase())}. Change the role at the top of the page to see what each person may do.</p><div class="acts">${CAN[S.role].map(a=>`<button class="btn two" data-act="${a}">${DO[a]}</button>`).join('')}</div>
<h2>Needs attention</h2>${al.length?al.map(a=>`<a class="card" style="margin-bottom:8px" href="#${a[1]}">${h(a[0])}</a>`).join(''):'<p>Nothing needs attention.</p>'}<p class="s">These come from fixed rules, not from AI.</p>
<div id="ask" hidden><h2>Ask the records</h2><form id="askf"><label for="askq">Your question</label><input id="askq" autocomplete="off" value="Which animals cannot go to slaughter, and why?"><div class="acts"><button class="btn">Ask Claude</button></div></form><p id="aska" style="white-space:pre-wrap" aria-live="polite"></p><p class="s">AI can be wrong and approves nothing. It uses your Claude plan allowance.</p></div>
<h2>Settings</h2><label for="unit">Weights</label><select id="unit"><option value="kg" ${S.unit==='kg'?'selected':''}>Kilograms</option><option value="lb" ${S.unit==='lb'?'selected':''}>Pounds</option></select>
<p style="margin-top:18px">Everything you add stays in this browser on this device. It is not sent anywhere, so another phone cannot see it. Restarting removes it, and the sample records stay.</p><button class="btn two" data-restart>Restart the demo</button></section></div></div>`},
animals(){const all=Object.values(M.a).reverse(),a=all.filter(x=>!S.f||x.species===S.f);return`<div class="wrap"><h2>${all.length} animals and flocks in ${uniq(all.map(x=>x.farm.c)).length} countries</h2><div class="pills" role="group" aria-label="Filter by species">${[['','All'],...Object.entries(SP).map(([k,v])=>[k,v[0]])].map(([k,v])=>`<button data-f="${k}" aria-pressed="${S.f===k}">${v}</button>`).join('')}</div><div class="acts" style="margin-top:0"><button class="btn" data-act="register">Register an animal</button></div><div class="grid">${a.map(card).join('')||'<p>None yet. Register the first one.</p>'}</div></div>`},
animal(c){const a=M.a[c];if(!a)return V.none(c);const k=clear(a),b=M.b[a.batch];
  return`<div class="wrap"><div class="cols"><section><h2>${h(who(a))} passport</h2><p class="code">${show(c)}</p><div>${a.missing?chip('Reported missing or stolen','bad'):chip(a.status)}${a.kill?'':chip(k.why,k.no?'bad':'ok')}</div><div style="max-width:320px;margin:12px 0">${pic(a)}</div>
${dl([['Breed and sex',a.breed+', '+a.sex.toLowerCase(),'Declared by the farm'],...(a.head>1?[['Flock size',a.head+' birds','Tracked as one group']]:[]),['Age',`About ${pl(a.age,'month')} at registration`,'Known from: '+a.method.toLowerCase()],['Farm of origin',lab(a.farm),'Declared by the farm'],['Now at',a.status==='In transit'?'On the road':lab(a.place),'From signed handovers'],['Official ID',a.official||'None on file',a.official?'Recorded, not checked with the issuer':'This passport is a private reference, not a government ID'],['Feed',a.feed.map(f=>f.feed).join('; ')||'None recorded',''],['Vaccines',a.vac.map(v=>`${v.product}, ${fd(v.at)}`).join('; ')||'None recorded',a.vac.length?'Signed by a vet':'Unknown'],['Medicines',a.treats.map(x=>x.medicine).join('; ')||'None recorded','']])}
${b?`<h2>Where the meat went</h2><a class="card" href="#batch-${b.code}"><h3>${h(b.product)}, batch ${show(b.code)}</h3>${b.packs.map(p=>`${p.packs} packs at ${h(lab(p.store))}`).join('<br>')||'Not in a shop yet'}</a>`:''}</section>
<section><h2>QR tag</h2>${qr(c)}<p class="s">Scan it with a phone camera to open the public page. Codes for animals you add open only on this device.</p><a class="btn two" href="#d-${c}">See what the public sees</a><h2>History</h2>${history(a.ev)}</section></div></div>`},
batches(){const a=Object.values(M.b).reverse();return`<div class="wrap"><h2>Meat batches</h2><div class="acts"><button class="btn" data-act="batch">Create a meat batch</button></div><div class="grid">${a.map(b=>{const hl=isHalal(b),br=hl&&trail(b).some(x=>x[1]===false);return`<a class="card" href="#batch-${b.code}"><h3>${h(b.product)}</h3><p class="code">${show(b.code)}</p>${wt(b.kg)} from ${pl(b.animals.length,'animal')}<br><small>${h(lab(b.place))}</small><br>${b.recall?chip('Recalled','bad'):''}${chip(!hl?'Not halal':br?'Halal trail broken':b.halal?'Halal certificate on file':'Halal, certificate needed',!hl?'':br?'bad':b.halal?'ok':'warn')}</a>`}).join('')}</div></div>`},
batch(c){const b=M.b[c];if(!b)return V.none(c);const s=b.ship,hl=isHalal(b),ab=(a,x)=>`<button class="btn two" data-act="${a}" data-for="${c}">${x||DO[a]}</button>`;
  return`<div class="wrap"><div class="cols"><section><h2>${h(b.product)}, ${h(b.cut.toLowerCase())}</h2><p class="code">${show(c)}</p>${b.recall?`<div class="msg bad">Recalled: ${h(b.recall)}</div>`:''}${dl([['Weight',wt(b.kg),wt(b.animals.reduce((x,k)=>x+(M.a[k]?.kill?.kg||0),0))+' of carcasses went in'],['Now at',lab(b.place),''],['Chilled delivery',s?s.done?`${s.temp} °C on arrival`:'On the road':'Not sent yet',s?`Highest allowed: ${s.limit} °C`:''],['Export file',b.docs?`${b.docs.length} of ${DOCS.length} documents`:'Not started','Needed only when the meat crosses a border']])}
<div class="acts">${hl?ab(b.halal&&!b.halal.stop?'halalstop':'halal'):''}${s?'':ab('ship')}${b.docs?.length===DOCS.length?'':ab('export')}${b.recall?'':ab('recall')}</div>
<h2>Halal trail</h2>${hl?trailHtml(b):'<p>This batch is not halal, and the app will not accept a halal certificate for it.</p>'}
<h2>Animals in this batch</h2><div class="grid">${b.animals.map(k=>M.a[k]?card(M.a[k]):'').join('')}</div></section><section><h2>Supermarket packs</h2>${b.packs.length?b.packs.map(p=>`${qr(p.code)}<p class="code">${show(p.code)}</p><p>${p.packs} packs at ${h(lab(p.store))}</p><a class="btn" href="#d-${p.code}">Scan it as a shopper</a>`).join(''):`<p>No packs yet. The batch has its own code until then.</p><a class="btn two" href="#d-${c}">See the public page</a>`}<h2>History</h2>${history(b.ev)}</section></div></div>`},
check(){return`<div class="wrap"><h2>Check an animal or a meat pack</h2><p>Photograph a QR code from this demo, or type the code printed under it.</p><label for="shot">Photo of a QR code</label><input id="shot" type="file" accept="image/*" capture="environment"><form id="codef"><label for="codei">Passport or pack code</label><input id="codei" autocomplete="off" autocapitalize="characters" placeholder="For example ${show(B.pack)}"><div class="acts"><button class="btn">Check</button><a class="btn two" href="#d-${B.pack}">Use the sample pack</a></div></form><p>Packs from the online record service have their own page. <a href="../">Check one there</a>.</p><p id="codem" role="alert"></p></div>`},
d(c){const p=M.k[c],b=M.b[p?p.batch:c],a=M.a[c];if(!b&&!a)return V.none(c);const{as,r,chain}=verdict(b,a),kill=as.map(x=>x.kill?.at).filter(Boolean),vx=uniq(as.flatMap(x=>x.vac.map(v=>v.product))).join(', ')||t('None recorded'),from=uniq(as.map(x=>area(x.farm,1))).join('; ');
  const rows=b?[['Product',t(b.product)],['Comes from',from],['Slaughtered',kill.length?fd(Math.min(...kill),1):t('Not recorded')],['Meat inspection',t(as.every(x=>x.pass)?'Passed':'Incomplete')],['Vaccines',vx],...(b.ship?.done?[['Temperature on arrival',b.ship.temp+' °C']]:[]),...(p?[['Sold at',lab(p.store)],['Use by',fd(p.useby,1)]]:[])]:[['Animal',t(SP[a.species][0])],['Breed',a.breed],['Comes from',from],['Status',a.missing?t('Warning'):a.status],['Vaccines',vx]];
  return`<div class="wrap" style="max-width:640px"><div class="set"><label for="lang">Language<select id="lang">${Object.entries(LG).map(([k,v])=>`<option value="${k}" ${k===S.lang?'selected':''}>${v}</option>`).join('')}</select></label></div><div lang="${S.lang}" dir="${S.lang==='ar'?'rtl':'ltr'}"><div class="result ${r[0]}"><h1>${h(t(r[1]))}</h1><p>${h(r[2])}</p></div><p class="code"><bdi>${show(c)}</bdi></p><div style="max-width:240px">${pic(as[0])}</div>${dl([...rows.map(x=>[t(x[0]),x[1]]),[t('Blockchain'),chain[0]]])}
${b?`<h2>${h(t('Halal trail'))}</h2>${isHalal(b)?trailHtml(b):`<p>${h(t('This product is not sold as halal.'))}</p>`}`:''}<p class="s">${h(t('Sample data only. This is not a real product or certificate.'))}</p></div>${S.lang==='en'?'<p class="s">A signature shows who made a record, not that the record is true.</p>':'<p class="s">Machine-made translation. A native speaker should check it before real use.</p>'}<div class="acts"><a class="btn two" href="#proof">See how the proof works</a></div></div>`},
none(c){return`<div class="wrap" style="max-width:640px"><div class="result bad"><h1>Not found</h1><p>No animal or pack has the code ${h(show(c))}. Check the code, or treat the tag as unknown.</p></div><a class="btn" href="#check">Try another code</a></div>`},
proof(){const a=M.anchors.at(-1),pend=M.evs.filter(e=>!M.sealOf(e.id)).length,cur=root(M.cover(a).map(i=>M.leaf[i]||sha([])));
  return`<div class="wrap"><h2>Can anyone change a record secretly?</h2><p>Every record gets a fingerprint. All the fingerprints combine into one seal. Once a seal is on the Bitcoin blockchain, which nobody controls, not even LivestockTrace can rewrite the past. No names or places go there, and there is no coin or token to buy.</p>
<div class="cols"><section><div class="result ${a.good?'ok':'bad'}"><h1>${a.good?'Records match':'Change detected'}</h1><p>${a.good?`All ${a.size} sealed records are exactly as they were recorded.`:'One record is different from what was sealed.'}</p></div>
${dl([['Saved seal',`<code>${a.root.slice(0,32)}</code>`,ft(a.at),1],['Seal right now',`<code>${cur.slice(0,32)}</code>`,'Worked out on this phone from the records',1],['Blockchain',chainOf(a)[0],a.proof?'':'The seal catches changes already. The blockchain adds a public date that nobody can move.']])}
<h2>Try it</h2><p>Pretend a dishonest administrator changes a vaccine batch number in the database without telling anyone.</p><div class="acts">${tamper?'<button class="btn" data-tamper="0">Put the record back</button>':'<button class="btn" data-tamper="1">Change a record secretly</button>'}</div>${tamper?`<div class="msg bad">Batch number changed from ${h(tamper.was)} to ${h(tamper.d.lot)}. <a href="#d-${B.pack}">See what a shopper sees now</a></div>`:''}</section>
<section><h2>Seals</h2><p>${pend?`${pl(pend,'record')} not sealed yet.`:'Every record is sealed.'}</p><button class="btn two" data-act="anchor" ${pend?'':'disabled'}>Seal records now</button><div style="margin-top:12px">${[...M.anchors].reverse().slice(0,8).map(x=>`<div class="card" style="margin-bottom:8px"><strong>${ft(x.at)}</strong>, ${x.size} records<br>${chip(x.good?'Matches':'Does not match',x.good?'ok':'bad')}${chip(...chainOf(x))}${x.proof?.ots&&DL?`<br><button class="btn two" style="margin-top:8px" data-ots="${h(x.root)}">Download blockchain proof</button>`:''}</div>`).join('')}</div>
<h2>What else protects the records</h2><ul style="padding-left:20px"><li>Each person signs with a key kept on their own phone.</li><li>Each role can record only its own work.</li><li>A handover needs both sides to sign.</li><li>A stolen animal is flagged, and cannot be sold, moved or slaughtered.</li><li>A tag number cannot be used twice.</li><li>A recall reaches every pack at once.</li></ul></section></div></div>`}};

/* ---------- forms ---------- */
const all=()=>Object.values(M.a),live=a=>!a.kill&&!a.missing;
const pick=(gs,id,one)=>gs.map((a,i)=>`<label class="row"><input type="${one?'radio':'checkbox'}" name="g" value="${a.code}" ${(id?a.code===id:one&&i===0)?'checked':''}><span>${h(who(a))}, ${h(a.breed)}<small style="display:block">${h(a.note||land(a.farm.c))}</small></span></label>`).join('');
const opt=a=>a.map(x=>Array.isArray(x)?`<option value="${h(x[0])}">${h(x[1])}</option>`:`<option>${h(x)}</option>`).join('');
const inp=(n,l,v='',x='')=>`<label for="f-${n}">${l}</label><input id="f-${n}" name="${n}" value="${h(v)}" ${x}>`,sel=(n,l,o)=>`<label for="f-${n}">${l}</label><select id="f-${n}" name="${n}">${opt(o)}</select>`,tick=(n,v,l,c='')=>`<label class="row"><input type="checkbox" name="${n}" value="${v}" ${c}>${l}</label>`,hint=s=>`<p class="s">${s}</p>`;
const num='type="number" inputmode="decimal" required';
const dest=(kind,c)=>uniq([c,...all().map(a=>a.farm.c),...COMMON]).filter(Boolean).map(x=>[x,lab(at(kind,x))]);
const same=(gs)=>{const p=uniq(gs.map(c=>lab(M.a[c].place)));if(p.length>1)throw'Choose animals from one place at a time.';return M.a[gs[0]].place};
const bs=(p,f)=>Object.values(M.b).filter(f).reverse().sort((x,y)=>(y.code===p)-(x.code===p)).map(b=>[b.code,`${b.product}, ${show(b.code)}`]);
const nextTag=()=>String(Math.max(...all().map(a=>+a.tag||0))+1).padStart(4,'0');
const goB=d=>'batch-'+d.batch;
const F={
register:{who:'officer',html:()=>sel('species','Animal',Object.entries(SP).map(([k,v])=>[k,v[0]]))+inp('tag','Number on the tag',nextTag(),'required maxlength="8"')+sel('breed','Breed',[...Object.keys(SP.cattle[3]),OTHER])+`<div id="hd" hidden>${inp('head','Number of birds','500','type="number" min="1" max="1000000"')}</div>`+sel('sex','Sex',['Male','Female','Mixed'])+inp('age','Age in months','12','min="1" max="400" '+num)+sel('method','How the age is known',['Teeth','Birth record',"Keeper's estimate"])+sel('cc','Country',CC.map(c=>[c,land(c)]).sort((a,b)=>a[1].localeCompare(b[1])))+inp('region','State or region','Kano','maxlength="40"')+inp('farm','Farm name','Demo Farm Ten','required maxlength="50"')+inp('official','Official ID, if it has one','','maxlength="40"')+hint('Use invented names in this demo.'),
  init:()=>{const s=$('f-species'),c=$('f-cc');c.value='NG';s.onchange=()=>{$('f-breed').innerHTML=opt([...Object.keys(SP[s.value][3]),OTHER]);$('hd').hidden=s.value!=='chicken'};c.onchange=()=>$('f-region').value=''},
  go:f=>{const tag=f.tag.trim();if(all().some(a=>a.tag===tag))throw'Another animal already has this tag number.';return{code:mk(crnd),tag,species:f.species,breed:f.breed,sex:f.sex,age:+f.age,method:f.method,farm:{n:f.farm.trim(),r:f.region.trim(),c:f.cc},head:f.species==='chicken'?Math.max(1,+f.head||1):1,official:f.official.trim()}},then:d=>'animal-'+d.code},
feed:{list:()=>all().filter(a=>live(a)&&a.status==='On farm'),html:()=>inp('feed','Feed','Hay and grain','required')+inp('lot','Feed batch number','SAMPLE-F-2','required'),go:f=>({animals:f.gs,feed:f.feed,lot:f.lot})},
vaccinate:{who:'vet',list:()=>all().filter(live),html:()=>inp('product','Vaccine','Foot-and-mouth vaccine','required list="vx"')+`<datalist id="vx">${['Foot-and-mouth vaccine','PPR vaccine','Anthrax vaccine','Newcastle disease vaccine','Lumpy skin disease vaccine','Erysipelas vaccine'].map(x=>`<option>${x}</option>`).join('')}</datalist>`+inp('lot','Vaccine batch number','SAMPLE-V-99','required')+inp('dose','Dose','Sample dose','required'),go:f=>({animals:f.gs,product:f.product,lot:f.lot,dose:f.dose})},
treat:{list:()=>all().filter(live),html:()=>inp('medicine','Medicine','Oxytetracycline','required')+inp('dose','Dose','Sample dose','required')+inp('days','Waiting period before slaughter, in days','28','min="0" max="365" '+num)+hint("Sample value. A vet takes the real figure from the medicine's label."),go:f=>({ref:uid(),animals:f.gs,medicine:f.medicine,dose:f.dose,days:+f.days,ok:S.role==='vet'})},
approve:{who:'vet',html:()=>{const x=Object.values(M.treats).filter(x=>!x.ok);return x.length?sel('ref','Reported treatment',x.map(x=>[x.ref,`${x.medicine}, ${x.animals.map(c=>who(M.a[c])).join(', ')}, ${x.days} days`])):null},go:f=>({ref:f.ref}),none:'No treatments are waiting for approval.'},
missing:{who:'farm',one:1,list:()=>all().filter(live),html:()=>hint('The public page will show a warning, and the animal cannot be sold, moved or slaughtered.'),go:f=>({code:f.gs[0]}),then:d=>'d-'+d.code},
found:{who:'farm',one:1,list:()=>all().filter(a=>a.missing&&!a.kill),html:()=>'',go:f=>({code:f.gs[0]}),none:'No animals are missing.'},
offer:{who:'farm',list:()=>all().filter(a=>live(a)&&a.status==='On farm'&&!a.offer),html:id=>sel('to','Hand over to',dest('market',M.a[id]?.farm.c)),go:f=>({ref:uid(),animals:f.gs,from:same(f.gs),to:at('market',f.to)})},
accept:{who:'agg',html:()=>{const o=Object.values(M.offers).filter(o=>!o.done).reverse();return o.length?sel('ref','Handover to accept',o.map(o=>[o.ref,`${o.animals.map(c=>who(M.a[c])).join(', ')} from ${lab(o.from)}`]))+hint('Both sides must sign, so neither can invent a handover alone.'):null},go:f=>{if(M.offers[f.ref].animals.some(c=>M.a[c].missing))throw'Blocked. An animal in this handover is reported missing or stolen.';return{ref:f.ref}},none:'No handovers are waiting.'},
depart:{who:'driver',list:()=>all().filter(a=>live(a)&&a.status==='At market'),html:id=>sel('to','Going to',dest('abattoir',M.a[id]?.place.c))+inp('vehicle','Vehicle','Demo truck 3','required')+inp('permit','Movement or border permit number, if needed',''),go:f=>({trip:uid(),animals:f.gs,from:same(f.gs),to:at('abattoir',f.to),vehicle:f.vehicle,permit:f.permit.trim(),count:f.gs.length})},
arrive:{who:'abattoir',html:()=>{const x=Object.values(M.trips).filter(x=>!x.done).reverse();return x.length?sel('trip','Trip',x.map(x=>[x.trip,`${x.vehicle}, ${x.animals.map(c=>who(M.a[c])).join(', ')}`]))+inp('count','Animals or flocks you counted',x[0].animals.length,'min="0" '+num)+hint('Enter a different number to see a count difference raised.'):null},init:()=>$('f-trip').onchange=e=>$('f-count').value=M.trips[e.target.value].animals.length,go:f=>({trip:f.trip,count:+f.count}),none:'No trips are on the road.'},
ante:{who:'inspector',one:1,list:()=>all().filter(a=>live(a)&&a.status==='At slaughterhouse'&&a.fit==null).map(a=>({...a,note:clear(a).why})),html:()=>sel('fit','Result',[['1','Healthy and fit for slaughter'],['','Not fit for slaughter']]),go:f=>({code:f.gs[0],fit:!!f.fit})},
slaughter:{who:'abattoir',one:1,list:()=>all().filter(a=>live(a)&&a.status==='At slaughterhouse').map(a=>({...a,note:a.fit==null?'Health check not done':a.fit?clear(a).why:'Not fit for slaughter'})),html:id=>sel('kind','Type of slaughter',M.a[id]?.species==='pig'?[['','Not halal']]:[['1','Halal'],['','Not halal']])+`<div id="hl"><p style="margin-top:16px"><strong>Tick each step as it is done</strong></p>${Object.entries(HS).map(([k,v])=>tick('hs',k,v)).join('')}${inp('man','Muslim slaughterer, licence number','SAMPLE-SL-01')}${sel('stun','Stunning',['None','Reversible, animal stayed alive'])}${hint('The steps follow the Codex halal guideline. Certifiers differ on stunning, so it is always shown.')}</div>`+inp('carcass','Carcass number','C-'+(500+M.evs.length),'required')+inp('kg','Carcass weight in kg',SP[M.a[id]?.species||'goat'][2],'step="0.1" min="0.1" max="100000" '+num),
  init:()=>{const k=$('f-kind'),g=()=>$('hl').hidden=!k.value;k.onchange=g;g();$('dlg').querySelectorAll('[name=g]').forEach(r=>r.onchange=()=>$('f-kg').value=SP[M.a[r.value].species][2])},
  go:(f,q)=>{const a=M.a[f.gs[0]],k=clear(a),st=q.getAll('hs');if(a.fit==null)throw'Blocked. An inspector must check its health first.';if(!a.fit)throw'Blocked. The inspector found it not fit for slaughter.';if(k.no)throw'Blocked. '+k.why+'.';if(f.kind&&a.species==='pig')throw'Blocked. Pigs can never enter the halal trail.';if(f.kind&&(st.length<4||!f.man.trim()))throw'Tick all four halal steps and name the slaughterer, or record it as not halal.';return{code:a.code,carcass:f.carcass,kg:+f.kg,halal:!!f.kind,man:f.kind?f.man.trim():'',steps:f.kind?st:[],stun:f.kind?f.stun:''}}},
inspect:{who:'inspector',one:1,list:()=>all().filter(a=>a.kill&&a.pass==null),html:()=>sel('pass','Meat inspection result',[['1','Passed'],['','Not passed']]),go:f=>({code:f.gs[0],pass:!!f.pass})},
batch:{who:'process',list:()=>all().filter(a=>a.pass&&!a.batch).map(a=>({...a,note:wt(a.kill.kg)+(a.kill.halal?', halal':', not halal')})),html:id=>sel('cut','Product form',['Chilled cuts','Chilled carcass','Mince'])+inp('kg','Batch weight in kg',id&&M.a[id]?.kill?(M.a[id].kill.kg*.8).toFixed(1):'10','step="0.1" min="0.1" '+num)+tick('apart','1','The line was cleaned, and halal meat was kept apart from other meat','checked'),
  go:f=>{const as=f.gs.map(c=>M.a[c]);same(f.gs);if(uniq(as.map(a=>a.species)).length>1)throw'Keep one kind of animal in each batch.';if(uniq(as.map(a=>a.kill.halal)).length>1)throw'Blocked. Halal and non-halal meat cannot be mixed in one batch.';const w=as.reduce((s,a)=>s+a.kill.kg,0);if(+f.kg>w)throw`Held for review. The batch weighs more than the ${wt(w)} of carcasses going in.`;return{code:mk(crnd),animals:f.gs,species:as[0].species,product:SP[as[0].species][1],cut:f.cut,kg:+f.kg,apart:!!f.apart}},then:d=>'batch-'+d.code},
halal:{who:'halal',html:p=>{const o=bs(p,b=>isHalal(b)&&(!b.halal||b.halal.stop));return o.length?sel('batch','Batch',o)+inp('no','Certificate number','SAMPLE-HC-0'+(10+Object.keys(M.b).length),'required')+hint('Sample certificate from the Demo Halal Certifier. In real use, an accredited certifier signs in and uploads its own. LivestockTrace never certifies halal itself.'):null},go:f=>{const x=trail(M.b[f.batch]).slice(0,6).find(x=>!x[1]);if(x)throw`Blocked. This step is not met: ${x[0].toLowerCase()}.`;return{batch:f.batch,no:f.no,by:'Demo Halal Certifier',until:Date.now()+180*DAY}},none:'No halal batch needs a certificate.',then:goB},
halalstop:{who:'halal',html:p=>{const o=bs(p,b=>b.halal&&!b.halal.stop);return o.length?sel('batch','Batch',o)+inp('why','Reason','Suspended during review','required'):null},go:f=>({batch:f.batch,why:f.why}),none:'No active certificates.',then:goB},
export:{who:'export',html:p=>{const o=bs(p,b=>1);return o.length?sel('batch','Batch',o)+`<p style="margin-top:16px"><strong>Documents on file</strong></p>${DOCS.map(d=>tick('docs',d,d,(M.b[o[0][0]].docs||[]).includes(d)?'checked':'')).join('')}`+hint("Sample checklist, not any country's rules. The importing country's authority sets the real list."):null},init:()=>$('f-batch').onchange=e=>$('dlg').querySelectorAll('[name=docs]').forEach(c=>c.checked=(M.b[e.target.value].docs||[]).includes(c.value)),go:(f,q)=>({batch:f.batch,docs:q.getAll('docs')}),none:'Create a meat batch first.',then:goB},
ship:{who:'driver',html:p=>{const o=bs(p,b=>!b.ship&&!b.recall);return o.length?sel('batch','Batch',o)+sel('to','Supermarket',dest('store',M.b[o[0][0]].place.c))+inp('limit','Highest allowed temperature, °C','4','step="0.1" '+num)+inp('vehicle','Vehicle','Demo chilled truck 4','required')+tick('apart','1','Kept apart from non-halal goods','checked')+hint('If the supermarket is in another country, the export file must be complete first.'):null},go:f=>{const b=M.b[f.batch];if(b.place.c!==f.to&&(b.docs||[]).length<DOCS.length)throw`Blocked. This delivery goes from ${land(b.place.c)} to ${land(f.to)}, and its export file is not complete. Open the batch to prepare it, or choose a supermarket in ${land(b.place.c)}.`;return{ship:uid(),batch:f.batch,from:b.place,to:at('store',f.to),limit:+f.limit,vehicle:f.vehicle,apart:!!f.apart}},none:'No batch is ready to send.',then:goB},
receive:{who:'store',html:p=>{const o=Object.values(M.ships).filter(x=>!x.done).reverse();return o.length?sel('ship','Delivery',o.map(x=>[x.ship,`${M.b[x.batch].product}, ${show(x.batch)}, to ${lab(x.to)}`]))+inp('temp','Temperature on arrival, °C','3','step="0.1" '+num)+tick('ok','1','The delivery seal is unbroken','checked')+hint('Enter a temperature above the limit to see a warning reach the shopper.'):null},go:f=>({ship:f.ship,temp:+f.temp,ok:!!f.ok}),none:'No deliveries are on the road.'},
shelf:{who:'store',html:p=>{const o=bs(p,b=>b.ship?.done&&!b.recall);return o.length?sel('batch','Batch',o)+inp('packs','Number of packs','40','min="1" '+num)+inp('days','Days until the use-by date','7','min="1" max="400" '+num)+tick('apart','1','Displayed apart from non-halal meat','checked'):null},go:f=>{const s=M.b[f.batch].ship;if(s.temp>s.limit)throw'Blocked. This delivery arrived too warm to sell.';if(!s.ok)throw'Blocked. The delivery seal was broken.';return{code:mk(crnd),batch:f.batch,packs:+f.packs,useby:Date.now()+f.days*DAY,apart:!!f.apart}},none:'No delivery has been received yet.',then:goB},
recall:{who:'process',html:p=>{const o=bs(p,b=>!b.recall);return o.length?sel('batch','Batch',o)+inp('why','Reason','Sample recall test','required')+hint('Every pack from this batch will show a warning at once.'):null},go:f=>({batch:f.batch,why:f.why}),none:'No batches to recall.',then:goB}};
let open=null,fromStep=false,DL=null;
function form(a,id){
  if(a==='check'){const{k}=story();location.hash=fromStep&&k?'d-'+k.code:'check';return}
  if(a==='anchor'){anchor();return}
  const f=F[a];if(f.who&&!CAN[S.role].includes(a)){S.role=f.who;keep();head()}
  const gs=f.list?f.list():null,x=f.html(gs&&!id&&f.one?gs[0]?.code:id),none=x===null||gs&&!gs.length;open={a,id};
  $('dlg').innerHTML=`<form id="ff"><h2 style="margin-top:0">${DO[a]}</h2><p class="s">Signing as: ${h(ROLES[S.role].toLowerCase())}</p>${none?`<p>${h(f.none||'No animals are ready for this step.')}</p>`:(gs?pick(gs,id,f.one):'')+x}<p id="ferr" role="alert"></p><div class="acts">${none?'':'<button class="btn">Sign and save</button>'}<button type="button" class="btn two" data-close>${none?'Close':'Cancel'}</button></div></form>`;
  if(!$('dlg').open)$('dlg').showModal();if(none)return;f.init?.();
  $('ff').onsubmit=async e=>{e.preventDefault();const q=new FormData(e.target),v=Object.fromEntries(q);v.gs=q.getAll('g');
    try{if(gs&&!v.gs.length)throw'Choose at least one animal.';const d=f.go(v,q);if(e.submitter)e.submitter.disabled=true;open=null;$('dlg').close();await record(a,d);toast(S.net?'Signed and saved.':'Signed and kept on this phone until the signal returns.');if(f.then&&!fromStep)location.hash=f.then(d);fromStep=false}
    catch(m){$('ferr').innerHTML=`<span class="msg bad" style="display:block">${h(typeof m==='string'?m:'Something went wrong. Try again.')}</span>`;$('ferr').scrollIntoView({block:'nearest'})}}}
async function anchor(){if(!S.net){toast('Turn the signal back on first. Records are sealed after they are sent.');return}if(tamper){toast('Put the changed record back first.');return}
  const add=added().filter(e=>e.type!=='anchor');await record('anchor',{n:B.ev.length,ids:add.map(e=>e.id),root:root([...B.ev,...add].map(leaf))},'process');toast('Records sealed.')}
async function detail(id){const e=M.byId[id],a=M.sealOf(id),L=M.leaf[id];let p=null,ok=null;if(a){const c=M.cover(a);p=path(c.indexOf(id),c.map(i=>M.leaf[i]));ok=climb(L,p)===a.root}
  const s=e.sig?await sigOk(e):null;
  $('dlg').innerHTML=`<h2 style="margin-top:0">${h(NAMES[e.type])}</h2><p>${h(line(e))}</p>${dl([['Recorded by',ROLES[e.role],ft(e.at)],['Signature',e.base?'Sample record, not signed':s?'Valid':e.sig?'Does not match':'Not available in this browser',e.base?'Records you add are signed on your phone':'Signed with a key held on the phone that made it'],['Fingerprint',`<code>${L}</code>`,'',1],['Seal',a?ft(a.at)+(ok?', matches':', does not match'):'Not sealed yet',a?`Checked in ${p.length} steps against ${a.size} records`:''],['Blockchain',chainOf(a)[0],'']])}<div class="acts">${a?'<button class="btn two" data-copy>Copy proof</button>':''}<button class="btn" data-close>Close</button></div>`;
  $('dlg').showModal();const c=$('dlg').querySelector('[data-copy]');if(c)c.onclick=()=>navigator.clipboard.writeText(JSON.stringify({note:'Demonstration proof, sample data',record:body(e),salt:e.salt,fingerprint:L,path:p,seal:a.root,sealed:new Date(a.at).toISOString(),bitcoin:a.proof?.state==='confirmed'?{block:a.proof.block}:null,signature:e.sig||null,publicKey:e.pub||null},null,1)).then(()=>toast('Proof copied.'),()=>toast('Copying is not allowed here.'))}

/* ---------- shell ---------- */
let tt;const toast=m=>{$('toast').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('toast').textContent='',3200)};
const ICON={home:'<path d="M3 11l9-7 9 7v9H3zM9 20v-6h6v6"/>',animals:'<path d="M4 4h10l6 8-6 8H4zM8.500 12h.01"/>',check:'<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10"/>',batches:'<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>',proof:'<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5"/>'};
const TITLE={home:'Home',animals:'Animals',check:'Check',batches:'Batches',proof:'Proof'};
function head(){$('roleBtn').textContent='Role: '+ROLES[S.role];const w=waiting();$('netBtn').textContent=S.net?saveErr&&w?`${w} saved on phone only`:'Signal on':`No signal${w?`, ${w} waiting`:''}`;$('netBtn').setAttribute('aria-pressed',!S.net)}
const route=()=>{const[p,c]=(location.hash.slice(1)||'home').split('-');return[V[p]&&p!=='none'?p:'home',clean(c||'')]};
let last='';
function render(){build();head();const[p,c]=route();const tab={animal:'animals',batch:'batches',d:'check'}[p]||p;
  $('nav').innerHTML=Object.keys(TITLE).map(k=>`<a href="#${k}" ${k===tab?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${TITLE[k]}</a>`).join('');
  const old={};document.querySelectorAll('#app input:not([type=file])').forEach(i=>old[i.id]=i.value);const foc=document.activeElement?.id,ans=$('aska')?.textContent;
  $('app').innerHTML=V[p](c);
  if(last===location.hash){for(const i in old)if($(i))$(i).value=old[i];if(foc)$(foc)?.focus();if(ans&&$('aska'))$('aska').textContent=ans}else if(last!==''||location.hash)scrollTo(0,0);
  last=location.hash;if(sample2&&$('ask'))$('ask').hidden=false}
let sample2=null;
document.addEventListener('click',e=>{const t=e.target.closest('button,a');if(!t)return;const d=t.dataset;
  if(d.step!=null){const{g,b,steps}=story(),s=steps[d.step];S.role=s[1];keep();head();fromStep=true;const a=s[2];form(a,['halal','ship','receive','shelf'].includes(a)?b?.code:g?.code)}
  else if(d.act){fromStep=false;form(d.act,d.for)}
  else if(d.ev)detail(d.ev);
  else if(d.f!=null){S.f=d.f;keep();render()}
  else if(d.ots)DL?.save({filename:'livestocktrace-seal.ots',data:new Blob([Uint8Array.from(atob(PR[d.ots].ots),c=>c.charCodeAt(0))])}).catch(()=>toast('The file was not saved.'));
  else if('close'in d){open=null;$('dlg').close()}
  else if(d.tamper){const v=B.ev.find(e=>e.type==='vaccinate');tamper=+d.tamper?{id:v.id,was:v.d.lot,d:{...v.d,lot:'CHANGED-99'}}:null;render()}
  else if('restart'in d){$('dlg').innerHTML=`<h2 style="margin-top:0">Restart the demo?</h2><p>Every animal and record you added in this browser will be removed. The sample records stay.</p><div class="acts"><button class="btn" id="yes">Restart</button><button class="btn two" data-close>Cancel</button></div>`;$('dlg').showModal();$('yes').onclick=()=>{$('dlg').close();restart()}}});
$('roleBtn').onclick=()=>{$('dlg').innerHTML=`<h2 style="margin-top:0">Who are you in this demo?</h2>${Object.entries(ROLES).map(([k,v])=>`<label class="row"><input type="radio" name="r" value="${k}" ${k===S.role?'checked':''}>${v}</label>`).join('')}<div class="acts"><button class="btn" data-close>Done</button></div>`;$('dlg').showModal();$('dlg').querySelectorAll('[name=r]').forEach(r=>r.onchange=()=>{S.role=r.value;keep();render()})};
$('netBtn').onclick=()=>{S.net=!S.net;keep();render();if(S.net){toast('Signal back.');sync()}else toast('No signal. You can keep working, and records stay on this phone.')};
$('dlg').addEventListener('cancel',()=>open=null);
document.addEventListener('submit',e=>{
  if(e.target.id==='codef'){e.preventDefault();const c=clean($('codei').value);if(c.length!==11||[...c].some(x=>!AB.includes(x))||chk(c.slice(0,10))!==c[10]){$('codem').textContent='That code has a typing mistake. It should have 11 letters and digits.';return}location.hash='d-'+c}
  if(e.target.id==='askf'){e.preventDefault();ask()}});
document.addEventListener('change',async e=>{if(e.target.id==='unit'||e.target.id==='lang'){S[e.target.id]=e.target.value;keep();render();return}
  if(e.target.id!=='shot'||!e.target.files[0])return;const m=$('codem');m.textContent='Reading the photo...';
  try{if(!window.jsQR)await new Promise((y,n)=>{const s=document.createElement('script');s.src='../lib/jsQR.js';s.onload=y;s.onerror=n;document.head.append(s)});
    const b=await createImageBitmap(e.target.files[0]);let r=null;for(const max of[900,1600,500]){const k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;const x=c.getContext('2d');x.drawImage(b,0,0,c.width,c.height);const i=x.getImageData(0,0,c.width,c.height);r=jsQR(i.data,i.width,i.height);if(r)break}
    const k=r&&/#d-([0-9A-Z]{11})$/i.exec(r.data);if(k)location.hash='d-'+k[1].toUpperCase();else m.textContent=r?'That QR code is not from this demo.':'No QR code found. Move closer and keep it sharp.'}catch{m.textContent='The photo could not be read. Type the code instead.'}});
async function ask(){const o=$('aska'),q=$('askq').value.trim();if(!q||!sample2)return;o.textContent='Thinking...';
  const rec=all().map(a=>({animal:who(a),breed:a.breed,head:a.head,farm:lab(a.farm),status:a.missing?'missing or stolen':a.status,nowAt:lab(a.place),vaccines:a.vac.map(v=>v.product+' '+fd(v.at)),medicineHold:clear(a).why,slaughter:a.kill?{date:fd(a.kill.at),kg:a.kill.kg,halal:a.kill.halal}:null,batch:a.batch&&show(a.batch)})),bz=Object.values(M.b).map(b=>({code:show(b.code),product:b.product,kg:b.kg,animals:b.animals.map(c=>who(M.a[c])),at:lab(b.place),halalTrail:isHalal(b)?trail(b).map(x=>x[0]+': '+(x[1]===null?'not yet':x[1]?'yes':'NO')):'not halal',arrivalTemp:b.ship?.temp,packs:b.packs.map(p=>p.packs+' packs, use by '+fd(p.useby)),recalled:b.recall}));
  try{const r=await sample2(`You answer questions about sample livestock records in a demonstration. Use only the records below. If they do not hold the answer, say so. Name animals by kind and tag number. Answer in plain sentences, under 90 words, with no markdown. Never give veterinary or halal approval. Today is ${fd(Date.now())}.\nANIMALS: ${JSON.stringify(rec)}\nBATCHES: ${JSON.stringify(bz)}\nALERTS: ${JSON.stringify(alerts().map(a=>a[0]))}\nQUESTION: ${q}`,{onText:({text})=>{const x=$('aska');if(x)x.textContent=text},cache:false});const x=$('aska');if(x)x.textContent=r.text}
  catch(e){const x=$('aska');if(x)x.textContent=e?.code==='rate_limited'?'Claude is busy or your allowance is used up. Try again later.':'Claude could not answer here.'}}
addEventListener('hashchange',()=>{if(location.hash!==last)render()});
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({open:open&&$('dlg').open?{...open,step:fromStep,v:[...$('dlg').querySelectorAll('input,select')].map(i=>[i.name,i.value,i.checked])}:null}));
const start=d=>{render();if(d?.open&&F[d.open.a]){form(d.open.a,d.open.id);fromStep=d.open.step;[...$('dlg').querySelectorAll('input,select')].forEach((i,k)=>{const v=d.open.v[k];if(v&&v[0]===i.name){if(/radio|checkbox/.test(i.type))i.checked=v[2]&&v[1]===i.value;else i.value=v[1]}})}
  connect();window.claude?.use?.('downloads').then(d=>{DL=d;if(d)render()}).catch(()=>{});window.claude?.use?.('sample').then(s=>{sample2=s;if(s&&$('ask'))$('ask').hidden=false}).catch(()=>{})};
hot?.ready?hot.ready(start):start(hot?.data);
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
