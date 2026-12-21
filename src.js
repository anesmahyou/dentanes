import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const ADMIN_EMAIL = 'meheieddine.anes.mecid@gmail.com';
const $ = (id) => document.getElementById(id);

let questions = [];
let isAdmin = false;
let currentUser = null;
let activeModule = null;
let reviewQuestions = [];
let currentQuestionIndex = 0;
let answerVisible = false;
let authCheckInProgress = false;

$('yearNow').textContent = new Date().getFullYear();

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function setNotice(message = '') { $('notice').textContent = message; }
function showOnly(viewId) {
  ['authView', 'activationView', 'homeView', 'reviewView'].forEach(id => { $(id).hidden = id !== viewId; });
}
function isOwner(user = currentUser) {
  return Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}
function showAuthError(id, message = '') { $(id).textContent = message; }

async function loadQuestions() {
  if (!configured || !currentUser || (!isAdmin && !currentUser)) return;
  const { data, error } = await supabase.from('questions').select('*').order('created_at', { ascending: true });
  if (error) {
    questions = [];
    setNotice('Impossible de charger les questions : ' + error.message);
    renderHome();
    return;
  }
  questions = data || [];
  renderHome();
  renderAdminList();
}

function filteredQuestions(module = null) {
  const term = $('search').value.trim().toLowerCase();
  const exam = $('examFilter').value;
  const year = $('yearFilter').value;
  return questions.filter(q =>
    (!module || q.subject === module) && (!exam || q.exam === exam) &&
    (!year || String(q.year) === year) &&
    (!term || (q.question + ' ' + q.answer + ' ' + q.subject).toLowerCase().includes(term))
  );
}

function renderHome() {
  const years = [...new Set(questions.map(q => String(q.year)))].sort((a, b) => b - a);
  const oldYear = $('yearFilter').value;
  $('yearFilter').innerHTML = '<option value="">Toutes les années</option>' +
    years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join('');
  $('yearFilter').value = years.includes(oldYear) ? oldYear : '';
  const allFiltered = filteredQuestions();
  $('count').textContent = `${allFiltered.length} question(s) disponible(s)`;
  document.querySelectorAll('[data-module]').forEach(button => {
    const total = filteredQuestions(button.dataset.module).length;
    button.querySelector('.module-count').textContent = `${total} question(s)`;
    button.disabled = total === 0;
    button.classList.toggle('disabled', total === 0);
  });
  setNotice(questions.length ? '' : 'Aucune question disponible pour le moment.');
}

// Démarrer un module et afficher la liste des numéros
function startModule(module) {
  const selectedExam = $('examFilter').value;

  if (!selectedExam) {
    setNotice('Veuillez choisir un examen (EMD 1 ou EMD 2) avant de continuer.');
    return;
  }

  activeModule = module;
  reviewQuestions = filteredQuestions(module);
  currentQuestionIndex = 0;
  answerVisible = false;

  $('homeView').hidden = true;
  $('reviewView').hidden = false;

  renderQuestionPicker();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Afficher uniquement les numéros des questions
function renderQuestionPicker() {
  const container = $('reviewContent');

  if (!reviewQuestions.length) {
    container.innerHTML = `
      <div class="empty">Aucune question disponible dans ce module avec les filtres sélectionnés.</div>
      <div class="review-actions">
        <button class="primary" id="emptyBackHome">Retour à l'accueil</button>
      </div>
    `;
    $('emptyBackHome').addEventListener('click', showHome);
    return;
  }

  container.innerHTML = `
    <div class="review-header">
      <div>
        <span class="eyebrow">MODULE</span>
        <h1>${escapeHtml(activeModule)}</h1>
      </div>
      <span class="question-counter">${reviewQuestions.length} question(s)</span>
    </div>

    <div class="question-picker">
      <p class="picker-instruction">Choisissez le numéro de la question :</p>

      <div class="question-number-grid">
        ${reviewQuestions.map((q, index) => `
          <button type="button" class="question-number"
            data-question-index="${index}">${index + 1}</button>
        `).join('')}
      </div>

      <div class="review-actions">
        <button type="button" class="quiet" id="pickerBackHome">
          Retour à l'accueil
        </button>
      </div>
    </div>
  `;

  document.querySelectorAll('[data-question-index]').forEach(button => {
    button.addEventListener('click', () => {
      currentQuestionIndex = Number(button.dataset.questionIndex);
      answerVisible = false;
      renderReview();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  $('pickerBackHome').addEventListener('click', showHome);
}

// Afficher une question choisie
function renderReview() {
  const container = $('reviewContent');

  if (!reviewQuestions.length) {
    renderQuestionPicker();
    return;
  }

  const q = reviewQuestions[currentQuestionIndex];
  const isFirst = currentQuestionIndex === 0;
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

    <div class="review-actions question-return-row">
      <button type="button" class="quiet" id="backToQuestionPicker">
        ← Retour à la liste des questions
      </button>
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
        ${answerVisible
          ? `<div class="review-answer">
               <h3>Réponse modèle</h3>
               <div>${escapeHtml(q.answer)}</div>
             </div>`
          : '<button id="showAnswer" class="primary answer-main-button">Afficher la réponse</button>'}
      </div>

      <div class="review-actions question-navigation">
        <button type="button" class="quiet" id="previousQuestion"
          ${isFirst ? 'disabled' : ''}>
          ← Précédente
        </button>

        ${isLast
          ? '<button type="button" class="primary" id="backToPickerBottom">Retour à la liste</button>'
          : '<button type="button" class="primary" id="nextQuestion" ' +
            (answerVisible ? '' : 'disabled') +
            '>Question suivante →</button>'}
      </div>

      ${isLast && answerVisible ? `
        <div class="review-finish">
          <p>Vous avez terminé toutes les questions de ce module !</p>
          <div class="review-actions">
            <button type="button" class="primary" id="restartReview">
              Recommencer depuis le début
            </button>
            <button type="button" class="quiet" id="finishHome">
              Quitter ce module
            </button>
          </div>
        </div>
      ` : ''}
    </article>
  `;

  // Retour à la liste des numéros
  $('backToQuestionPicker').addEventListener('click', renderQuestionPicker);

  // Question précédente
  $('previousQuestion').addEventListener('click', () => {
    if (currentQuestionIndex > 0) {
      currentQuestionIndex--;
      answerVisible = false;
      renderReview();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  // Dernière question
  if (isLast) {
    $('backToPickerBottom').addEventListener('click', renderQuestionPicker);

    if (answerVisible) {
      $('restartReview').addEventListener('click', () => {
        currentQuestionIndex = 0;
        answerVisible = false;
        renderReview();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      $('finishHome').addEventListener('click', showHome);
    }
  } else {
    // Question suivante
    $('nextQuestion').addEventListener('click', () => {
      if (!answerVisible) return;

      currentQuestionIndex++;
      answerVisible = false;
      renderReview();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // إظهار الإجابة
  if (!answerVisible) {
    $('showAnswer').addEventListener('click', () => {
      answerVisible = true;
      renderReview();
    });
  }
}

function showHome() {
  activeModule = null;
  reviewQuestions = [];
  currentQuestionIndex = 0;
  answerVisible = false;
  showOnly('homeView');
  renderHome();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAdminList() {
  if (!isAdmin) return;
  $('adminCount').textContent = `${questions.length} question(s)`;
  $('adminList').innerHTML = questions.map(q => `
    <div class="admin-row"><div><strong>${escapeHtml(q.question)}</strong><small>${escapeHtml(q.subject)} · ${escapeHtml(q.exam)} · ${escapeHtml(q.year)}</small></div>
    <div class="row-actions"><button data-edit="${escapeHtml(q.id)}">Modifier</button><button class="delete" data-delete="${escapeHtml(q.id)}">Supprimer</button></div></div>`).join('') || '<div class="empty">Aucune question enregistrée.</div>';
  document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => editQuestion(button.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', () => deleteQuestion(button.dataset.delete)));
}

function resetForm() {
  $('questionForm').reset();
  $('questionId').value = '';
  $('formTitle').textContent = 'Ajouter une question';
}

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

async function deleteQuestion(id) {
  if (!isAdmin || !confirm('Supprimer définitivement cette question ?')) return;
  const { error } = await supabase.from('questions').delete().eq('id', id);
  if (error) {
    alert(error.message);
    return;
  }
  await loadQuestions();
}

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
$('search').addEventListener('input', renderHome);
$('examFilter').addEventListener('change', renderHome);
$('yearFilter').addEventListener('change', renderHome);

document.querySelectorAll('[data-module]').forEach(button =>
  button.addEventListener('click', () => {
    if (!button.disabled) startModule(button.dataset.module);
  })
);

$('backToHome').addEventListener('click', showHome);

$('brandHome').addEventListener('click', e => {
  e.preventDefault();
  if (currentUser && (isAdmin || $('activationView').hidden)) showHome();
  else showOnly('authView');
});

async function handleSession(session) {
  if (authCheckInProgress) return;
  authCheckInProgress = true;

  try {
    currentUser = session?.user || null;
    isAdmin = isOwner(currentUser);

    if (!currentUser) {
      questions = [];
      showOnly('authView');
      if ($('adminDialog').open) $('adminDialog').close();
      return;
    }

    if (isAdmin) {
      $('welcomeStudent').textContent = `Connecté : ${currentUser.email}`;
      showOnly('homeView');
      await loadQuestions();

      if (window.location.hash === '#admin' && !$('adminDialog').open) {
        await showAdminDashboard();
      }
      return;
    }

    const { data: access, error } = await supabase
      .from('dentanes_student_access')
      .select('username, activated_at')
      .eq('user_id', currentUser.id)
      .maybeSingle();

    if (error || !access) {
      showOnly('activationView');
      $('activationError').textContent = error
        ? 'Impossible de vérifier le compte. Réessayez.'
        : 'Le profil étudiant est introuvable. Contactez l’administration.';
      return;
    }

    if (!access.activated_at) {
      showOnly('activationView');
      return;
    }

    $('welcomeStudent').textContent = `Bienvenue, ${access.username || 'étudiant'} !`;
    showOnly('homeView');
    await loadQuestions();

  } finally {
    authCheckInProgress = false;
  }
}

async function refreshSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    showOnly('authView');
    return;
  }
  await handleSession(data.session);
}

$('studentLoginForm').addEventListener('submit', async e => {
  e.preventDefault();
  showAuthError('studentLoginError');

  const { data, error } = await supabase.auth.signInWithPassword({
    email: $('studentLoginEmail').value.trim(),
    password: $('studentLoginPassword').value
  });

  if (error) {
    showAuthError('studentLoginError', 'Connexion impossible. Vérifiez votre email et votre mot de passe.');
    return;
  }

  await handleSession(data.session);
});

$('studentSignupForm').addEventListener('submit', async e => {
  e.preventDefault();
  showAuthError('studentSignupError');

  const username = $('studentUsername').value.trim();

  const { data, error } = await supabase.auth.signUp({
    email: $('studentSignupEmail').value.trim(),
    password: $('studentSignupPassword').value,
    options: { data: { username } }
  });

  if (error) {
    showAuthError('studentSignupError', error.message);
    return;
  }

  if (data.session) await handleSession(data.session);
  else showAuthError('studentSignupError', 'Compte créé. Connectez-vous maintenant avec votre email et votre mot de passe.');
});

$('activationForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('activationError').textContent = '';

  const code = $('activationCode').value.trim().toUpperCase();

  const { data, error } = await supabase.rpc('dentanes_activate_account', {
    p_code: code
  });

  if (error || data !== true) {
    $('activationError').textContent = 'Code invalide, déjà utilisé ou compte déjà activé. Vérifiez le code ou contactez l’administration.';
    return;
  }

  $('activationCode').value = '';
  await refreshSession();
});

async function logoutStudent() {
  await supabase.auth.signOut();
  currentUser = null;
  isAdmin = false;
  questions = [];
  showOnly('authView');
}

$('studentLogout').addEventListener('click', logoutStudent);
$('activationLogout').addEventListener('click', logoutStudent);

async function showAdminDashboard() {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session || !isOwner(session.user)) {
    alert('Accès réservé à l’administrateur.');
    return;
  }

  currentUser = session.user;
  isAdmin = true;

  await loadQuestions();
  await loadActivationCodes();

  if (!$('adminDialog').open) $('adminDialog').showModal();
}

async function openAdmin() {
  if (!configured) {
    alert('La base de données n’est pas configurée.');
    return;
  }

  const { data: { session }, error } = await supabase.auth.getSession();

  if (error) {
    alert('Impossible de vérifier votre session. Réessayez.');
    return;
  }

  if (session && isOwner(session.user)) {
    currentUser = session.user;
    isAdmin = true;
    await showAdminDashboard();
  } else if (session) {
    alert('Ce compte ne possède pas les droits administrateur.');
  } else if (!$('loginDialog').open) {
    $('loginDialog').showModal();
  }
}

if (window.location.hash === '#admin') openAdmin();

window.addEventListener('hashchange', () => {
  if (window.location.hash === '#admin') openAdmin();
});

$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('loginError').textContent = '';

  const { data, error } = await supabase.auth.signInWithPassword({
    email: $('email').value.trim(),
    password: $('password').value
  });

  if (error) {
    $('loginError').textContent = 'Connexion impossible. Vérifiez vos identifiants.';
    return;
  }

  if (!isOwner(data.user)) {
    await supabase.auth.signOut();
    $('loginError').textContent = 'Ce compte ne possède pas les droits administrateur.';
    return;
  }

  currentUser = data.user;
  isAdmin = true;
  $('loginDialog').close();

  await handleSession(data.session);
  await showAdminDashboard();
});

$('logout').addEventListener('click', async () => {
  $('adminDialog').close();
  await logoutStudent();
  window.location.hash = '';
});

document.querySelectorAll('[data-close]').forEach(button =>
  button.addEventListener('click', () => $(button.dataset.close).close())
);

// Génération et suivi des codes
function downloadCodesCsv(rows, batchName) {
  const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;

  const csv = '\uFEFF' + [
    'Code d activation;Lot',
    ...rows.map(row => `${quote(row.activation_code)};${quote(row.batch_name || batchName)}`)
  ].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `dentanes-codes-${Date.now()}.csv`;

  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

$('generateCodesForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!isAdmin) return;

  const count = Number($('codeCount').value);
  const batchName = $('codeBatchName').value.trim();

  $('codesMessage').textContent = 'Génération en cours...';

  const { data, error } = await supabase.rpc('dentanes_generate_activation_codes', {
    p_count: count,
    p_batch_name: batchName
  });

  if (error) {
    $('codesMessage').textContent = 'Erreur : ' + error.message;
    return;
  }

  if (!data?.length) {
    $('codesMessage').textContent = 'Aucun code généré.';
    return;
  }

  downloadCodesCsv(data, batchName);

  $('codesMessage').textContent =
    `${data.length} codes générés. Le fichier CSV a été téléchargé. Conservez-le : les codes en clair ne pourront pas être récupérés depuis la base de données.`;

  await loadActivationCodes();
});

async function loadActivationCodes() {
  if (!isAdmin) return;

  $('codesList').innerHTML = '<tr><td colspan="5">Chargement...</td></tr>';

  const { data, error } = await supabase.rpc('dentanes_admin_list_activation_codes');

  if (error) {
    $('codesList').innerHTML =
      '<tr><td colspan="5">La liste nécessite les fonctions SQL complémentaires. Exécutez le fichier SUPABASE_EXTRA_SQL.sql.</td></tr>';
    return;
  }

  $('codesList').innerHTML = (data || []).map(row => `
    <tr>
      <td>${escapeHtml(row.batch_name)}</td>
      <td>${row.created_at ? new Date(row.created_at).toLocaleDateString('fr-FR') : '—'}</td>
      <td>${row.used_at
        ? '<span class="status-used">Utilisé</span>'
        : '<span class="status-free">Disponible</span>'}</td>
      <td>${escapeHtml(row.used_by || '—')}</td>
      <td>${row.used_at
        ? '—'
        : `<button class="revoke-code" data-revoke-code="${escapeHtml(row.id)}">Révoquer</button>`}</td>
    </tr>
  `).join('') || '<tr><td colspan="5">Aucun code dans la base.</td></tr>';

  document.querySelectorAll('[data-revoke-code]').forEach(button =>
    button.addEventListener('click', async () => {
      if (!confirm('Révoquer définitivement ce code non utilisé ?')) return;

      const { data: ok, error: revokeError } = await supabase.rpc(
        'dentanes_admin_revoke_activation_code',
        { p_code_id: button.dataset.revokeCode }
      );

      if (revokeError || ok !== true) {
        alert(revokeError?.message || 'Impossible de révoquer ce code.');
        return;
      }

      await loadActivationCodes();
    })
  );
}

$('refreshCodes').addEventListener('click', loadActivationCodes);

// Démarrage : aucune requête de questions avant التحقق من الحساب وتفعيله.
if (!configured) {
  showOnly('authView');
  showAuthError('studentLoginError', 'Configuration Supabase manquante.');
} else {
  supabase.auth.onAuthStateChange((_event, session) => {
    Promise.resolve().then(() => handleSession(session));
  });
  refreshSession();
}

// تنسيق قائمة أرقام الأسئلة
const questionPickerStyles = document.createElement('style');

questionPickerStyles.textContent = `
.question-picker {
  margin-top: 24px;
}

.picker-instruction {
  margin-bottom: 18px;
  color: #64748b;
}

.question-number-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(54px, 1fr));
  gap: 12px;
}

.question-number {
  min-height: 52px;
  border: 1px solid #dbe5f0;
  border-radius: 12px;
  background: white;
  color: #23364b;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.question-number:hover {
  border-color: #2563eb;
  background: #eff6ff;
}

.question-return-row {
  margin: 14px 0;
}

.question-navigation {
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.question-navigation button:disabled {
  opacity: .45;
  cursor: not-allowed;
}
`;

document.head.appendChild(questionPickerStyles);
