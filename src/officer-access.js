import './officer-access.css';

const path = location.pathname.replace(/\/+$/, '') || '/';
const gate = document.getElementById('loginGate');
if (['/officer','/admin'].includes(path) && gate) {
  document.getElementById('publicHomePanel').hidden = true;
  document.getElementById('loginPanel').hidden = false;
}
if (path === '/officer-access' && gate) {
  const questions = [
    ['What is our current station?', ['JOOTRH, Kisumu', 'Kenyatta National Hospital', 'Moi Teaching and Referral Hospital']],
    ['What does SHA stand for?', ['Social Health Authority', 'Society Health Association', 'Social Hospital Agency']],
    ['What is the name of our organisation?', ['Afyalink', 'Afya Bora', 'HealthLink Kenya']],
  ];
  const card = document.createElement('main'); card.className = 'access-card';
  const label = document.createElement('div'); label.className = 'access-label'; label.textContent = 'Afyalink';
  const title = document.createElement('h1'); title.textContent = 'Officer Access';
  const intro = document.createElement('p'); intro.textContent = 'Answer the questions to continue to officer login.';
  const form = document.createElement('form');
  questions.forEach(([question, options], index) => {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend'); legend.textContent = (index + 1) + '. ' + question; group.append(legend);
    const shuffled = [...options];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    shuffled.forEach(option => {
      const choice = document.createElement('label'); choice.className = 'access-choice';
      const input = document.createElement('input'); input.type = 'radio'; input.name = 'question-' + index; input.value = option; input.required = true;
      choice.append(input, document.createTextNode(option)); group.append(choice);
    });
    form.append(group);
  });
  const error = document.createElement('p'); error.className = 'access-error'; error.setAttribute('role', 'alert');
  const submit = document.createElement('button'); submit.type = 'submit'; submit.textContent = 'Continue';
  form.append(error, submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const answers = new FormData(form);
    if (questions.every(([, options], index) => answers.get('question-' + index) === options[0])) {
      location.assign('/officer');
    } else error.textContent = 'Some answers are incorrect. Try again.';
  });
  card.append(label, title, intro, form); document.body.append(card);
}

