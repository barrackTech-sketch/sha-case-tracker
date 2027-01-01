import './public-language.css';

const sw = {
  'Live service statistics':'Takwimu za huduma za sasa','Total cases handled':'Jumla ya kesi zilizoshughulikiwa','Cases resolved':'Kesi zilizotatuliwa','Officers on duty now':'Maafisa walio kazini sasa','Cases handled this month':'Kesi zilizoshughulikiwa mwezi huu','Every case gets a reference number you can track.':'Kila kesi hupata nambari ya kumbukumbu unayoweza kufuatilia.',
  'Meet the Afyalink Team':'Kutana na Timu ya Afyalink','On Duty Now':'Yupo Kazini Sasa','Off Duty':'Hayuko Kazini','Our Team':'Timu Yetu',
  'Work With Us':'Fanya Kazi Nasi','Join the Afyalink Team':'Jiunge na Timu ya Afyalink',
  'Apply Now':'Tuma Maombi','Track My Application':'Fuatilia Maombi Yangu','Apply for this Position':'Tuma Maombi ya Nafasi Hii',
  'Book an Appointment':'Weka Miadi','Preferred Date':'Tarehe Unayopendelea','Preferred Time':'Muda Unaopendelea',
  'Appointment received. We will call you to confirm.':'Miadi imepokelewa. Tutakupigia simu kuthibitisha.',
  'Select a time':'Chagua muda','Submitting appointment.':'Inatuma miadi.','Gallery':'Matunzio','Our Partners':'Washirika Wetu',
  "How do I register for SHA?": "Ninawezaje kujisajili kwa SHA?",
  "Come to our desk at JOOTRH with your National ID and phone, or submit Request Help and we will call you.": "Kuja dawati letu JOOTRH na kitambulisho chako na simu, au tuma Omba Msaada tutakupigia.",
  "Can I add my children to SHA?": "Ninaweza kuwaongeza watoto wangu kwa SHA?",
  "Yes. Bring their birth certificates and we will add them as dependants.": "Ndiyo. Leta vyeti vyao vya kuzaliwa tutawaongeza.",
  "What if I do not have a National ID?": "Nifanye nini ikiwa sina kitambulisho cha taifa?",
  "We also help with ID applications at our desk. Bring your birth certificate.": "Tunasaidia pia maombi ya kitambulisho. Leta cheti chako cha kuzaliwa.",
  "How much do Afyalink services cost?": "Huduma za Afyalink zinagharimu kiasi gani?",
  "Our guidance is free. Official government charges, where they apply, will be explained before you pay.": "Mwongozo wetu ni bure. Ada rasmi za serikali, zikiwepo, tutakueleza kabla ya kulipa.",
  "Where are you located?": "Mko wapi?",
  "JOOTRH, Jaramogi Oginga Odinga Teaching and Referral Hospital, Kisumu. We operate 24/7.": "JOOTRH, Kisumu. Tunafanya kazi saa 24 kila siku.",
  "Can you help me on phone?": "Mnaweza kunisaidia kwa simu?",
  "Yes. Call 0743162843 or 0712691911, or tap the WhatsApp button.": "Ndiyo. Piga 0743162843 au 0712691911, au bonyeza kitufe cha WhatsApp.",
  "Frequently Asked Questions": "Maswali Yanayoulizwa Mara kwa Mara",
  "Privacy Policy": "Sera ya Faragha",
  'Open':'Fungua','No waiting':'Hakuna kusubiri','15 minutes':'Dakika 15','30 minutes':'Dakika 30','1 hour+':'Saa 1 au zaidi',
  'WhatsApp':'WhatsApp','Choose a WhatsApp line':'Chagua namba ya WhatsApp','Chat on WhatsApp':'Sogea kwenye WhatsApp',
  'Zoom in':'Kuza','Zoom out':'Punguza','Close':'Funga','Install Afyalink':'Sakinisha Afyalink',
  'Open your browser menu and choose Install app or Add to Home Screen.':'Fungua menyu ya kivinjari na uchague Sakinisha programu au Ongeza kwenye Skrini ya Nyumbani.',
  'Open JOOTRH services poster full screen':'Fungua bango la huduma za JOOTRH kwa skrini nzima',
  'Citizen Support':'Msaada kwa Wananchi','Officer Login':'Kuingia kwa Afisa','Sign in securely →':'Ingia kwa Usalama →','Home':'Nyumbani','Videos':'Video','Notifications':'Taarifa','No notifications at this time.':'Hakuna taarifa kwa sasa',
  'Notifications could not be loaded. Please try again later.':'Taarifa hazikuweza kupakiwa. Tafadhali jaribu tena baadaye.',
  'Request Help':'Omba Msaada','Leave your details and an Afyalink officer will call you.':'Acha maelezo yako na afisa wa Afyalink atakupigia simu.',
  'Full Name':'Jina Kamili','Phone Number':'Namba ya Simu','Service Needed':'Huduma Unayohitaji','Message (optional)':'Ujumbe (si lazima)',
  'Select a service':'Chagua huduma','Submit request':'Tuma','Submit':'Tuma','SHA Registration':'Usajili wa SHA','SHA Payment':'Malipo ya SHA',
  'National ID':'Kitambulisho cha Taifa','Birth Certificate':'Cheti cha Kuzaliwa','Temporary ID':'Kitambulisho cha Muda','Baptismal Card':'Kadi ya Ubatizo','Other':'Nyingine',
  'Submitting request…':'Inatuma ombi…','Thank you. An Afyalink officer will call you shortly.':'Asante. Afisa wa Afyalink atakupigia simu hivi karibuni.',
  'Enter your name, a valid Kenyan phone number and a service.':'Weka jina lako, namba halali ya simu ya Kenya na huduma.',
  'Request could not be submitted. Please try again.':'Ombi halikutumwa. Tafadhali jaribu tena.',
  'What to Carry':'Vitakavyohitajika','Check documents needed before you come to JOOTRH':'Angalia nyaraka zinazohitajika kabla ya kuja JOOTRH',
  'Request Help With This':'Omba Msaada wa Huduma Hii','New':'Mpya','Replacement':'Kubadilisha',
  'Phone number registered in your name':'Namba ya simu iliyosajiliwa kwa jina lako','Birth certificates for children to be added':'Vyeti vya kuzaliwa vya watoto wanaoongezwa',
  'Spouse ID if adding spouse':'Kitambulisho cha mwenzi ikiwa unamuongeza','Original birth certificate':'Cheti halisi cha kuzaliwa',
  'Parents ID copies':'Nakala za vitambulisho vya wazazi','School leaving certificate if available':'Cheti cha kuacha shule ikiwa kipo',
  'Chief letter if required':'Barua ya chifu ikihitajika','Police abstract':'Hati ya polisi','Copy of lost ID if available':'Nakala ya kitambulisho kilichopotea ikiwa ipo',
  'KSh payment as advised at the desk':'Malipo ya KSh kama utakavyoelekezwa kwenye dawati','Notification of birth from hospital':'Taarifa ya kuzaliwa kutoka hospitalini',
  'Mother ID copy':'Nakala ya kitambulisho cha mama','Father ID copy if available':'Nakala ya kitambulisho cha baba ikiwa ipo',
  'National ID or waiting card':'Kitambulisho cha taifa au kadi ya kusubiri','Passport photo if requested':'Picha ya pasipoti ikiombwa',
  'Child birth certificate or notification':'Cheti au taarifa ya kuzaliwa kwa mtoto','Parents details':'Maelezo ya wazazi','Godparent details':'Maelezo ya wazazi wa ubatizo',
  'ABOUT US':'KUHUSU SISI','About Us':'Kuhusu Sisi','Our Mission':'Dhamira Yetu','Our Vision':'Maono Yetu','What We Do':'Tunachofanya',
  'Our Services':'Huduma Zetu','Our Current Station':'Kituo Chetu cha Sasa','Our Impact':'Athari Zetu','Contact Us':'Wasiliana Nasi',
  'More about our work':'Zaidi kuhusu kazi yetu','Current Station / Location':'Kituo cha Sasa','Get Directions':'Pata Maelekezo',
  'Operating Hours':'Saa za Kazi','Email Us':'Tutumie Barua Pepe','Operation Line 1':'Namba ya Huduma 1','Operation Line 2':'Namba ya Huduma 2',
  'Afyalink Services Now Available at JOOTRH':'Huduma za Afyalink Sasa Zinapatikana JOOTRH',
  'Convenient One-Stop Service Desk for Healthcare & Civil Registration':'Dawati Rahisi la Huduma za Afya na Usajili wa Kiraia',
  'Together for Better Healthcare.':'Pamoja kwa Afya Bora.','Linking You to Better Healthcare and Essential Services':'Tunakuunganisha na Huduma Bora za Afya na Huduma Muhimu',
  'Registrar of Persons Services':'Huduma za Usajili wa Watu','Afyalink & Health Insurance Services':'Huduma za Afyalink na Bima ya Afya',
  'Baptismal Cards':'Kadi za Ubatizo','Other Civil Services':'Huduma Nyingine za Kiraia',
  'National Identification & Civil Documentation':'Utambulisho wa Taifa na Nyaraka za Kiraia',
  'National Identity Cards (IDs) - New Applications & Replacements':'Vitambulisho vya Taifa - Maombi Mapya na Mbadala',
  'Birth Certificates - Applications & Processing':'Vyeti vya Kuzaliwa - Maombi na Uchakataji','Temporary ID Cards':'Vitambulisho vya Muda',
  'Other Civil Registration Services':'Huduma Nyingine za Usajili wa Kiraia','Social Health Authority (SHA) Support':'Msaada wa Mamlaka ya Afya ya Kijamii (SHA)',
  'SHA Registration Guidance & Facilitation':'Mwongozo na Msaada wa Usajili wa SHA','SHA Contribution Payment Facilitation':'Msaada wa Malipo ya Michango ya SHA',
  'Health Insurance Enrolment Assistance':'Msaada wa Kujiunga na Bima ya Afya','Insurance Advisory & Benefit Verification':'Ushauri wa Bima na Uthibitishaji wa Manufaa',
  'Understanding Insurance Requirements':'Kuelewa Mahitaji ya Bima','Application and Processing':'Maombi na Uchakataji',
  'General Support and Assistance':'Msaada wa Jumla','Document Guidance':'Mwongozo wa Nyaraka','Registration Support Services':'Huduma za Msaada wa Usajili',
  'Open Now at JOOTRH':'Tumefungua Sasa JOOTRH','Busy':'Tuna Watu Wengi','Busy at JOOTRH':'Tuna Watu Wengi','Closed':'Tumefunga','Waiting:':'Kusubiri:',
  'Success Stories':'Hadithi za Mafanikio','No success stories at this time.':'Hakuna hadithi za mafanikio kwa sasa.',
  'Success stories are temporarily unavailable.':'Hadithi hazipatikani kwa sasa.','Loading stories…':'Inapakia hadithi…',
  'No videos at this time.':'Hakuna video kwa sasa.','Play video':'Cheza video','Loading videos…':'Inapakia video…','Retry':'Jaribu tena',
  'Videos could not be loaded. Please try again.':'Video hazikuweza kupakiwa. Tafadhali jaribu tena.',
  'Install Afyalink App':'Sakinisha Programu ya Afyalink','Officer Access':'Ufikiaji wa Afisa','Chat on WhatsApp':'Sogoa kwenye WhatsApp',
  'Welcome to Afyalink. View the latest announcements below.':'Karibu Afyalink. Tazama matangazo mapya hapa chini.',
  'Chat on':'Sogea na','Close':'Funga','Tap Share, then Add to Home Screen.':'Gusa Shiriki, kisha Ongeza kwenye Skrini ya Nyumbani.',
};
const original = new WeakMap();
const skipped = '.cn-notice,.story-card,.public-video-card h2,.public-video-card p,.about-who p,.about-who strong,.about-block p,.about-more p,.about-more li,.about-station-details p,.about-station-phones,.about-stat-grid,.about-contact-strip a,.about-contact-strip strong,.about-org-name,.gallery-caption,.team-card .op-card-heading,.team-card .op-team-content,script,style';
const root = document.getElementById('loginGate');
let lang = 'en'; try { lang = localStorage.getItem('afyalink-language') === 'sw' ? 'sw' : 'en'; } catch {}
function translated(base) {
  const trimmed = base.trim();
  if (sw[trimmed]) return lang === 'sw' ? base.replace(trimmed, sw[trimmed]) : base;
  if (lang === 'sw' && trimmed.startsWith('Waiting: ')) {
    const wait = trimmed.slice(9); return base.replace(trimmed, 'Kusubiri: ' + (sw[wait] || wait));
  }
  return base;
}
function translateText(node) {
  if (node.parentElement?.closest(skipped)) return;
  let base = original.get(node);
  if (base == null) { base = node.nodeValue; original.set(node, base); }
  const value = translated(base);
  if (node.nodeValue !== value) node.nodeValue = value;
}
function translateTree(node) {
  if (node.nodeType === Node.TEXT_NODE) { translateText(node); return; }
  if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skipped)) return;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateText(walker.currentNode);
}
if (root) {
  const header = root.querySelector('.brand-public-header');
  if (header) {
    const toggle = document.createElement('div'); toggle.className = 'public-language'; toggle.setAttribute('aria-label', 'Language');
    const buttons = ['en','sw'].map(code => {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = code.toUpperCase(); button.lang = code;
      button.onclick = () => { lang = code; try { localStorage.setItem('afyalink-language', code); } catch {} apply(); }; toggle.append(button); return button;
    });
    header.append(toggle);
    function apply() {
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.lang === lang)));
      translateTree(root);
      document.querySelectorAll('.dh-chat-dialog,.install-instructions,.about-poster-viewer').forEach(translateTree);
    }
    apply();
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData') translateText(record.target);
        else record.addedNodes.forEach(translateTree);
      }
    }).observe(root, { subtree: true, childList: true, characterData: true });
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE && node.matches('.dh-chat-dialog,.install-instructions,.about-poster-viewer')) translateTree(node);
      }
    }).observe(document.body, { childList: true });
  }
}

