import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
let questions = [];
let activeSubject = 'Toutes';
let isAdmin = false;

$('yearNow').textContent = new Date().getFullYear();

function escapeHtml(value='') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function setNotice(message='') { $('notice').textContent = message; }

async function loadQuestions() {
  if (!configured) {
    $('count').textContent = 'Configuration nécessaire';
    $('questionList').innerHTML = '<div class="empty">Le site est prêt, mais il faut connecter la base de données Supabase. Suivez le fichier README.</div>';
    return;
  }
  const { data, error } = await supabase.from('questions').select('*').order('created_at', { ascending: false });
  if (error) { setNotice('Impossible de charger les questions : ' + error.message); return; }
  questions = data || [];
  renderQuestions();
  renderAdminList();
}
function filteredQuestions() {
  const term = $('search').value.trim().toLowerCase();
  const exam = $('examFilter').value;
  const year = $('yearFilter').value;
  return questions.filter(q =>
    (activeSubject === 'Toutes' || q.subject === activeSubject) &&
    (!exam || q.exam === exam) && (!year || String(q.year) === year) &&
    (!term || (q.question + ' ' + q.answer + ' ' + q.subject).toLowerCase().includes(term))
  );
}
function renderQuestions() {
  const list = filteredQuestions();
  $('count').textContent = `${list.length} question(s)`;
  const years = [...new Set(questions.map(q => String(q.year)))].sort((a,b)=>b-a);
  const oldYear = $('yearFilter').value;
  $('yearFilter').innerHTML = '<option value="">Toutes les années</option>' + years.map(y=>`<option>${escapeHtml(y)}</option>`).join('');
  $('yearFilter').value = years.includes(oldYear) ? oldYear : '';
  $('questionList').innerHTML = list.length ? list.map(q => `
    <article class="q-card">
      <div class="q-meta"><span class="pill">${escapeHtml(q.subject)}</span><span class="pill">${escapeHtml(q.exam)}</span><span class="pill">${escapeHtml(q.year)}</span><span class="pill">QROC</span></div>
      <h3>${escapeHtml(q.question)}</h3>
      <button class="answer-toggle" data-answer="${q.id}">Afficher la réponse</button>
      <div class="answer" id="answer-${q.id}">${escapeHtml(q.answer)}</div>
    </article>`).join('') : '<div class="empty">Aucune question trouvée pour ces filtres.</div>';
  document.querySelectorAll('[data-answer]').forEach(btn => btn.addEventListener('click', () => {
    const box = $('answer-' + btn.dataset.answer);
    box.classList.toggle('show');
    btn.textContent = box.classList.contains('show') ? 'Masquer la réponse' : 'Afficher la réponse';
  }));
}
function renderAdminList() {
  if (!isAdmin) return;
  $('adminCount').textContent = `${questions.length} question(s)`;
  $('adminList').innerHTML = questions.map(q => `
    <div class="admin-row">
      <div><strong>${escapeHtml(q.question)}</strong><small>${escapeHtml(q.subject)} · ${escapeHtml(q.exam)} · ${escapeHtml(q.year)}</small></div>
      <div class="row-actions"><button data-edit="${q.id}">Modifier</button><button class="delete" data-delete="${q.id}">Supprimer</button></div>
    </div>`).join('') || '<div class="empty">Aucune question enregistrée.</div>';
  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => editQuestion(b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteQuestion(b.dataset.delete)));
}
function resetForm() {
  $('questionForm').reset(); $('questionId').value = ''; $('formTitle').textContent = 'Ajouter une question';
}
function editQuestion(id) {
  const q = questions.find(x => x.id === id); if (!q) return;
  $('questionId').value = q.id; $('subjectInput').value = q.subject; $('examInput').value = q.exam;
  $('yearInput').value = q.year; $('questionInput').value = q.question; $('answerInput').value = q.answer;
  $('formTitle').textContent = 'Modifier la question';
  $('questionInput').focus();
}
async function deleteQuestion(id) {
  if (!confirm('Supprimer définitivement cette question ?')) return;
  const { error } = await supabase.from('questions').delete().eq('id', id);
  if (error) return alert(error.message);
  await loadQuestions();
}
$('questionForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!isAdmin) return;
  const id = $('questionId').value;
  const payload = { subject:$('subjectInput').value, exam:$('examInput').value, year:Number($('yearInput').value), question:$('questionInput').value.trim(), answer:$('answerInput').value.trim() };
  const request = id ? supabase.from('questions').update(payload).eq('id', id) : supabase.from('questions').insert(payload);
  const { error } = await request;
  if (error) return alert('Erreur : ' + error.message);
  resetForm(); await loadQuestions();
});
$('cancelEdit').addEventListener('click', resetForm);
$('search').addEventListener('input', renderQuestions);
$('examFilter').addEventListener('change', renderQuestions);
$('yearFilter').addEventListener('change', renderQuestions);
document.querySelectorAll('[data-subject]').forEach(b => b.addEventListener('click', () => {
  activeSubject = b.dataset.subject;
  document.querySelectorAll('[data-subject]').forEach(x=>x.classList.toggle('active',x===b));
  renderQuestions();
}));
$('adminOpen').addEventListener('click', async () => {
  if (!configured) return alert('La base de données n’est pas encore configurée. Consultez README.');
  const { data: { session } } = await supabase.auth.getSession();
  if (session) { isAdmin = true; await loadQuestions(); $('adminDialog').showModal(); }
  else $('loginDialog').showModal();
});
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('loginError').textContent = '';
  const { error } = await supabase.auth.signInWithPassword({ email:$('email').value, password:$('password').value });
  if (error) { $('loginError').textContent = 'Connexion impossible. Vérifiez vos identifiants.'; return; }
  isAdmin = true; $('loginDialog').close(); await loadQuestions(); $('adminDialog').showModal();
});
$('logout').addEventListener('click', async () => {
  await supabase.auth.signOut(); isAdmin = false; $('adminDialog').close();
});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
if (configured) {
  supabase.auth.onAuthStateChange((_event, session) => { isAdmin = Boolean(session); });
}
loadQuestions();