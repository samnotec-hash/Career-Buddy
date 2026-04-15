const state = {
  token: localStorage.getItem('cb_token') || '',
  user: JSON.parse(localStorage.getItem('cb_user') || 'null'),
  selectedModuleId: localStorage.getItem('cb_selected_module') || 'profile',
  completedModules: JSON.parse(localStorage.getItem('cb_completed_modules') || '[]'),
  openLessons: JSON.parse(localStorage.getItem('cb_open_lessons') || '[]'),
  monitor: { settings: { autoScanEnabled: true, intervalMinutes: 5 }, summary: {} },
  interview: {
    sessionId: localStorage.getItem('cb_interview_session_id') || '',
    recognition: null,
    stream: null,
    timerInterval: null,
    silenceTimer: null,
    currentQuestion: '',
    currentTurnId: '',
    finalText: '',
    isListening: false,
    isPaused: false,
    cameraEnabled: true,
    startTime: 0,
    elapsedMs: 0,
    latestResults: null,
    prepSeconds: 30,
    answerStyle: 'spoken',
    prepCountdown: null,
    prepRemaining: 0,
    phase: 'IDLE'
  }
};

const trainingModules = [
  {
    id:'profile', phase:'Foundation', minutes:20, title:'Professional identity and profile', tags:['identity','cv','profile'],
    summary:'Clarify the role you are aiming for, shape a strong public profile, and make your documents easier for employers to understand.',
    keyIdeas:['Your profile is the public presentation of your professional identity.','A clear identity improves interviews, networking, and employer understanding.','Readable CVs and targeted profile texts matter more than decorative design.'],
    actionSteps:['Pick one main role direction and make it visible from the first sentence.','Write a 3–5 sentence profile with relevant strengths, evidence, and motivation.','Use the traffic-light exercise on a job ad to see where you are strong, unsure, or missing skills.'],
    exercises:['Write a profile text for one real vacancy.','Ask a friend or colleague whether your target role is obvious in 10 seconds.'],
    mistakes:['Being too broad.','Using vague strengths without proof.','Sending a CV that is crowded or hard to scan.'],
    lessons:[
      { id:'identity', title:'Professional identity basics', body:['Define what kind of professional you see yourself as and which role you want next.','Your profile should stay consistent across CV, LinkedIn, networking events, and interviews.','If your experience is broader than a job title, select the parts that best support your target role.'] },
      { id:'traffic-light', title:'Traffic-light tool', body:['Copy the tasks and responsibilities from a real job ad.','Mark green for tasks you can do and want to do, yellow for unclear or partial-fit tasks, and red for tasks you cannot or do not want to do.','Turn yellow and red items into training priorities instead of ignoring them.'] },
      { id:'profile-text', title:'Writing the profile text', body:['Open with the role you are targeting.','Add 2–3 relevant strengths or achievements that fit that role.','Keep it concise, concrete, and easy to read quickly.'] }
    ],
    resources:[
      { title:'Professional Profile workshop PDF', href:'/materials/professional-profile.pdf' }
    ]
  },
  {
    id:'cv-ats', phase:'Foundation', minutes:18, title:'CV clarity, ATS, and the traffic-light tool', tags:['cv','ats'],
    summary:'Make the CV easy to scan for both people and systems, and target it for each role instead of using one version everywhere.',
    keyIdeas:['Recruiters often spend very little time on the first scan.','Use a readable PDF and a clean structure.','Keep a long-form master CV and make targeted versions for each application.'],
    actionSteps:['Choose a readable layout with clear section spacing.','Move the most relevant skills and results closer to the top.','Tailor bullets so they reflect the vacancy language truthfully.'],
    exercises:['Take one old CV and rewrite three bullets as outcomes instead of tasks.'],
    mistakes:['Too much content in too little space.','ATS-unfriendly formatting.','Using the same CV for unrelated roles.'],
    lessons:[
      { id:'ats-readability', title:'ATS and fast scanning', body:['Use a PDF whose text can be read, not a flattened image-only export.','Focus on headings, spacing, and clear fonts so recruiters can glance quickly.','Good content is usually more important than fancy visual decoration.'] },
      { id:'master-cv', title:'Master CV and targeted CVs', body:['Maintain one editable long-form CV with all experience.','For each application, create a shorter targeted version that highlights only relevant experience.','Remove content that distracts from the vacancy.'] }
    ],
    resources:[
      { title:'Professional Profile workshop PDF', href:'/materials/professional-profile.pdf' }
    ]
  },
  {
    id:'ai-linkedin', phase:'Growth', minutes:15, title:'AI, LinkedIn, and visible positioning', tags:['ai','linkedin'],
    summary:'Use AI as an editing and structuring aid, keep your voice honest, and make LinkedIn support the same role direction as your CV.',
    keyIdeas:['AI-generated content can sound generic or even include false information.','LinkedIn is a strong visibility and networking tool in Finland.','Keywords, recommendations, and concrete proof improve your profile.'],
    actionSteps:['Update your headline, summary, and role keywords.','Check every AI-assisted sentence for truth, tone, and specificity.','Use the Featured section or project links to show evidence.'],
    exercises:['Rewrite your LinkedIn headline for one specific target role.','Review one AI-generated paragraph and replace generic lines with your real examples.'],
    mistakes:['Letting AI invent facts.','Keeping LinkedIn outdated.','Using a generic summary that could fit anyone.'],
    lessons:[
      { id:'safe-ai', title:'Using AI safely', body:['Use AI to improve structure, wording, and brainstorming.','Do not let AI create false achievements, false tools, or exaggerated claims.','Always rewrite with your own real evidence and experiences.'] },
      { id:'linkedin-match', title:'Matching LinkedIn to the role', body:['Update your photo, headline, summary, and skills so they support your target direction.','Use relevant keywords naturally throughout the profile.','Add recommendations and showcase projects, presentations, or articles where possible.'] }
    ],
    resources:[
      { title:'Contacting Recruiters workshop PDF', href:'/materials/contacting-recruiters.pdf' },
      { title:'Professional Profile workshop PDF', href:'/materials/professional-profile.pdf' }
    ]
  },
  {
    id:'recruiters', phase:'Application readiness', minutes:22, title:'Contacting recruiters and finding hidden jobs', tags:['recruiters','networking'],
    summary:'Use recruiter contact to clarify roles, tailor applications better, and discover opportunities that are not publicly visible.',
    keyIdeas:['Contacting recruiters before applying can improve your application quality.','Prepare questions that are not already answered in the job ad.','Short, polite follow-up after rejection or silence can produce useful feedback.'],
    actionSteps:['Research the company, role, and contact person before reaching out.','Prepare 3–5 useful questions.','If calling is not possible, send a concise email instead.'],
    exercises:['Draft a phone script for one open role.','Draft a short follow-up email after rejection asking for feedback.'],
    mistakes:['Calling unprepared.','Calling repeatedly.','Attaching your CV too early when the goal is just to gather information.'],
    lessons:[
      { id:'before-applying', title:'Before applying', body:['Reach out to understand the role better, what to emphasize, and what is missing from the ad.','Prepare around the company, team, and role before you call.','Mentioning the conversation later in your cover letter can strengthen tailoring.'] },
      { id:'questions-to-ask', title:'Good recruiter questions', body:['Ask about core tasks, weekly work, team structure, important expectations, and company culture.','Avoid asking things clearly answered in the advertisement.','Make your questions specific to the role and field.'] },
      { id:'after-applying', title:'After applying or after rejection', body:['If you receive no answer after a reasonable time, a polite follow-up can help.','If rejected, ask what background or skills were preferred.','Stay positive because the relationship may still matter later.'] },
      { id:'hidden-jobs', title:'Hidden jobs and direct outreach', body:['Some jobs are not publicly advertised.','Use LinkedIn, events, networking, and direct employer contact to uncover them.','Open applications work better when you first learn how your role could fit the employer.'] }
    ],
    resources:[
      { title:'How to contact recruiters PDF', href:'/materials/how-to-contact-recruiters.pdf' },
      { title:'Contacting Recruiters workshop PDF', href:'/materials/contacting-recruiters.pdf' }
    ]
  },
  {
    id:'cover-letter', phase:'Application readiness', minutes:25, title:'Targeted cover letters', tags:['cover letter','writing'],
    summary:'Write each cover letter for one company and one role, using motivation, competence, and work style as the three-part structure.',
    keyIdeas:['Research the company and role before writing.','The middle section should connect responsibilities to proof.','The final section can show personality, extra value, and practical details when relevant.'],
    actionSteps:['Start from a blank page for each application.','Map the vacancy responsibilities to your best examples.','Proofread carefully and remove irrelevant content.'],
    exercises:['Complete the sentence: I want this job because…','Use one vacancy and write one motivation paragraph plus three evidence bullets.'],
    mistakes:['Copy-pasting one generic letter everywhere.','Repeating the resume line by line.','Discussing irrelevant experience or lack of experience too much.'],
    lessons:[
      { id:'three-part', title:'Three-part cover letter structure', body:['Paragraph 1: why this company and this role.','Paragraph 2: how you can perform the responsibilities, with examples and results.','Paragraph 3: work style, personality, additional value, and practical points if needed.'] },
      { id:'motivation', title:'Writing motivation', body:['Research the field, unit, product, culture, or values that genuinely matter to you.','Explain why the tasks and environment fit you.','Motivation should feel specific, not generic praise.'] },
      { id:'evidence', title:'Showing competence', body:['Take the key responsibilities from the ad and match them with your skills and achievements.','If you lack direct experience, show how you have started learning that area.','Focus only on relevant skills.'] },
      { id:'avoid', title:'Things to avoid', body:['Do not use the same letter for every application.','Do not discuss irrelevant experience.','Do not forget proofreading and tailoring.'] }
    ],
    resources:[
      { title:'Targeted Cover Letters workshop PDF', href:'/materials/targeted-cover-letters.pdf' },
      { title:'How to craft a cover letter PDF', href:'/materials/cover-letter-guide.pdf' }
    ]
  },
  {
    id:'interviews', phase:'Interview preparation', minutes:30, title:'Interview preparation in Finland', tags:['interview','star'],
    summary:'Prepare concise, example-based answers, understand the Finnish interview flow, and build confidence through practice.',
    keyIdeas:['Review the job ad, company, and your own application before the interview.','Use STAR for example-based answers.','Prepare your own questions and keep answers clear and focused.'],
    actionSteps:['Practice motivation, background, strengths, and role-specific examples.','Prepare for HR, hiring manager, and team conversations differently.','Think about body language, tone, and short answers.'],
    exercises:['Practice: Why should we hire you?','Write one STAR answer for a challenge you solved.'],
    mistakes:['Long unfocused answers.','No examples.','Arriving without questions of your own.'],
    lessons:[
      { id:'prep', title:'Interview preparation basics', body:['Review the ad, required skills, and your own submitted application materials.','Research the company, culture, industry, and interviewer role.','Prepare examples and questions in advance, then rest before the interview.'] },
      { id:'process-finland', title:'Interview process in Finland', body:['A common process includes HR or TA screening, hiring manager interview, assignment, and team interview.','The exact order and length vary by company and role.','Motivation, background, competence, work style, and your questions are common themes.'] },
      { id:'star', title:'STAR method', body:['Situation: set the scene.','Task: explain your responsibility.','Action: describe what you did.','Result: show impact and what changed.'] },
      { id:'forbidden', title:'Forbidden questions and your rights', body:['Questions about religion, sexual orientation, trade union membership, pregnancy, or family planning are not allowed.','You can redirect the answer toward your availability or ability to meet the job requirements.','Some roles may lawfully require drug tests or criminal-record checks.'] }
    ],
    resources:[
      { title:'Job Interviews workshop PDF', href:'/materials/job-interviews-workshop.pdf' },
      { title:'Job Interviews guide PDF', href:'/materials/job-interviews-guide.pdf' }
    ]
  },
  {
    id:'weekly-system', phase:'Execution', minutes:12, title:'Weekly system and continuous improvement', tags:['planning','routine'],
    summary:'Use a weekly system to combine learning, interview preparation, and job applications without burning out.',
    keyIdeas:['Quality beats quantity.','A repeatable weekly routine is easier to sustain.','Reflection helps you convert missed opportunities into better next attempts.'],
    actionSteps:['Choose 1–2 high-quality applications per week.','Set time for training, tailoring, and review.','Track jobs, deadlines, feedback, and learning goals.'],
    exercises:['Build your Monday-to-Friday job search routine.'],
    mistakes:['Applying randomly.','No tracking.','No rest or review time.'],
    lessons:[
      { id:'timeline', title:'Suggested weekly timeline', body:['Monday: scan jobs and research employers.','Tuesday: list responsibilities and write your own examples.','Wednesday: contact the employer if you need more information.','Thursday: write the application.','Friday: final edits and send.'] },
      { id:'reflection', title:'Continuous improvement loop', body:['Keep a record of applied roles, deadlines, recruiter feedback, and lessons learned.','Use weak areas from traffic-light reviews as learning goals.','Protect rest time so job search remains sustainable.'] }
    ],
    resources:[
      { title:'How to craft a cover letter PDF', href:'/materials/cover-letter-guide.pdf' }
    ]
  }
];

const $ = (id) => document.getElementById(id);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));


async function loadCvFileToProfile(file) {
  const name = file.name || 'CV file';
  const lower = name.toLowerCase();
  if (/\.(txt|md)$/i.test(lower)) {
    const text = await file.text();
    return {
      text,
      extractedProfile: {},
      extractedSkills: []
    };
  }
  if (/\.(pdf|docx)$/i.test(lower)) {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    const payload = { fileName: name, contentBase64: btoa(binary) };
    const res = await api('/api/cv/parse', { method: 'POST', body: JSON.stringify(payload), headers: {} });
    return {
      text: res.text || '',
      extractedProfile: res.extractedProfile || {},
      extractedSkills: res.extractedSkills || []
    };
  }
  throw new Error('Unsupported CV file. Use TXT, MD, PDF, or DOCX.');
}

function saveSession(file) {
  const name = file.name || 'CV file';
  const lower = name.toLowerCase();
  if (/\.(txt|md)$/i.test(lower)) return file.text();
  if (/\.pdf$/i.test(lower)) return extractTextFromPdf(file);
  if (/\.docx$/i.test(lower)) return extractTextFromDocx(file);
  throw new Error('Unsupported CV file. Use TXT, MD, PDF, or DOCX.');
}

function saveSession() {
  localStorage.setItem('cb_token', state.token || '');
  localStorage.setItem('cb_user', JSON.stringify(state.user || null));
  localStorage.setItem('cb_selected_module', state.selectedModuleId || 'profile');
  localStorage.setItem('cb_completed_modules', JSON.stringify(state.completedModules || []));
  localStorage.setItem('cb_open_lessons', JSON.stringify(state.openLessons || []));
  localStorage.setItem('cb_interview_session_id', state.interview.sessionId || '');
}

function toast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.add('hidden'), 2500);
}

async function api(path, options={}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderList(el, items, renderer, empty='Nothing here yet.') {
  if (!el) return;
  if (!items || !items.length) {
    el.innerHTML = `<div class="item"><p>${empty}</p></div>`;
    return;
  }
  el.innerHTML = items.map(item => `<div class="item">${renderer(item)}</div>`).join('');
}

function setActiveTab(name, updateHash=true) {
  const valid = ['overview','career','interview','apply','profile','admin'];
  const target = valid.includes(name) ? name : 'overview';
  $$('.tab').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === target));
  $$('.tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === `tab-${target}`));
  if (updateHash) history.replaceState(null, '', `#${target}`);
  if (target === 'career') {
    renderTrainingTopics();
    renderSelectedModule();
  }
}

function renderCompletionSummary() {
  const total = trainingModules.length;
  const done = state.completedModules.length;
  const percent = Math.round((done / total) * 100);
  $('trainingCompletionText').textContent = `${done} of ${total} topics completed`;
  $('trainingCompletionBadge').textContent = `${percent}%`;
  $('trainingCompletionBar').style.width = `${percent}%`;
}

function renderTrainingTopics() {
  const el = $('trainingTopics');
  if (!el) return;
  el.innerHTML = trainingModules.map(m => {
    const done = state.completedModules.includes(m.id);
    return `<button class="topic-card ${state.selectedModuleId===m.id ? 'active' : ''}" data-module="${m.id}" type="button">
      <div class="topic-title-row"><h4>${m.title}</h4><span class="chip ${done ? 'ok':'warn'}">${done ? 'Done':'Open'}</span></div>
      <p>${m.summary}</p>
      <div class="topic-meta"><span>${m.phase}</span><span>${m.minutes} min</span><span>${m.lessons.length} lessons</span></div>
    </button>`;
  }).join('');
}

function lessonIsOpen(moduleId, lessonId) {
  return state.openLessons.includes(`${moduleId}:${lessonId}`);
}

function toggleLesson(moduleId, lessonId) {
  const key = `${moduleId}:${lessonId}`;
  if (state.openLessons.includes(key)) state.openLessons = state.openLessons.filter(v => v !== key);
  else state.openLessons.push(key);
  saveSession();
  renderSelectedModule();
}

function renderSelectedModule() {
  const m = trainingModules.find(x => x.id === state.selectedModuleId) || trainingModules[0];
  if (!m) return;
  $('moduleMeta').innerHTML = `<span>${m.phase}</span><span>${m.minutes} min</span><span>${m.tags.join(' • ')}</span>`;
  $('moduleTitle').textContent = m.title;
  $('moduleSummary').textContent = m.summary;
  renderList($('moduleIdeas'), m.keyIdeas.map(v => ({v})), x => `<p>${x.v}</p>`);
  renderList($('moduleActions'), m.actionSteps.map(v => ({v})), x => `<p>${x.v}</p>`);
  renderList($('moduleExercises'), m.exercises.map(v => ({v})), x => `<p>${x.v}</p>`);
  renderList($('moduleMistakes'), m.mistakes.map(v => ({v})), x => `<p>${x.v}</p>`);
  const done = state.completedModules.includes(m.id);
  $('moduleStatus').textContent = done ? 'Completed' : 'In progress';
  $('moduleStatus').className = `chip ${done ? 'ok' : 'warn'}`;
  $('completeModuleBtn').textContent = done ? 'Marked complete' : 'Mark topic complete';
  const lessonsEl = $('moduleLessons');
  lessonsEl.innerHTML = m.lessons.map((lesson, idx) => {
    const open = lessonIsOpen(m.id, lesson.id);
    return `<article class="lesson-card ${open ? 'open' : ''}">
      <button type="button" class="lesson-toggle" data-lesson="${lesson.id}">
        <span class="lesson-index">Lesson ${idx + 1}</span>
        <span class="lesson-name">${lesson.title}</span>
        <span class="lesson-plus">${open ? '−' : '+'}</span>
      </button>
      <div class="lesson-content ${open ? '' : 'hidden'}">
        ${lesson.body.map(p => `<p>${p}</p>`).join('')}
      </div>
    </article>`;
  }).join('');
  const resourcesEl = $('moduleResources');
  resourcesEl.innerHTML = m.resources.map(r => `<a class="resource-link" href="${r.href}" target="_blank" rel="noreferrer"><div><strong>${r.title}</strong><span>Open source material</span></div><span>↗</span></a>`).join('');
}

function renderTopicProgress() {
  renderList($('trainingTopicProgress'), trainingModules, m => `<div class="row between center"><div><h4>${m.title}</h4><p class="meta">${m.phase}</p></div><span class="chip ${state.completedModules.includes(m.id) ? 'ok':'warn'}">${state.completedModules.includes(m.id) ? 'Complete':'In progress'}</span></div>`);
}

function renderCareerFallback() {
  $('missingSkills').innerHTML = ['interviewing','linkedin positioning','job search strategy','networking'].map(v => `<span>${v}</span>`).join('');
  $('strengths').innerHTML = ['communication','cv writing'].map(v => `<span>${v}</span>`).join('');
  renderList($('courseList'), [
    {title:'Interview Practice Foundations', provider:'Career Buddy', level:'Beginner', duration:'1 week', category:'interview preparation', skillTags:['interviewing','confidence']},
    {title:'LinkedIn Positioning Basics', provider:'Career Buddy', level:'Beginner', duration:'3 days', category:'branding', skillTags:['linkedin positioning']},
    {title:'Targeted Cover Letter Essentials', provider:'Career Buddy', level:'Beginner', duration:'45 min', category:'writing', skillTags:['cover letter writing']}
  ], x => `<h4>${x.title}</h4><p>${x.provider} • ${x.level} • ${x.duration}</p><p class="meta">${x.category} • Skills: ${x.skillTags.join(', ')}</p>`);
  renderList($('learningPlanList'), [], () => '', 'Sign in to save a learning plan.');
}

function loadPublicPreview() {
  $('sessionLabel').textContent = 'Guest preview mode';
  $('authView').classList.remove('hidden');
  $('appView').classList.remove('hidden');
  $('logoutBtn').classList.add('hidden');
  $('displayName').textContent = 'Guest';
  $('userBadge').textContent = 'Preview';
  renderCompletionSummary();
  renderTrainingTopics();
  renderSelectedModule();
  renderTopicProgress();
  $('missionText').textContent = 'Career Buddy helps users understand their goals, create a personalised learning path, prepare for interviews, apply effectively, and keep growing after they get a job.';
  $('readinessScore').textContent = '42%';
  $('marketCount').textContent = '7';
  $('missingCount').textContent = '4';
  $('applicationsCount').textContent = '0';
  renderList($('journeyList'), [
    {step:'Clarify one target role and rewrite your profile text.'},
    {step:'Run a traffic-light review on two vacancies.'},
    {step:'Practice recruiter outreach and interview answers.'}
  ], item => `<p>${item.step}</p>`);
  renderList($('assessmentList'), [
    {label:'Profile basics completed', done:false},
    {label:'Skills evidence added', done:false},
    {label:'Target roles selected', done:false},
    {label:'Training momentum started', done:false},
    {label:'Interview practice completed', done:false}
  ], item => `<div class="row between center"><p>${item.label}</p><span class="chip ${item.done ? 'ok':'warn'}">${item.done ? 'Done':'Pending'}</span></div>`);
  renderCareerFallback();
  renderInterviewPack(null);
  resetInterviewUi();
  renderList($('sourceList'), [], () => '', 'Sign in to manage job source monitoring.');
  renderList($('jobList'), [], () => '', 'Sign in to see matched jobs.');
  renderList($('applicationList'), [], () => '', 'Sign in to track applications.');
  $('adminStats').innerHTML = '<div class="panel admin-note">Create the first account to unlock the admin view.</div>';
}

function renderInterviewPack(item) {
  if (!item) {
    $('interviewOutput').innerHTML = '<div class="item"><p>No interview prep generated yet.</p></div>';
    return;
  }
  $('interviewOutput').innerHTML = `<pre><strong>Role</strong>: ${item.role}\n<strong>Company</strong>: ${item.company}\n\n<strong>CV improvement</strong>\n- ${item.cvImprovements.join('\n- ')}\n\n<strong>Interview practice</strong>\n- ${item.interviewPractice.join('\n- ')}\n\n<strong>Cover letter assistance</strong>\n${item.coverLetterAssist}</pre>`;
}

async function loadOverview() {
  const data = await api(`/api/dashboard?completed=${state.completedModules.length}`);
  $('missionText').textContent = data.mission;
  $('readinessScore').textContent = `${data.career.readinessScore}%`;
  $('marketCount').textContent = data.career.marketSkills.length;
  $('missingCount').textContent = data.career.missingSkills.length;
  $('applicationsCount').textContent = data.applicationsCount;
  renderList($('journeyList'), data.career.suggestedJourney.map(step => ({ step })), item => `<p>${item.step}</p>`);
  renderList($('assessmentList'), data.assessment.checks, item => `<div class="row between center"><p>${item.label}</p><span class="chip ${item.done ? 'ok':'warn'}">${item.done ? 'Done' : 'Pending'}</span></div>`);
}

function renderExtractedSkills(skills=[]) {
  const host = $('extractedSkills');
  if (!host) return;
  if (!skills.length) {
    host.innerHTML = '<span class="empty-note">No skills extracted yet. Paste CV text or upload a TXT/MD CV to generate them.</span>';
    return;
  }
  host.innerHTML = skills.map(skill => `<span>${skill}</span>`).join('');
}

async function loadProfile() {
  const data = await api('/api/profile');
  const form = $('profileForm');
  form.headline.value = data.headline || '';
  form.summary.value = data.summary || '';
  form.skills.value = data.skills || '';
  if (form.email) form.email.value = data.email || '';
  if (form.phone) form.phone.value = data.phone || '';
  if (form.location) form.location.value = data.location || '';
  if (form.linkedin) form.linkedin.value = data.linkedin || '';
  form.targetRoles.value = data.targetRoles || '';
  form.goals.value = data.goals || '';
  form.experienceLevel.value = data.experienceLevel || '';
  if (form.cvText) form.cvText.value = data.cvText || '';
  renderExtractedSkills(data.extractedSkills || []);
  if ($('cvHelperText')) $('cvHelperText').textContent = data.extractedSkills?.length ? `Career Buddy detected ${data.extractedSkills.length} evidenced skills and filled available profile fields from your CV.` : 'CV upload is optional. It improves personalisation, but the training hub still works without it.';
}

async function loadCareer() {
  const data = await api(`/api/career-development?completed=${state.completedModules.length}`);
  $('missingSkills').innerHTML = data.career.missingSkills.map(v => `<span>${v}</span>`).join('') || '<span>No major gap detected</span>';
  const strengths = data.career.strengths?.length ? data.career.strengths : (data.career.extractedSkills || []).slice(0, 6);
  $('strengths').innerHTML = strengths.map(v => `<span>${v}</span>`).join('') || '<span>Add skills in profile</span>';
  renderList($('courseList'), data.courseRecommendations, item => `<h4>${item.title}</h4><p>${item.provider} • ${item.level} • ${item.duration}</p><p class="meta">${item.category} • Skills: ${item.skillTags.join(', ')}</p>`, 'Save your profile to get recommendations.');
  renderList($('learningPlanList'), data.plan, item => `<h4>${item.title}</h4><p>${item.provider || 'Provider not set'} • ${item.status}</p><p class="meta">${item.category || 'Category not set'}</p><p>${item.notes || ''}</p>`);
}

async function loadInterview() {
  const data = await api('/api/interview-prep');
  renderInterviewPack(data.latest);
  if (state.interview.sessionId) {
    try {
      const results = await api(`/api/mock-interview/sessions/${state.interview.sessionId}/results`);
      state.interview.latestResults = results;
      renderInterviewResults(results);
    } catch {
      state.interview.sessionId = '';
      saveSession();
      resetInterviewUi();
    }
  } else {
    resetInterviewUi();
  }
}


function getSpeechRecognitionCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function resetInterviewUi() {
  const ids = ['interviewQuestion','interviewPartialTranscript','interviewFinalTranscript'];
  ids.forEach(id => { if ($(id)) $(id).textContent = id === 'interviewQuestion' ? 'No question yet.' : 'Waiting for your answer…'; });
  if ($('interviewFinalTranscript')) $('interviewFinalTranscript').textContent = '';
  if ($('interviewFeedback')) $('interviewFeedback').innerHTML = '<p>Start a mock interview to receive answer-by-answer coaching.</p>';
  if ($('interviewResultsSummary')) $('interviewResultsSummary').innerHTML = '<p>No completed interview yet.</p>';
  if ($('interviewResultsList')) $('interviewResultsList').innerHTML = '';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'IDLE';
  if ($('interviewTimer')) $('interviewTimer').textContent = '00:00';
  state.interview.isPaused = false;
  state.interview.isListening = false;
  state.interview.elapsedMs = 0;
  state.interview.cameraEnabled = true;
  state.interview.phase = 'IDLE';
  clearInterval(state.interview.prepCountdown);
  state.interview.prepRemaining = 0;
  if ($('interviewNotes')) $('interviewNotes').value = '';
  if ($('interviewTypedAnswer')) $('interviewTypedAnswer').value = '';
  try { window.speechSynthesis?.cancel(); } catch {}
  applyCameraState();
  updateInterviewControls();
}

async function ensureInterviewMedia() {
  if (state.interview.stream) return state.interview.stream;
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone access are not supported in this browser.');
  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  state.interview.stream = stream;
  if ($('interviewCamera')) $('interviewCamera').srcObject = stream;
  applyCameraState();
  return stream;
}

function applyCameraState() {
  const stream = state.interview.stream;
  if (stream) {
    stream.getVideoTracks().forEach(track => {
      track.enabled = !!state.interview.cameraEnabled;
    });
  }
  const camera = $('interviewCamera');
  if (camera) camera.classList.toggle('camera-disabled', !state.interview.cameraEnabled);
}

function updateInterviewControls() {
  const hasSession = !!state.interview.sessionId;
  const isPaused = !!state.interview.isPaused;
  const isListening = !!state.interview.isListening;
  const phase = state.interview.phase || $('interviewStateBadge')?.textContent || 'IDLE';
  const canFinish = hasSession && ['LISTENING','THINKING','PAUSED','ASKING','PREPARING','COMPLETE'].includes(phase);
  const canBeginAnswer = hasSession && !isPaused && ['PREPARING','ASKING'].includes(phase);

  if ($('startMockInterviewBtn')) $('startMockInterviewBtn').disabled = hasSession && !['STOPPED','COMPLETE','IDLE'].includes(phase);
  if ($('interviewBeginAnswerBtn')) $('interviewBeginAnswerBtn').disabled = !canBeginAnswer;
  if ($('interviewEndAnswerBtn')) $('interviewEndAnswerBtn').disabled = !(hasSession && !isPaused && (isListening || phase === 'LISTENING' || (($('interviewTypedAnswer')?.value || '').trim())));
  if ($('interviewPauseBtn')) $('interviewPauseBtn').disabled = !(hasSession && !isPaused && !['COMPLETE','STOPPED'].includes(phase));
  if ($('interviewResumeBtn')) $('interviewResumeBtn').disabled = !(hasSession && isPaused);
  if ($('interviewStopBtn')) $('interviewStopBtn').disabled = !hasSession;
  if ($('interviewFinishBtn')) $('interviewFinishBtn').disabled = !canFinish;
  if ($('interviewReplayBtn')) $('interviewReplayBtn').disabled = !hasSession || !state.interview.currentQuestion;
  if ($('interviewCameraToggleBtn')) $('interviewCameraToggleBtn').textContent = state.interview.cameraEnabled ? 'Camera off' : 'Camera on';
}


function speakQuestion(text, onDone) {
  if (!('speechSynthesis' in window)) {
    onDone?.();
    return;
  }
  try { window.speechSynthesis.cancel(); } catch {}
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.lang = 'en-US';
  const voices = window.speechSynthesis.getVoices?.() || [];
  const preferred = voices.find(v => /en[-_](US|GB)/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang)) || voices[0];
  if (preferred) utterance.voice = preferred;
  let completed = false;
  const finish = () => {
    if (completed) return;
    completed = true;
    onDone?.();
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  try {
    window.speechSynthesis.speak(utterance);
    setTimeout(() => {
      if (!window.speechSynthesis.speaking && !completed) finish();
    }, 400);
  } catch {
    finish();
  }
}


function beginInterviewAnswerPhase(skipCountdown=false) {
  clearInterval(state.interview.prepCountdown);
  const total = skipCountdown ? 0 : Number(state.interview.prepSeconds || 0);
  if (!total) {
    state.interview.phase = 'LISTENING';
    if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'LISTENING';
    if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'Start answering now. You can speak, type, or use your notes.';
    updateInterviewControls();
    startInterviewListening();
    return;
  }
  state.interview.prepRemaining = total;
  state.interview.phase = 'PREPARING';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'PREPARING';
  if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = `You have ${state.interview.prepRemaining} seconds to think and write notes before answering.`;
  updateInterviewControls();
  state.interview.prepCountdown = setInterval(() => {
    state.interview.prepRemaining -= 1;
    if (state.interview.prepRemaining <= 0) {
      clearInterval(state.interview.prepCountdown);
      state.interview.prepCountdown = null;
      state.interview.phase = 'LISTENING';
      if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'LISTENING';
      if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'Preparation time ended. Start answering now.';
      updateInterviewControls();
      startInterviewListening();
      return;
    }
    if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = `You have ${state.interview.prepRemaining} seconds to think and write notes before answering.`;
  }, 1000);
}

function beginAnswerNow() {
  if (!state.interview.sessionId) return;
  clearInterval(state.interview.prepCountdown);
  state.interview.prepCountdown = null;
  beginInterviewAnswerPhase(true);
}

function replayInterviewQuestion() {
  const text = (state.interview.currentQuestion || $('interviewQuestion')?.textContent || '').trim();
  if (!text || text === 'No question yet.') {
    toast('No question to replay yet.');
    return;
  }
  if (!state.interview.sessionId) {
    toast('Start a mock interview first.');
    return;
  }
  const wasListening = !!state.interview.isListening;
  stopInterviewRecognition();
  state.interview.isPaused = false;
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'ASKING';
  if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'Replaying the current question…';
  updateInterviewControls();
  speakQuestion(text, () => {
    if (wasListening || !state.interview.isPaused) beginInterviewAnswerPhase(false);
  });
}

function startInterviewTimer() {
  clearInterval(state.interview.timerInterval);
  state.interview.startTime = Date.now() - (state.interview.elapsedMs || 0);
  state.interview.timerInterval = setInterval(() => {
    state.interview.elapsedMs = Math.max(0, Date.now() - state.interview.startTime);
    const sec = Math.floor(state.interview.elapsedMs / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    if ($('interviewTimer')) $('interviewTimer').textContent = `${mm}:${ss}`;
  }, 1000);
}

function stopInterviewRecognition() {
  state.interview.isListening = false;
  clearTimeout(state.interview.silenceTimer);
  if (state.interview.recognition) {
    try { state.interview.recognition.onend = null; state.interview.recognition.stop(); } catch {}
    state.interview.recognition = null;
  }
}

function armSilenceTimeout() {
  clearTimeout(state.interview.silenceTimer);
  state.interview.silenceTimer = setTimeout(() => endMockInterviewAnswer('silence_timeout'), 3500);
}

function startInterviewListening() {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    state.interview.isListening = true;
    state.interview.phase = 'LISTENING';
    if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'LISTENING';
    if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'Speech recognition is not available in this browser. Type your answer below or click End Answer when finished.';
    updateInterviewControls();
    return;
  }
  const recognition = new Ctor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
  state.interview.recognition = recognition;
  state.interview.isListening = true;
  state.interview.phase = 'LISTENING';
  state.interview.finalText = state.interview.finalText || '';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'LISTENING';
  updateInterviewControls();
  recognition.onresult = (event) => {
    let interim = '';
    let finalText = state.interview.finalText;
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalText += `${transcript} `;
      else interim += transcript;
    }
    state.interview.finalText = finalText.trim();
    if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = interim || 'Listening…';
    if ($('interviewFinalTranscript')) $('interviewFinalTranscript').textContent = state.interview.finalText;
    armSilenceTimeout();
  };
  recognition.onerror = () => {};
  recognition.onend = () => {
    if (state.interview.isListening) {
      try { recognition.start(); } catch {}
    }
  };
  try { recognition.start(); } catch {}
  armSilenceTimeout();
}

async function startMockInterview() {
  if (!state.token) return toast('Sign in first.');
  try {
    await ensureInterviewMedia();
    const payload = {
      role: $('mockRole').value,
      mode: $('mockMode').value,
      difficulty: $('mockDifficulty').value,
      jobAdUrl: $('mockJobUrl').value,
      resumeText: $('mockResumeText').value,
      prepSeconds: Number($('mockPrepTime')?.value || 0),
      answerStyle: $('mockAnswerStyle')?.value || 'spoken'
    };
    const data = await api('/api/mock-interview/sessions', { method: 'POST', body: JSON.stringify(payload) });
    state.interview.sessionId = data.sessionId;
    state.interview.currentTurnId = data.turnId;
    state.interview.currentQuestion = data.question;
    state.interview.finalText = '';
    state.interview.isPaused = false;
    state.interview.elapsedMs = 0;
    state.interview.prepSeconds = Number(payload.prepSeconds || 0);
    state.interview.answerStyle = payload.answerStyle || 'spoken';
    state.interview.phase = 'ASKING';
    if ($('interviewNotes')) $('interviewNotes').value = '';
    if ($('interviewTypedAnswer')) $('interviewTypedAnswer').value = '';
    saveSession();
    if ($('interviewQuestion')) $('interviewQuestion').textContent = data.question;
    if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'AI is asking the question…';
    if ($('interviewFinalTranscript')) $('interviewFinalTranscript').textContent = '';
    if ($('interviewFeedback')) $('interviewFeedback').innerHTML = '<p>Answer naturally. Click End Answer when you are done.</p>';
    if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'ASKING';
    startInterviewTimer();
    updateInterviewControls();
    speakQuestion(data.question, () => beginInterviewAnswerPhase(false));
    toast('Mock interview started.');
  } catch (err) {
    toast(err.message);
  }
}

async function endMockInterviewAnswer(reason='user_click') {
  if (!state.interview.sessionId || !state.interview.currentTurnId) return;
  if ($('interviewEndAnswerBtn')) $('interviewEndAnswerBtn').disabled = true;
  stopInterviewRecognition();
  state.interview.phase = 'THINKING';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'THINKING';
  const spokenText = ($('interviewFinalTranscript')?.textContent || state.interview.finalText || '').trim();
  const typedText = ($('interviewTypedAnswer')?.value || '').trim();
  const notesText = ($('interviewNotes')?.value || '').trim();
  const answerText = [typedText || spokenText, notesText ? `Answer notes: ${notesText}` : ''].filter(Boolean).join('\n\n');
  try {
    const data = await api(`/api/mock-interview/sessions/${state.interview.sessionId}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answerText, endReason: reason })
    });
    renderInterviewTurnFeedback(data.evaluation);
    if (data.complete) {
      if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'COMPLETE';
      updateInterviewControls();
      await loadMockInterviewResults();
      toast('Interview completed. Review your results below.');
      return;
    }
    state.interview.currentQuestion = data.nextQuestion;
    state.interview.currentTurnId = data.nextTurnId;
    state.interview.finalText = '';
    state.interview.phase = 'ASKING';
    if ($('interviewTypedAnswer')) $('interviewTypedAnswer').value = '';
    if ($('interviewNotes')) $('interviewNotes').value = '';
    if ($('interviewQuestion')) $('interviewQuestion').textContent = data.nextQuestion;
    if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'AI is asking the next question…';
    if ($('interviewFinalTranscript')) $('interviewFinalTranscript').textContent = '';
    if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'ASKING';
    updateInterviewControls();
    speakQuestion(data.nextQuestion, () => beginInterviewAnswerPhase(false));
  } catch (err) {
    toast(err.message);
    if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'ERROR';
  }
}

function renderInterviewTurnFeedback(evaluation) {
  if (!evaluation || !$('interviewFeedback')) return;
  $('interviewFeedback').innerHTML = `
    <div class="item"><h4>Score: ${evaluation.score}</h4></div>
    <div class="item"><strong>Strengths</strong><p>${(evaluation.strengths || []).join(' ')}</p></div>
    <div class="item"><strong>Improvements</strong><p>${(evaluation.improvements || []).join(' ')}</p></div>
    <div class="item"><strong>Best answer rewrite</strong><p>${evaluation.bestAnswer || ''}</p></div>`;
}

async function loadMockInterviewResults() {
  if (!state.interview.sessionId) return;
  const results = await api(`/api/mock-interview/sessions/${state.interview.sessionId}/results`);
  state.interview.latestResults = results;
  renderInterviewResults(results);
}

function renderInterviewResults(results) {
  if (!results) return;
  if ($('interviewResultsSummary')) $('interviewResultsSummary').innerHTML = `<div class="row between center"><div><h4>${results.role}</h4><p class="meta">${results.mode} • ${results.difficulty}</p></div><div class="score-badge">${results.overallScore ?? '—'}</div></div>`;
  if ($('interviewResultsList')) $('interviewResultsList').innerHTML = (results.turns || []).map((turn, index) => `
    <article class="lesson-card open">
      <div class="lesson-toggle static-row"><span class="lesson-index">Q${index + 1}</span><span class="lesson-name">${turn.question}</span><span class="lesson-plus">${turn.evaluation?.score ?? '—'}</span></div>
      <div class="lesson-content">
        <p><strong>Your answer:</strong> ${turn.answer || 'No answer captured.'}</p>
        <p><strong>Strengths:</strong> ${(turn.evaluation?.strengths || []).join(' ')}</p>
        <p><strong>Improve:</strong> ${(turn.evaluation?.improvements || []).join(' ')}</p>
        <p><strong>Best answer rewrite:</strong> ${turn.evaluation?.bestAnswer || ''}</p>
      </div>
    </article>`).join('');
}

async function finishMockInterview() {
  if (!state.interview.sessionId) return;
  stopInterviewRecognition();
  try { window.speechSynthesis?.cancel(); } catch {}
  clearInterval(state.interview.timerInterval);
  clearInterval(state.interview.prepCountdown);
  await loadMockInterviewResults();
  state.interview.phase = 'COMPLETE';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'COMPLETE';
  updateInterviewControls();
}

function pauseMockInterview() {
  if (!state.interview.sessionId || state.interview.isPaused) return;
  state.interview.isPaused = true;
  stopInterviewRecognition();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  clearInterval(state.interview.timerInterval);
  clearInterval(state.interview.prepCountdown);
  state.interview.elapsedMs = Math.max(0, Date.now() - (state.interview.startTime || Date.now()));
  state.interview.phase = 'PAUSED';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'PAUSED';
  if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'Interview paused. Resume when you are ready.';
  updateInterviewControls();
}

function resumeMockInterview() {
  if (!state.interview.sessionId || !state.interview.isPaused) return;
  state.interview.isPaused = false;
  startInterviewTimer();
  if (state.interview.phase === 'PAUSED') state.interview.phase = 'PREPARING';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'PREPARING';
  if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'Resuming interview…';
  updateInterviewControls();
  beginInterviewAnswerPhase(false);
}

function stopMockInterview() {
  if (!state.interview.sessionId) return;
  state.interview.isPaused = false;
  stopInterviewRecognition();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  clearInterval(state.interview.timerInterval);
  clearInterval(state.interview.prepCountdown);
  state.interview.sessionId = '';
  state.interview.currentTurnId = '';
  state.interview.currentQuestion = '';
  state.interview.finalText = '';
  state.interview.elapsedMs = 0;
  state.interview.phase = 'STOPPED';
  if ($('interviewTypedAnswer')) $('interviewTypedAnswer').value = '';
  saveSession();
  if ($('interviewQuestion')) $('interviewQuestion').textContent = 'Interview stopped. Start a new mock interview when ready.';
  if ($('interviewPartialTranscript')) $('interviewPartialTranscript').textContent = 'Interview stopped.';
  if ($('interviewFinalTranscript')) $('interviewFinalTranscript').textContent = '';
  if ($('interviewStateBadge')) $('interviewStateBadge').textContent = 'STOPPED';
  updateInterviewControls();
  toast('Interview stopped.');
}

function toggleInterviewCamera() {
  state.interview.cameraEnabled = !state.interview.cameraEnabled;
  applyCameraState();
  updateInterviewControls();
}

async function loadJobs() {
  const [sources, jobs, monitor] = await Promise.all([api('/api/job-sources'), api('/api/jobs'), api('/api/job-monitor/status')]);
  state.monitor = monitor;
  if ($('jobMonitorSummary')) {
    const s = monitor.summary || {};
    const settings = monitor.settings || {};
    $('jobMonitorSummary').innerHTML = `
      <div class="row between center wrap-gap">
        <div><strong>${s.sources || 0}</strong><span class="meta"> sources</span></div>
        <div><strong>${s.jobs || 0}</strong><span class="meta"> matched jobs</span></div>
        <div><strong>${s.autoEnabledSources || 0}</strong><span class="meta"> auto-scanned</span></div>
        <div><strong>${settings.intervalMinutes || 5} min</strong><span class="meta"> interval</span></div>
      </div>
      <p class="meta">${settings.lastAutoScanSummary || 'Auto-scan will check enabled sources on a repeating interval while the app is running.'}</p>`;
  }
  if ($('autoScanEnabled')) $('autoScanEnabled').checked = monitor.settings?.autoScanEnabled !== false;
  if ($('scanInterval')) $('scanInterval').value = String(monitor.settings?.intervalMinutes || 5);
  renderList($('sourceList'), sources, item => `
    <div class="row between center wrap-gap">
      <div>
        <h4><a href="${item.url}" target="_blank" rel="noreferrer">Open monitored source ↗</a></h4>
        <p>${item.field || 'Field not set'} • ${item.location || 'Location not set'}</p>
        <p class="meta break-all">${item.url}</p>
        <p class="meta">Keywords: ${item.keywords || '-'}</p>
        <p class="meta">${item.lastCheckedAt ? `Last checked ${new Date(item.lastCheckedAt).toLocaleString()}` : 'Not scanned yet'} • Status: ${item.status || 'idle'}</p>
        <p class="meta">Source type: ${item.url ? (item.url.includes('greenhouse.io') ? 'greenhouse' : item.url.includes('lever.co') ? 'lever' : item.url.includes('smartrecruiters.com') ? 'smartrecruiters' : item.url.includes('ashbyhq.com') ? 'ashby' : item.url.includes('myworkdaysite.com') ? 'workday' : item.url.includes('teamtailor.com') ? 'teamtailor' : 'generic') : 'generic'}</p>
        ${item.lastResult ? `<p>${item.lastResult}</p>` : ''}
        ${item.lastError ? `<p class="error-inline">Last error: ${item.lastError}</p>` : ''}
      </div>
      <div class="stack compact-actions">
        <button data-scan="${item.id}" type="button">Scan now</button>
        <button data-toggle-auto="${item.id}" type="button" class="secondary-action">${item.autoScanEnabled === false ? 'Enable auto-scan' : 'Pause auto-scan'}</button>
      </div>
    </div>`, 'No sources saved yet.');
  renderList($('jobList'), jobs, item => `<h4>${item.title} — ${item.company}</h4><p>Fit score: ${item.fit}%</p><p>${item.notes || ''}</p><p class="meta">Source type: ${item.siteType || 'generic'}</p>${item.jobUrl ? `<p class="meta"><a href="${item.jobUrl}" target="_blank" rel="noreferrer">Open direct job ad ↗</a></p><p class="meta break-all">${item.jobUrl}</p>` : ''}`, 'No matched jobs yet.');
}

async function loadApplications() {
  const items = await api('/api/applications');
  renderList($('applicationList'), items, item => `<h4>${item.role} — ${item.company}</h4><p>${item.status}</p><p class="meta">${item.notes || ''}</p>`, 'No applications tracked yet.');
}

async function loadAdmin() {
  if (!state.user || state.user.role !== 'admin') {
    $('adminStats').innerHTML = '<div class="panel admin-note">Admin access only.</div>';
    return;
  }
  const data = await api('/api/admin/overview');
  const stats = [
    ['Users', data.users], ['Learning plans', data.learningPlans], ['Interview sessions', data.interviewSessions],
    ['Job sources', data.jobSources], ['Jobs', data.jobs], ['Applications', data.applications]
  ];
  $('adminStats').innerHTML = stats.map(([label, value]) => `<div class="panel stat colorful-card cyan"><span>${label}</span><strong>${value}</strong></div>`).join('');
}

async function loadAll() {
  renderCompletionSummary();
  renderTrainingTopics();
  renderSelectedModule();
  renderTopicProgress();
  await Promise.allSettled([loadOverview(), loadProfile(), loadCareer(), loadInterview(), loadJobs(), loadApplications(), loadAdmin()]);
}

function renderSession() {
  const loggedIn = !!(state.token && state.user);
  $('displayName').textContent = loggedIn ? state.user.name : 'Guest';
  $('userBadge').textContent = loggedIn ? state.user.role : 'Preview';
  $('logoutBtn').classList.toggle('hidden', !loggedIn);
  if (loggedIn) {
    $('sessionLabel').textContent = `Signed in as ${state.user.name}`;
    $('authView').classList.add('hidden');
    $('appView').classList.remove('hidden');
    loadAll().catch(err => toast(err.message));
  } else {
    loadPublicPreview();
  }
}

function bindEvents() {
  $('registerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/auth/register', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      e.target.reset();
      toast('Account created. Log in now.');
    } catch (err) { toast(err.message); }
  });
  $('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/api/auth/login', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      state.token = data.token;
      state.user = data.user;
      saveSession();
      e.target.reset();
      renderSession();
      toast('Logged in.');
    } catch (err) { toast(err.message); }
  });
  $('logoutBtn')?.addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method:'POST' }); } catch {}
    state.token = '';
    state.user = null;
    saveSession();
    renderSession();
  });
  $('profileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      await api('/api/profile', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      await Promise.allSettled([loadProfile(), loadOverview(), loadCareer()]);
      toast('Profile updated and skills refreshed.');
    } catch (err) { toast(err.message); }
  });
  $('learningPlanForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      await api('/api/learning-plan', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      e.target.reset();
      await loadCareer();
      toast('Learning plan added.');
    } catch (err) { toast(err.message); }
  });
  $('interviewPrepForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      const data = await api('/api/interview-prep', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      renderInterviewPack(data);
      toast('Interview prep generated.');
    } catch (err) { toast(err.message); }
  });
  $('tailorForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      const data = await api('/api/tailor', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      $('tailorOutput').innerHTML = `<div class="item"><h4>Positioning summary</h4><p>${data.summary}</p></div><div class="item"><h4>Matched keywords</h4><p>${(data.matchedKeywords||[]).length ? data.matchedKeywords.join(', ') : 'No strong overlap detected yet. Use the cover letter to bridge the fit.'}</p></div><div class="item"><h4>Possible gaps to address</h4><p>${(data.missingKeywords||[]).length ? data.missingKeywords.join(', ') : 'No major gaps highlighted from the pasted advert.'}</p></div><div class="item"><h4>CV focus</h4><ul>${(data.cvBullets||[]).map(v => `<li>${v}</li>`).join('')}</ul></div><div class="item"><h4>Evidence to mention</h4><ul>${(data.evidenceSuggestions||[]).map(v => `<li>${v}</li>`).join('')}</ul></div><div class="item"><h4>Recruiter angle</h4><p>${data.recruiterAngle || ''}</p></div><div class="item"><h4>Cover letter draft</h4><p>${data.coverLetter}</p></div>`;
      toast('Tailoring generated.');
    } catch (err) { toast(err.message); }
  });
  $('questionsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      const data = await api('/api/recruiter-questions', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      renderList($('questionOutput'), data.questions.map(q => ({q})), x => `<p>${x.q}</p>`);
      toast('Questions generated.');
    } catch (err) { toast(err.message); }
  });
  $('applicationForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      await api('/api/applications', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      e.target.reset();
      await Promise.allSettled([loadApplications(), loadOverview()]);
      toast('Application saved.');
    } catch (err) { toast(err.message); }
  });
  $('sourceForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      await api('/api/job-sources', { method:'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
      e.target.reset();
      await loadJobs();
      toast('Job source saved.');
    } catch (err) { toast(err.message); }
  });
  $('sourceList')?.addEventListener('click', async (e) => {
    const scanBtn = e.target.closest('[data-scan]');
    const toggleBtn = e.target.closest('[data-toggle-auto]');
    if (!scanBtn && !toggleBtn) return;
    if (!state.token) return toast('Sign in first.');
    try {
      if (scanBtn) {
        await api(`/api/job-sources/${scanBtn.dataset.scan}/scan`, { method:'POST' });
        toast('Source scanned.');
      }
      if (toggleBtn) {
        const source = (await api('/api/job-sources')).find(item => item.id === toggleBtn.dataset.toggleAuto);
        await api(`/api/job-sources/${toggleBtn.dataset.toggleAuto}`, { method:'PATCH', body: JSON.stringify({ autoScanEnabled: !(source?.autoScanEnabled !== false) }) });
        toast('Auto-scan setting updated.');
      }
      await loadJobs();
    } catch (err) { toast(err.message); }
  });
  $('scanAllBtn')?.addEventListener('click', async () => {
    if (!state.token) return toast('Sign in first.');
    try {
      const out = await api('/api/job-monitor/scan-all', { method:'POST' });
      await loadJobs();
      toast(`Scan complete: ${out.inserted} new, ${out.updated} updated.`);
    } catch (err) { toast(err.message); }
  });
  $('jobMonitorSettingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.token) return toast('Sign in first.');
    try {
      await api('/api/job-monitor/settings', { method:'POST', body: JSON.stringify({ autoScanEnabled: $('autoScanEnabled').checked, intervalMinutes: Number($('scanInterval').value || 5) }) });
      await loadJobs();
      toast('Monitor settings saved.');
    } catch (err) { toast(err.message); }
  });
  $('completeModuleBtn')?.addEventListener('click', () => {
    const id = state.selectedModuleId;
    if (!state.completedModules.includes(id)) state.completedModules.push(id);
    saveSession();
    renderCompletionSummary();
    renderTrainingTopics();
    renderSelectedModule();
    renderTopicProgress();
    if (state.token) { loadOverview().catch(() => {}); loadCareer().catch(() => {}); }
    toast('Topic marked complete.');
  });
  $('trainingTopics')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-module]');
    if (!btn) return;
    state.selectedModuleId = btn.dataset.module;
    saveSession();
    renderTrainingTopics();
    renderSelectedModule();
  });
  $('moduleLessons')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lesson]');
    if (!btn) return;
    toggleLesson(state.selectedModuleId, btn.dataset.lesson);
  });
  $('startMockInterviewBtn')?.addEventListener('click', startMockInterview);
  $('interviewEndAnswerBtn')?.addEventListener('click', () => endMockInterviewAnswer('user_click'));
  $('interviewPauseBtn')?.addEventListener('click', pauseMockInterview);
  $('interviewResumeBtn')?.addEventListener('click', resumeMockInterview);
  $('interviewStopBtn')?.addEventListener('click', stopMockInterview);
  $('interviewCameraToggleBtn')?.addEventListener('click', toggleInterviewCamera);
  $('interviewReplayBtn')?.addEventListener('click', replayInterviewQuestion);
  $('interviewFinishBtn')?.addEventListener('click', finishMockInterview);
  $('interviewBeginAnswerBtn')?.addEventListener('click', beginAnswerNow);
  $('interviewTypedAnswer')?.addEventListener('input', updateInterviewControls);
  $('cvFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if ($('cvHelperText')) $('cvHelperText').textContent = `Reading ${file.name}...`;
      const result = await loadCvFileToProfile(file);
      if (!result.text || !result.text.trim()) throw new Error('No readable text was found in that file.');
      if ($('cvText')) $('cvText').value = result.text;
      applyExtractedProfileToForm(result.extractedProfile || {}, { onlyEmpty: true });
      renderExtractedSkills(result.extractedSkills || []);
      if ($('cvHelperText')) $('cvHelperText').textContent = `Loaded ${file.name}. Suggested profile fields were filled where empty. Save profile to keep them.`;
      toast(`Loaded CV text from ${file.name}. Suggested profile fields were filled where possible.`);
    } catch (err) {
      if ($('cvHelperText')) $('cvHelperText').textContent = 'CV upload is optional. TXT, MD, PDF, and DOCX are supported with local parsing.';
      toast(err.message || 'Could not read that CV file.');
      e.target.value = '';
    }
  });
  $('refreshInterviewResultsBtn')?.addEventListener('click', () => loadMockInterviewResults().catch(err => toast(err.message)));
  $$('.tab').forEach(btn => btn.addEventListener('click', () => setActiveTab(btn.dataset.tab)));
  window.addEventListener('hashchange', () => setActiveTab((location.hash || '#overview').slice(1), false));
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  setActiveTab((location.hash || '#overview').slice(1), false);
  renderSession();
});
