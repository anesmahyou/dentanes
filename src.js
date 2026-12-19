import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);

const MODULES = ['OCE', 'Pathologie', 'Prothèse'];

let questions = [];
let isAdmin = false;

let activeModule = null;
let reviewQuestions = [];
let currentQuestionIndex = 0;
let answerVisible = false;

$('yearNow').textContent = new Date().getFullYear();

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function setNotice(message = '') {
  $('notice').textContent = message;
}

// CHARGEMENT DES QUESTIONS
async function loadQuestions() {
  if (!configured) {
    $('count').textContent = 'Configuration nécessaire';
    setNotice('La base de données Supabase doit être configurée. Consultez le fichier README.');
    renderHome();
    return;
  }

  const { data, error } = await supabase
    .from('questions')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    setNotice('Impossible de charger les questions : ' + error.message);
    return;
  }

  questions = data || [];

  renderHome();
  renderAdminList();
}

// FILTRES DE LA PAGE D'ACCUEIL
function filteredQuestions(module = null) {
  const term = $('search').value.trim().toLowerCase();
  const exam = $('examFilter').value;
  const year = $('yearFilter').value;

  return questions.filter(q =>
    (!module || q.subject === module) &&
    (!exam || q.exam === exam) &&
    (!year || String(q.year) === year) &&
    (!term || (
      (q.question + ' ' + q.answer + ' ' + q.subject)
        .toLowerCase()
        .includes(term)
    ))
  );
}

// تحديث قائمة السنوات وأعداد الأسئلة
function renderHome() {
  const years = [...new Set(questions.map(q => String(q.year)))]
    .sort((a, b) => b - a);

  const oldYear = $('yearFilter').value;

  $('yearFilter').innerHTML =
    '<option value="">Toutes les années</option>' +
    years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join('');

  $('yearFilter').value = years.includes(oldYear) ? oldYear : '';

  const allFiltered = filteredQuestions();

  $('count').textContent =
    `${allFiltered.length} question(s) disponible(s)`;

  document.querySelectorAll('[data-module]').forEach(button => {
    const module = button.dataset.module;
    const total = filteredQuestions(module).length;

    button.querySelector('.module-count').textContent =
      `${total} question(s)`;

    button.disabled = total === 0;
    button.classList.toggle('disabled', total === 0);
  });
}

// فتح وحدة والبدء من السؤال الأول
function startModule(module) {
  activeModule = module;
  reviewQuestions = filteredQuestions(module);
  currentQuestionIndex = 0;
  answerVisible = false;

  $('homeView').hidden = true;
  $('reviewView').hidden = false;

  renderReview();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// عرض السؤال الحالي
function renderReview() {
  const container = $('reviewContent');

  if (reviewQuestions.length === 0) {
    container.innerHTML = `
      <div class="empty">
        Aucune question disponible dans ce module avec les filtres sélectionnés.
      </div>
      <div class="review-actions">
        <button class="primary" id="emptyBackHome">Retour à l'accueil</button>
      </div>
    `;

    $('emptyBackHome').addEventListener('click', showHome);
    return;
  }

  const q = reviewQuestions[currentQuestionIndex];
  const isLast = currentQuestionIndex === reviewQuestions.length - 1;

  container.innerHTML = `
    <div class="review-header">
      <div>
        <span class="eyebrow">MODULE</span>
        <h1>${escapeHtml(activeModule)}</h1>
      </div>
      <span class="question-counter">
        Question ${currentQuestionIndex + 1} sur ${reviewQuestions.length}
      </span>
    </div>

    <div class="review-progress">
      <div class="review-progress-bar"
           style="width:${((currentQuestionIndex + 1) / reviewQuestions.length) * 100}%">
      </div>
    </div>

    <article class="review-card">
      <div class="q-meta">
        <span class="pill">${escapeHtml(q.subject)}</span>
        <span class="pill">${escapeHtml(q.exam)}</span>
        <span class="pill">${escapeHtml(q.year)}</span>
        <span class="pill">QROC</span>
      </div>

      <span class="question-label">QUESTION ${currentQuestionIndex + 1}</span>

      <h2 class="review-question">${escapeHtml(q.question)}</h2>

      <div id="answerArea">
        ${
          answerVisible
            ? `
              <div class="review-answer">
                <h3>Réponse modèle</h3>
                <div>${escapeHtml(q.answer)}</div>
              </div>
            `
            : `
              <button id="showAnswer" class="primary answer-main-button">
                Afficher la réponse
              </button>
            `
        }
      </div>

      ${
        answerVisible
          ? isLast
            ? `
              <div class="review-finish">
                <p>Vous avez terminé toutes les questions de ce module !</p>
                <div class="review-actions">
                  <button id="restartReview" class="primary">
                    Recommencer depuis le début
                  </button>
                  <button id="finishHome" class="quiet">
                    Retour à l'accueil
                  </button>
                </div>
              </div>
            `
            : `
              <div class="review-actions">
                <button id="nextQuestion" class="primary">
                  Question suivante →
                </button>
              </div>
            `
          : ''
      }
    </article>
  `;

  if (!answerVisible) {
    $('showAnswer').addEventListener('click', () => {
      answerVisible = true;
      renderReview();
    });
  }

  if (answerVisible && !isLast) {
    $('nextQuestion').addEventListener('click', () => {
      currentQuestionIndex++;
      answerVisible = false;
      renderReview();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  if (answerVisible && isLast) {
    $('restartReview').addEventListener('click', () => {
      currentQuestionIndex = 0;
      answerVisible = false;
      renderReview();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    $('finishHome').addEventListener('click', showHome);
  }
}

// العودة إلى الصفحة الرئيسية
function showHome() {
  activeModule = null;
  reviewQuestions = [];
  currentQuestionIndex = 0;
  answerVisible = false;

  $('reviewView').hidden = true;
  $('homeView').hidden = false;

  renderHome();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// قائمة الإدارة
function renderAdminList() {
  if (!isAdmin) return;

  $('adminCount').textContent = `${questions.length} question(s)`;

  $('adminList').innerHTML = questions.map(q => `
    <div class="admin-row">
      <div>
        <strong>${escapeHtml(q.question)}</strong>
        <small>${escapeHtml(q.subject)} · ${escapeHtml(q.exam)} · ${escapeHtml(q.year)}</small>
      </div>
      <div class="row-actions">
        <button data-edit="${q.id}">Modifier</button>
        <button class="delete" data-delete="${q.id}">Supprimer</button>
      </div>
    </div>
  `).join('') || '<div class="empty">Aucune question enregistrée.</div>';

  document.querySelectorAll('[data-edit]').forEach(button => {
    button.addEventListener('click', () => editQuestion(button.dataset.edit));
  });

  document.querySelectorAll('[data-delete]').forEach(button => {
    button.addEventListener('click', () => deleteQuestion(button.dataset.delete));
  });
}

// إعادة ضبط نموذج الإدارة
function resetForm() {
  $('questionForm').reset();
  $('questionId').value = '';
  $('formTitle').textContent = 'Ajouter une question';
}

// تعديل سؤال
function editQuestion(id) {
  const q = questions.find(x => x.id === id);
  if (!q) return;

  $('questionId').value = q.id;
  $('subjectInput').value = q.subject;
  $('examInput').value = q.exam;
  $('yearInput').value = q.year;
  $('questionInput').value = q.question;
  $('answerInput').value = q.answer;

  $('formTitle').textContent = 'Modifier la question';
  $('questionInput').focus();
}

// حذف سؤال
async function deleteQuestion(id) {
  if (!confirm('Supprimer définitivement cette question ?')) return;

  const { error } = await supabase
    .from('questions')
    .delete()
    .eq('id', id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadQuestions();
}

// إضافة سؤال أو حفظ تعديل
$('questionForm').addEventListener('submit', async e => {
  e.preventDefault();

  if (!isAdmin) return;

  const id = $('questionId').value;

  const payload = {
    subject: $('subjectInput').value,
    exam: $('examInput').value,
    year: Number($('yearInput').value),
    question: $('questionInput').value.trim(),
    answer: $('answerInput').value.trim()
  };

  const request = id
    ? supabase.from('questions').update(payload).eq('id', id)
    : supabase.from('questions').insert(payload);

  const { error } = await request;

  if (error) {
    alert('Erreur : ' + error.message);
    return;
  }

  resetForm();
  await loadQuestions();
});

$('cancelEdit').addEventListener('click', resetForm);

// أحداث البحث والفلاتر
$('search').addEventListener('input', renderHome);
$('examFilter').addEventListener('change', renderHome);
$('yearFilter').addEventListener('change', renderHome);

// اختيار وحدة
document.querySelectorAll('[data-module]').forEach(button => {
  button.addEventListener('click', () => {
    if (!button.disabled) {
      startModule(button.dataset.module);
    }
  });
});

// أزرار العودة
$('backToHome').addEventListener('click', showHome);

$('brandHome').addEventListener('click', e => {
  e.preventDefault();
  showHome();
});

// فتح لوحة الإدارة عبر الرابط الخاص #admin
async function openAdmin() {
  if (!configured) {
    alert('La base de données n’est pas encore configurée. Consultez le fichier README.');
    return;
  }

  // منع فتح النافذة أكثر من مرة
  if ($('adminDialog').open || $('loginDialog').open) {
    return;
  }

  const { data: { session }, error } = await supabase.auth.getSession();

  if (error) {
    alert('Impossible de vérifier votre session. Réessayez.');
    return;
  }

  if (session) {
    isAdmin = true;
    await loadQuestions();
    $('adminDialog').showModal();
  } else {
    $('loginDialog').showModal();
  }
}

// فتح الإدارة عند استعمال الرابط #admin
if (window.location.hash === '#admin') {
  openAdmin();
}

// مراقبة تغيّر الرابط
window.addEventListener('hashchange', () => {
  if (window.location.hash === '#admin') {
    openAdmin();
  }
});

// تسجيل دخول المدير
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('loginError').textContent = '';

  const { error } = await supabase.auth.signInWithPassword({
    email: $('email').value,
    password: $('password').value
  });

  if (error) {
    $('loginError').textContent =
      'Connexion impossible. Vérifiez vos identifiants.';
    return;
  }

  isAdmin = true;
  $('loginDialog').close();

  await loadQuestions();
  $('adminDialog').showModal();
});

// تسجيل الخروج
$('logout').addEventListener('click', async () => {
  await supabase.auth.signOut();
  isAdmin = false;
  $('adminDialog').close();
});

// إغلاق النوافذ
document.querySelectorAll('[data-close]').forEach(button => {
  button.addEventListener('click', () => {
    $(button.dataset.close).close();
  });
});

// مراقبة حالة تسجيل الدخول
if (configured) {
  supabase.auth.onAuthStateChange((_event, session) => {
    isAdmin = Boolean(session);
  });
}

// بدء تحميل الأسئلة
loadQuestions();
