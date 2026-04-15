const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({
      users: [], profiles: {}, learningPlans: {}, applications: {},
      jobSources: {}, jobs: {}, interviewPacks: {}, sessions: {}, interviewSessions: {}
    }, null, 2));
    return;
  }
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  let changed = false;
  if (!db.interviewSessions) { db.interviewSessions = {}; changed = true; }
  if (!db.sessions) { db.sessions = {}; changed = true; }
  if (!db.monitorSettings) { db.monitorSettings = { autoScanEnabled: true, intervalMinutes: 5, lastAutoScanAt: '', lastAutoScanSummary: '' }; changed = true; }
  Object.keys(db.jobSources || {}).forEach(userId => {
    (db.jobSources[userId] || []).forEach(source => {
      if (typeof source.autoScanEnabled === 'undefined') { source.autoScanEnabled = true; changed = true; }
      if (!source.status) { source.status = 'idle'; changed = true; }
      if (typeof source.lastError === 'undefined') { source.lastError = ''; changed = true; }
    });
  });
  if (changed) fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}
ensureDb();

function loadDb() { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); }
function saveDb(db) { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); }
function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const type = {
    '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8',
    '.json':'application/json; charset=utf-8','.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml'
  }[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, buf) => {
    if (err) return json(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': type });
    res.end(buf);
  });
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 15e6) req.destroy(); });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}
function hashPassword(password) { return crypto.createHash('sha256').update(String(password)).digest('hex'); }
function makeId(prefix='id') { return `${prefix}_${crypto.randomBytes(6).toString('hex')}`; }
function getToken(req) {
  const auth = req.headers.authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7) : '';
}
function getUser(req, db) {
  const token = getToken(req);
  const userId = db.sessions[token];
  if (!userId) return null;
  return db.users.find(u => u.id === userId) || null;
}
function defaultProfile(name='') {
  return {
    headline: '', summary: '', skills: 'communication, cv writing', targetRoles: '', goals: '', experienceLevel: '',
    cvText: '', cvFileName: '', name, email: '', phone: '', location: '', linkedin: ''
  };
}
function splitSkills(s='') {
  return String(s).split(',').map(v => v.trim().toLowerCase()).filter(Boolean);
}
const marketSkills = ['communication','interviewing','cv writing','linkedin positioning','job search strategy','cover letter writing','networking'];
const extractionPatterns = [
  { skill: 'communication', patterns: [/\bcommunication\b/i, /stakeholder/i, /presentation/i, /presented/i] },
  { skill: 'interviewing', patterns: [/\binterview/i, /public speaking/i, /panel discussion/i] },
  { skill: 'cv writing', patterns: [/\bcv\b/i, /resume/i, /application materials/i] },
  { skill: 'linkedin positioning', patterns: [/linkedin/i, /personal brand/i, /professional profile/i] },
  { skill: 'job search strategy', patterns: [/job search/i, /career strategy/i, /market research/i, /role targeting/i] },
  { skill: 'cover letter writing', patterns: [/cover letter/i, /motivation letter/i] },
  { skill: 'networking', patterns: [/networking/i, /recruiter/i, /stakeholder/i, /industry events?/i] },
  { skill: 'project management', patterns: [/project management/i, /led a project/i, /managed project/i, /coordinated/i] },
  { skill: 'data analysis', patterns: [/data analysis/i, /analysed/i, /analyzed/i, /python/i, /excel/i, /sql/i] },
  { skill: 'research', patterns: [/research/i, /literature review/i, /publication/i, /thesis/i, /doctoral/i, /phd/i] },
  { skill: 'energy systems', patterns: [/energy/i, /thermal/i, /renewable/i, /storage/i, /grid/i] },
  { skill: 'leadership', patterns: [/leadership/i, /led team/i, /supervised/i, /mentored/i] },
  { skill: 'problem solving', patterns: [/problem solving/i, /solved/i, /improved/i, /optimized/i, /optimised/i] }
];

function extractSkillsFromCv(cvText='') {
  const text = String(cvText || '').toLowerCase();
  if (!text.trim()) return [];
  const matches = [];
  extractionPatterns.forEach(item => {
    if (item.patterns.some(pattern => pattern.test(text))) matches.push(item.skill);
  });
  return [...new Set(matches)].sort();
}

function normaliseSpace(v='') {
  return String(v || '').replace(/\s+/g, ' ').trim();
}
function dedupeLines(text='') {
  const seen = new Set();
  return String(text || '').split(/\r?\n/).map(v => normaliseSpace(v)).filter(v => {
    if (!v) return false;
    const key = v.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractContactInfo(cvText='') {
  const text = String(cvText || '');
  const email = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i) || [])[0] || '';
  const phone = (text.match(/(?:\+?\d[\d\s().-]{7,}\d)/) || [])[0] || '';
  const linkedin = (text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[A-Za-z0-9\-_/%.?=&]+/i) || [])[0] || '';
  const locationMatch = dedupeLines(text).find(line => /(?:finland|helsinki|espoo|oulu|tampere|turku|vantaa|stockholm|sweden|norway|denmark|remote|hybrid)/i.test(line));
  return { email: normaliseSpace(email), phone: normaliseSpace(phone), linkedin: normaliseSpace(linkedin), location: normaliseSpace(locationMatch || '') };
}
function extractProfileFromCv(cvText='', fallbackName='') {
  const text = String(cvText || '');
  const lines = dedupeLines(text).slice(0, 60);
  const contacts = extractContactInfo(text);
  const filtered = lines.filter(line => ![contacts.email, contacts.phone, contacts.linkedin].includes(line) && !/^https?:\/\//i.test(line));
  const nameLine = filtered.find(line => /^[A-Z][A-Za-z' -]{2,}(?:\s+[A-Z][A-Za-z' -]{2,}){1,3}$/.test(line) && line.length < 50) || fallbackName || '';
  const roleKeywords = /(engineer|researcher|scientist|manager|analyst|specialist|consultant|developer|coordinator|designer|lead|officer|teacher|lecturer|advisor|assistant|student|phd|doctoral)/i;
  const headline = filtered.find(line => roleKeywords.test(line) && line.toLowerCase() !== String(nameLine).toLowerCase()) || '';
  const summaryCandidates = filtered.filter(line => line !== nameLine && line !== headline && line.length > 35 && !/^[A-Z\s]{3,}$/.test(line)).slice(0, 3);
  const summary = summaryCandidates.join(' ').slice(0, 500);
  const targetRoles = headline ? headline.split(/[|,/]+/).map(v => normaliseSpace(v)).filter(Boolean).slice(0, 3).join(', ') : '';
  const years = [...text.matchAll(/((?:19|20)\d{2})/g)].map(m => Number(m[1]));
  let experienceLevel = '';
  if (years.length >= 2) {
    const span = Math.max(...years) - Math.min(...years);
    experienceLevel = span >= 8 ? 'Senior' : span >= 3 ? 'Mid-level' : 'Early career';
  } else if (/phd|doctoral/i.test(text)) experienceLevel = 'Advanced research';
  else if (/intern|student/i.test(text)) experienceLevel = 'Early career';
  const goals = targetRoles ? `Move toward ${targetRoles.split(',')[0]} opportunities with stronger evidence and targeted applications.` : '';
  return {
    name: normaliseSpace(nameLine || fallbackName),
    headline: normaliseSpace(headline),
    summary: normaliseSpace(summary),
    targetRoles: normaliseSpace(targetRoles),
    experienceLevel: normaliseSpace(experienceLevel),
    goals: normaliseSpace(goals),
    ...contacts
  };
}
function mergeProfileWithCv(profile, extractedProfile={}) {
  const out = { ...profile };
  ['name','headline','summary','targetRoles','goals','experienceLevel','email','phone','location','linkedin'].forEach(key => {
    if (!normaliseSpace(out[key])) out[key] = normaliseSpace(extractedProfile[key] || '');
  });
  return out;
}

function enrichProfile(profile) {
  const extractedSkills = extractSkillsFromCv(profile.cvText || '');
  const extractedProfile = extractProfileFromCv(profile.cvText || '', profile.name || '');
  const merged = mergeProfileWithCv({ ...profile }, extractedProfile);
  return { ...merged, extractedProfile, extractedSkills, allSkills: [...new Set([...splitSkills(merged.skills), ...extractedSkills])].sort() };
}

function buildCareer(profile, doneCount=0) {
  const enriched = enrichProfile(profile);
  const skills = enriched.allSkills;
  const cvBoost = String(profile.cvText || '').trim() ? 1 : 0;
  const strengths = skills.filter(s => marketSkills.includes(s));
  const missingSkills = marketSkills.filter(s => !skills.includes(s)).slice(0, Math.max(1, 4 - cvBoost));
  const readinessScore = Math.min(100, Math.max(15, strengths.length * 12 + doneCount * 8 + cvBoost * 6 + Math.min(enriched.extractedSkills.length, 4) * 2));
  return {
    marketSkills,
    strengths,
    missingSkills,
    extractedSkills: enriched.extractedSkills,
    allSkills: enriched.allSkills,
    readinessScore,
    suggestedJourney: [
      'Clarify your target role and write a focused professional summary.',
      'Work through the training topics in order and complete the exercises.',
      'Practice interview stories before sending many applications.',
      'Use Apply Support only after your profile and evidence are sharper.'
    ]
  };
}
function parseCompleted(reqUrl) {
  const u = new URL(reqUrl, 'http://localhost');
  return Number(u.searchParams.get('completed') || '0') || 0;
}

function normaliseText(value='') { return String(value || '').replace(/\s+/g, ' ').trim(); }

function unique(arr) { return [...new Set((arr || []).filter(Boolean))]; }
function extractKeywordsFromJobAd(text='') {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  const lowered = cleaned.toLowerCase();
  const phrases = [
    'project management','data analysis','problem solving','stakeholder management','communication','leadership','research','energy systems','cover letter writing','networking','linkedin positioning','job search strategy','interviewing'
  ].filter(p => lowered.includes(p));
  const singleWords = unique((cleaned.match(/\b[A-Za-z][A-Za-z+\/-]{3,}\b/g) || []).map(v => v.toLowerCase()))
    .filter(v => !['with','that','this','from','have','will','your','role','team','work','years','experience','about','using','their','they','must','should','able','skills','skill','candidate','position','application','requirements'].includes(v));
  return unique([...phrases, ...singleWords]).slice(0, 10);
}
function buildTailoring(profile, body={}) {
  const enriched = enrichProfile(profile || defaultProfile(''));
  const role = String(body.role || '').trim() || 'the target role';
  const jobAd = String(body.jobAd || '').trim();
  const keywords = extractKeywordsFromJobAd(jobAd);
  const userSkills = enriched.allSkills || [];
  const matched = keywords.filter(k => userSkills.some(s => s.includes(k) || k.includes(s))).slice(0, 6);
  const missing = keywords.filter(k => !matched.includes(k)).slice(0, 4);
  const evidencePool = unique([
    enriched.headline,
    enriched.summary,
    ...(enriched.cvText ? enriched.cvText.split(/\n+/).slice(0, 8) : [])
  ].map(normaliseText)).filter(Boolean);
  const evidence = evidencePool.slice(0, 3);
  const cvBullets = unique([
    matched[0] ? `Lead with evidence of ${matched[0]} in your summary and first CV bullets.` : 'Lead with your most role-relevant evidence in the summary and first CV bullets.',
    matched[1] ? `Mirror the vacancy language around ${matched[1]} naturally in your achievements.` : 'Mirror the vacancy language naturally in your achievements.',
    evidence[0] ? `Use a proof point such as: “${evidence[0].slice(0,120)}${evidence[0].length>120?'…':''}”.` : 'Add one quantified achievement near the top of the CV.',
    missing[0] ? `Bridge any lighter area around ${missing[0]} with recent learning or transferable evidence.` : 'Show recent learning or practice that strengthens the fit.'
  ]).slice(0, 4);
  return {
    summary: matched.length
      ? `You already show evidence that can fit ${role}, especially around ${matched.slice(0,3).join(', ')}. Focus the application on these overlaps and keep the opening tightly aligned to the advert.`
      : `Tailor the application for ${role} by aligning your summary, strongest evidence, and learning progress to the advert language. Use the cover letter to make the fit explicit rather than generic.`,
    matchedKeywords: matched,
    missingKeywords: missing,
    cvBullets,
    recruiterAngle: matched[0]
      ? `When speaking to the recruiter, ask how the team uses ${matched[0]} in the first months of the role.`
      : 'When speaking to the recruiter, ask which capability matters most in the first three months so you can sharpen your application.',
    evidenceSuggestions: evidence.length ? evidence : ['Add one concrete achievement, one relevant learning example, and one clear motivation statement.'],
    coverLetter: [
      `I am applying for the ${role} position because it matches both my background and the direction I have been intentionally strengthening through recent work and learning.`,
      matched.length
        ? `My experience shows relevant evidence in ${matched.slice(0,3).join(', ')}, and I can bring that value into the role from the start.`
        : 'My background offers transferable strengths that I can connect directly to the role requirements, and I have been deliberately building the capabilities the position needs.',
      missing[0]
        ? `Where the role places strong emphasis on ${missing[0]}, I am already addressing that through targeted preparation and would be keen to continue developing it in the role.`
        : 'I would welcome the opportunity to contribute with both proven strengths and a clear motivation to keep growing in the role.'
    ].join(' ')
  };
}
function resolveUrl(base, href) { try { return new URL(href, base).toString(); } catch { return ''; } }
function detectJobSite(url='') {
  const value = String(url || '').toLowerCase();
  if (value.includes('greenhouse.io')) return 'greenhouse';
  if (value.includes('lever.co')) return 'lever';
  if (value.includes('smartrecruiters.com')) return 'smartrecruiters';
  if (value.includes('ashbyhq.com')) return 'ashby';
  if (value.includes('myworkdaysite.com') || value.includes('/workday/')) return 'workday';
  if (value.includes('teamtailor.com')) return 'teamtailor';
  return 'generic';
}
function cleanJobTitle(text='') {
  return normaliseText(String(text || '')
    .replace(/\s*apply\s*$/i, '')
    .replace(/^job[:\-\s]*/i, '')
    .replace(/^opening[:\-\s]*/i, '')
    .replace(/^position[:\-\s]*/i, '')
    .replace(/\s{2,}/g, ' '));
}
function scoreJobLinkCandidate(siteType, href, text) {
  const hay = `${href} ${text}`.toLowerCase();
  let score = 0;
  if (!href || href.startswith?.('javascript:')) return -999;
  if (/(job|career|vacanc|position|opportun|opening|requisition|apply)/i.test(hay)) score += 8;
  if (text && text.length >= 8) score += 3;
  if (/greenhouse\.io\/.+\/jobs\//i.test(href)) score += 24;
  if (/jobs\.lever\.co\//i.test(href)) score += 24;
  if (/jobs\.smartrecruiters\.com\//i.test(href)) score += 22;
  if (/jobs\.ashbyhq\.com\//i.test(href)) score += 22;
  if (/myworkdaysite\.com\/.*\/job\//i.test(href)) score += 22;
  if (/teamtailor\.com\/jobs\//i.test(href)) score += 22;
  if (siteType === 'greenhouse' && /\/jobs\//i.test(href)) score += 8;
  if (siteType === 'lever' && /jobs\.lever\.co\//i.test(href)) score += 8;
  if (siteType === 'workday' && /\/job\//i.test(href)) score += 8;
  if (/mailto:|linkedin\.com|facebook\.com|twitter\.com|instagram\.com/i.test(href)) score -= 50;
  if (/privacy|terms|cookie|candidate\/login|talentcommunity|sign-?in|log-?in/i.test(hay)) score -= 35;
  return score;
}
function extractLikelyJobLinks(html='', baseUrl='') {
  const siteType = detectJobSite(baseUrl);
  const candidates = [];
  const rx = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = rx.exec(html))) {
    const href = resolveUrl(baseUrl, m[1]);
    if (!href || href.startsWith('javascript:')) continue;
    const text = cleanJobTitle(stripHtml(m[2]).slice(0, 180));
    const score = scoreJobLinkCandidate(siteType, href, text);
    if (score < 8) continue;
    candidates.push({ href, text, score });
  }
  const uniqueMap = new Map();
  candidates.sort((a, b) => b.score - a.score);
  for (const item of candidates) {
    if (!uniqueMap.has(item.href)) uniqueMap.set(item.href, { href: item.href, text: item.text, siteType, score: item.score });
    if (uniqueMap.size >= 8) break;
  }
  return Array.from(uniqueMap.values());
}
function stripHtml(html='') {
  return String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
function scoreJobMatch(source, title, text) {
  const hay = `${title} ${text}`.toLowerCase();
  const tokens = [source.field, source.location, source.keywords].join(' ').split(/[,\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
  const unique = [...new Set(tokens)];
  let hits = 0;
  unique.forEach(token => { if (hay.includes(token)) hits += 1; });
  const fit = Math.max(52, Math.min(97, 60 + hits * 9 + Math.min(unique.length, 4)));
  return { fit, hits, tokens: unique };
}
function upsertJobForUser(db, userId, job) {
  db.jobs[userId] = db.jobs[userId] || [];
  const existing = db.jobs[userId].find(j => j.sourceId === job.sourceId && j.title === job.title && j.company === job.company);
  if (existing) {
    Object.assign(existing, job, { updatedAt: new Date().toISOString() });
    return { job: existing, inserted: false };
  }
  db.jobs[userId].unshift(job);
  return { job, inserted: true };
}
async function scanSource(source) {
  source.status = 'scanning';
  source.lastCheckedAt = new Date().toISOString();
  const result = { inserted: 0, updated: 0, jobs: [], error: '' };
  try {
    const response = await fetch(source.url, {
      headers: { 'user-agent': 'CareerBuddyMonitor/1.0 (+local-app)' },
      redirect: 'follow'
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const bodyText = stripHtml(html).slice(0, 5000);
    const pageTitle = normaliseText(titleMatch ? titleMatch[1] : source.field || 'Matched opportunity');
    const summary = bodyText.slice(0, 280);
    const siteType = detectJobSite(source.url);
    const companyGuess = source.company || pageTitle.split(/[-|]/)[0].trim() || 'Detected employer';
    const likelyLinks = extractLikelyJobLinks(html, source.url);
    const primaryUrl = likelyLinks[0]?.href || source.url;
    const match = scoreJobMatch(source, pageTitle, bodyText);

    if (likelyLinks.length) {
      likelyLinks.slice(0, 3).forEach((link, idx) => {
        result.jobs.push({
          id: makeId('job'),
          sourceId: source.id,
          title: normaliseText(link.text) || `${source.field || 'Role'} match ${idx + 1}`,
          company: companyGuess,
          fit: Math.max(50, Math.min(97, match.fit - idx * 3)),
          notes: idx === 0 ? (summary || `Career Buddy detected a potentially relevant ${siteType} role from the monitored page.`) : `Detected from the monitored ${siteType} page. Open the direct job link to review the exact advert and tailor your application.`,
          jobUrl: link.href,
          siteType,
          matchedAt: new Date().toISOString()
        });
      });
    } else {
      result.jobs.push({
        id: makeId('job'),
        sourceId: source.id,
        title: source.field ? `${source.field} opportunity` : pageTitle,
        company: companyGuess,
        fit: match.fit,
        notes: summary || `Career Buddy detected a potentially relevant ${siteType} role from the monitored page.`,
        jobUrl: primaryUrl,
        siteType,
        matchedAt: new Date().toISOString()
      });
    }

    source.status = 'healthy';
    source.lastError = '';
    source.lastResult = `${result.jobs.length} potential match${result.jobs.length === 1 ? '' : 'es'} detected with direct link${result.jobs.length === 1 ? '' : 's'} (${siteType}).`;
  } catch (err) {
    source.status = 'fallback';
    source.lastError = err.message || 'Scan failed';
    result.error = source.lastError;
    result.jobs.push({
      id: makeId('job'),
      sourceId: source.id,
      title: source.field ? `${source.field} follow-up reminder` : 'Follow up on monitored role',
      company: source.location || 'Monitored employer',
      fit: 58,
      notes: 'Live page parsing was limited, so Career Buddy saved a fallback reminder. Open the direct source link and review the exact job advert manually.',
      jobUrl: source.url,
      siteType: detectJobSite(source.url),
      matchedAt: new Date().toISOString()
    });
    source.lastResult = `Fallback reminder created because direct parsing was limited (${source.lastError}).`;
  }
  return result;
}
function getMonitorSettings(db) {
  if (!db.monitorSettings) db.monitorSettings = { autoScanEnabled: true, intervalMinutes: 5, lastAutoScanAt: '', lastAutoScanSummary: '' };
  return db.monitorSettings;
}
async function runScanForUser(db, userId, sourceId=null) {
  const sources = (db.jobSources[userId] || []).filter(s => !sourceId || s.id === sourceId);
  let inserted = 0, updated = 0, scanned = 0, errors = 0;
  for (const source of sources) {
    scanned += 1;
    const result = await scanSource(source);
    if (result.error) errors += 1;
    for (const job of result.jobs) {
      const out = upsertJobForUser(db, userId, job);
      if (out.inserted) inserted += 1;
      else updated += 1;
    }
  }
  return { scanned, inserted, updated, errors };
}

function safeUnlink(filePath) { try { fs.unlinkSync(filePath); } catch {} }
function safeRm(dirPath) { try { fs.rmSync(dirPath, { recursive: true, force: true }); } catch {} }
function xmlText(xml='') {
  return String(xml)
    .replace(/<w:tab\/?\s*>/g, '\t')
    .replace(/<w:br\/?\s*>/g, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
function decodePdfString(str='') {
  return String(str)
    .replace(/\\n/g, ' ')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => {
      try { return String.fromCharCode(parseInt(oct, 8)); } catch { return ' '; }
    });
}
function extractPdfTextOps(content='') {
  const parts = [];
  const sections = [...String(content || '').matchAll(/BT([\s\S]*?)ET/g)];
  for (const sec of sections) {
    const chunk = sec[1];
    for (const m of chunk.matchAll(/\(((?:\\.|[^\)])*)\)\s*Tj/g)) parts.push(decodePdfString(m[1]));
    const tjMatches = chunk.match(/\[[\s\S]*?\]\s*TJ/g) || [];
    for (const tj of tjMatches) {
      const segs = [...tj.matchAll(/\(((?:\\.|[^\)])*)\)/g)].map(v => decodePdfString(v[1]));
      if (segs.length) parts.push(segs.join(' '));
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function parsePdfLocally(filePath) {
  const pdftotext = spawnSync('pdftotext', [filePath, '-'], { encoding: 'utf8', timeout: 25000 });
  if (!pdftotext.error && pdftotext.status === 0 && String(pdftotext.stdout || '').trim()) {
    return String(pdftotext.stdout).replace(/\s+/g, ' ').trim();
  }
  const rawBuffer = fs.readFileSync(filePath);
  const rawLatin = rawBuffer.toString('latin1');
  const pieces = [];
  const streamRegex = /(<<[\s\S]*?>>)\s*stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  while ((match = streamRegex.exec(rawLatin)) !== null) {
    const dict = match[1];
    const streamText = match[2];
    let candidate = '';
    if (/FlateDecode/.test(dict)) {
      try {
        const binary = Buffer.from(streamText, 'latin1');
        candidate = zlib.inflateSync(binary).toString('latin1');
      } catch {}
    } else {
      candidate = streamText;
    }
    const text = extractPdfTextOps(candidate);
    if (text) pieces.push(text);
  }
  if (!pieces.length) {
    const fallback = extractPdfTextOps(rawLatin);
    if (fallback) pieces.push(fallback);
  }
  const text = pieces.join(' ').replace(/\s+/g, ' ').trim();
  if (!text) throw new Error('Could not extract readable text from this PDF locally. Try a text-based PDF or DOCX version.');
  return text;
}

function parseDocxLocally(filePath) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-docx-'));
  try {
    let extracted = false;
    const tar = spawnSync('tar', ['-xf', filePath, '-C', tempDir], { encoding: 'utf8', timeout: 20000 });
    if (!tar.error && tar.status === 0) extracted = true;
    if (!extracted && process.platform === 'win32') {
      const pwsh = spawnSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath \"${filePath}\" -DestinationPath \"${tempDir}\" -Force`], { encoding: 'utf8', timeout: 30000 });
      if (!pwsh.error && pwsh.status === 0) extracted = true;
    }
    if (!extracted) throw new Error('Could not unpack DOCX locally.');
    const candidates = [
      path.join(tempDir, 'word', 'document.xml'),
      path.join(tempDir, 'word', 'header1.xml'),
      path.join(tempDir, 'word', 'footer1.xml')
    ].filter(f => fs.existsSync(f));
    const text = candidates.map(f => xmlText(fs.readFileSync(f, 'utf8'))).join('\n').replace(/\s+/g, ' ').trim();
    if (!text) throw new Error('Could not extract readable text from this DOCX locally.');
    return text;
  } finally {
    safeRm(tempDir);
  }
}
function parseCvUpload(filename, contentBase64) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  const buffer = Buffer.from(String(contentBase64 || ''), 'base64');
  if (!buffer.length) throw new Error('Uploaded CV file was empty.');
  if (ext === '.txt' || ext === '.md') return buffer.toString('utf8');
  const tempFile = path.join(os.tmpdir(), `cb-upload-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  fs.writeFileSync(tempFile, buffer);
  try {
    if (ext === '.pdf') return parsePdfLocally(tempFile);
    if (ext === '.docx') return parseDocxLocally(tempFile);
    throw new Error('Unsupported CV file. Use TXT, MD, PDF, or DOCX.');
  } finally {
    safeUnlink(tempFile);
  }
}

function getQuestionPool(mode, role, difficulty) {
  const targetRole = role || 'the target role';
  const common = [
    `Tell me about yourself and why you fit ${targetRole}.`,
    `Why do you want ${targetRole} now?`,
    `Which achievement best proves your readiness for ${targetRole}?`
  ];
  const behavioral = [
    'Tell me about a time you handled conflict in a team.',
    'Describe a failure and what you learned from it.',
    'Tell me about a time you worked under pressure.'
  ];
  const technical = [
    `What are the most important skills for ${targetRole}?`,
    'Walk me through how you would approach a difficult problem in this field.',
    'Describe a technical or practical trade-off you had to make.'
  ];
  const stretch = difficulty === 'hard'
    ? ['What is a weakness that could limit your performance in this role, and how are you addressing it?']
    : difficulty === 'easy'
      ? ['What kind of work environment helps you do your best work?']
      : ['How do you prioritise when several tasks compete for attention?'];
  if (mode === 'behavioral') return common.concat(behavioral, stretch);
  if (mode === 'technical') return common.concat(technical, stretch);
  return common.concat(behavioral.slice(0, 2), technical.slice(0, 2), stretch);
}
function evaluateInterviewAnswer(question, transcript) {
  const text = String(transcript || '').trim();
  const words = text.split(/\s+/).filter(Boolean);
  const lower = text.toLowerCase();
  const hasResult = /result|impact|outcome|improved|reduced|increased|learned|delivered/.test(lower);
  const hasStructure = /situation|task|action|result/.test(lower) || /first|then|finally/.test(lower);
  const hasSpecificity = /%|percent|euro|month|week|team|project|customer|research|data/.test(lower);
  const overall = Math.max(42, Math.min(96,
    42 + Math.min(words.length, 170) * 0.2 + (hasResult ? 10 : 0) + (hasStructure ? 8 : 0) + (hasSpecificity ? 6 : 0)
  ));
  const strengths = [];
  const improvements = [];
  if (words.length >= 50) strengths.push('You gave enough detail for the listener to follow the example.');
  else improvements.push('Add more concrete detail so the example feels credible and complete.');
  if (hasResult) strengths.push('You included an outcome or impact.');
  else improvements.push('End with a clear result, outcome, or lesson learned.');
  if (hasStructure) strengths.push('The answer had a visible structure.');
  else improvements.push('Use STAR more clearly: situation, task, action, result.');
  if (hasSpecificity) strengths.push('You used specific evidence instead of only general claims.');
  else improvements.push('Add one measurable or specific detail to strengthen credibility.');
  const bestAnswer = `A stronger version would be: I would open with the situation and my responsibility, explain the main action I took, and close with the result and what I learned. For example, ${text.slice(0, 220)}${text.length > 220 ? '…' : ''} Then I would end with why that experience makes me a strong fit for this role.`;
  return {
    score: Math.round(overall),
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    bestAnswer
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);
  const db = loadDb();

  try {
    if (pathname === '/api/cv/parse' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const text = parseCvUpload(body.fileName, body.contentBase64);
      const extractedProfile = extractProfileFromCv(text);
      const extractedSkills = extractSkillsFromCv(text);
      return json(res, 200, { text, extractedProfile, extractedSkills });
    } catch (err) {
      return json(res, 400, { error: err.message || 'Could not parse CV file locally.' });
    }
  }

  if (pathname === '/api/health' && req.method === 'GET') {
      return json(res, 200, { ok: true, app: 'Career Buddy', time: new Date().toISOString() });
    }
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!name || !email || !password) return json(res, 400, { error: 'Name, email, and password are required.' });
      if (db.users.some(u => u.email === email)) return json(res, 400, { error: 'Email already registered.' });
      const user = { id: makeId('user'), name, email, passwordHash: hashPassword(password), role: db.users.length === 0 ? 'admin' : 'user' };
      db.users.push(user);
      db.profiles[user.id] = defaultProfile(name);
      db.learningPlans[user.id] = [];
      db.applications[user.id] = [];
      db.jobSources[user.id] = [];
      db.jobs[user.id] = [];
      db.interviewPacks[user.id] = null;
      db.interviewSessions[user.id] = [];
      saveDb(db);
      return json(res, 201, { ok: true });
    }
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const passwordHash = hashPassword(body.password || '');
      const user = db.users.find(u => u.email === email && u.passwordHash === passwordHash);
      if (!user) return json(res, 401, { error: 'Invalid email or password.' });
      const token = makeId('session');
      db.sessions[token] = user.id;
      if (!db.interviewSessions[user.id]) db.interviewSessions[user.id] = [];
      saveDb(db);
      return json(res, 200, { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const token = getToken(req);
      if (token && db.sessions[token]) {
        delete db.sessions[token];
        saveDb(db);
      }
      return json(res, 200, { ok: true });
    }

    const user = getUser(req, db);
    if (pathname.startsWith('/api/') && !['/api/health','/api/auth/register','/api/auth/login'].includes(pathname) && !user) {
      return json(res, 401, { error: 'Authentication required.' });
    }

    if (pathname === '/api/dashboard' && req.method === 'GET') {
      const profile = enrichProfile(db.profiles[user.id] || defaultProfile(user.name));
      const completed = parseCompleted(req.url);
      const career = buildCareer(profile, completed);
      const appCount = (db.applications[user.id] || []).length;
      return json(res, 200, {
        mission: 'Career Buddy helps users clarify goals, build a personalised learning path, prepare for interviews, apply effectively, and continue growing after employment.',
        career,
        applicationsCount: appCount,
        assessment: {
          checks: [
            { label: 'Profile basics completed', done: !!String(profile.headline || '').trim() && !!String(profile.summary || '').trim() },
            { label: 'Skills evidence added', done: profile.allSkills.length >= 5 || profile.extractedSkills.length >= 3 || !!String(profile.cvText || '').trim() },
            { label: 'Target roles selected', done: !!String(profile.targetRoles || '').trim() },
            { label: 'Training momentum started', done: completed >= 2 },
            { label: 'Interview practice completed', done: (db.interviewSessions[user.id] || []).some(s => !!s.completedAt) }
          ]
        }
      });
    }
    if (pathname === '/api/profile' && req.method === 'GET') return json(res, 200, enrichProfile(db.profiles[user.id] || defaultProfile(user.name))); 
    if (pathname === '/api/profile' && req.method === 'POST') {
      const body = await readBody(req);
      db.profiles[user.id] = { ...(db.profiles[user.id] || defaultProfile(user.name)), ...body, name: user.name, cvText: String(body.cvText || '') };
      saveDb(db);
      return json(res, 200, enrichProfile(db.profiles[user.id]));
    }
    if (pathname === '/api/career-development' && req.method === 'GET') {
      const profile = enrichProfile(db.profiles[user.id] || defaultProfile(user.name));
      const completed = parseCompleted(req.url);
      const career = buildCareer(profile, completed);
      const plan = db.learningPlans[user.id] || [];
      return json(res, 200, {
        career,
        courseRecommendations: [
          { title: 'Professional profile foundations', provider: 'Career Buddy', level: 'Beginner', duration: '25 min', category: 'identity', skillTags: ['communication','positioning'] },
          { title: 'Interview practice foundations', provider: 'Career Buddy', level: 'Beginner', duration: '40 min', category: 'interview preparation', skillTags: ['interviewing','confidence'] },
          { title: 'LinkedIn positioning basics', provider: 'Career Buddy', level: 'Beginner', duration: '20 min', category: 'branding', skillTags: ['linkedin positioning','networking'] }
        ],
        plan
      });
    }
    if (pathname === '/api/learning-plan' && req.method === 'POST') {
      const body = await readBody(req);
      const item = { id: makeId('plan'), title: String(body.title || '').trim(), provider: body.provider || '', category: body.category || '', status: body.status || 'planned', notes: body.notes || '' };
      if (!item.title) return json(res, 400, { error: 'Title is required.' });
      db.learningPlans[user.id] = db.learningPlans[user.id] || [];
      db.learningPlans[user.id].unshift(item);
      saveDb(db);
      return json(res, 201, item);
    }
    if (pathname === '/api/interview-prep' && req.method === 'GET') return json(res, 200, { latest: db.interviewPacks[user.id] || null });
    if (pathname === '/api/interview-prep' && req.method === 'POST') {
      const body = await readBody(req);
      const item = {
        role: body.role || 'Target role', company: body.company || 'Target company',
        cvImprovements: ['Add measurable results to the most relevant experience.', 'Bring the strongest role-specific skills higher in the CV.', 'Match the summary language to the vacancy.'],
        interviewPractice: ['Tell me about yourself.', 'Why this role and this company?', 'Describe a challenge you solved using your strengths.'],
        coverLetterAssist: 'Open with motivation, prove competence with one or two concrete examples, and close with practical enthusiasm and fit.'
      };
      db.interviewPacks[user.id] = item;
      saveDb(db);
      return json(res, 200, item);
    }

    if (pathname === '/api/mock-interview/sessions' && req.method === 'POST') {
      const body = await readBody(req);
      const session = {
        id: makeId('mock'),
        role: String(body.role || 'Target role').trim(),
        mode: String(body.mode || 'mixed').trim(),
        difficulty: String(body.difficulty || 'medium').trim(),
        jobAdUrl: String(body.jobAdUrl || '').trim(),
        resumeText: String(body.resumeText || '').trim(),
        prepSeconds: Number(body.prepSeconds || 0),
        answerStyle: String(body.answerStyle || 'spoken').trim(),
        createdAt: new Date().toISOString(),
        completedAt: null,
        questionPool: getQuestionPool(String(body.mode || 'mixed').trim(), String(body.role || 'Target role').trim(), String(body.difficulty || 'medium').trim()),
        currentIndex: 0,
        turns: []
      };
      const firstQuestion = session.questionPool[0];
      session.turns.push({ id: makeId('turn'), question: firstQuestion, answer: '', evaluation: null, endReason: '' });
      db.interviewSessions[user.id] = db.interviewSessions[user.id] || [];
      db.interviewSessions[user.id].unshift(session);
      saveDb(db);
      return json(res, 201, {
        sessionId: session.id,
        question: firstQuestion,
        turnId: session.turns[0].id,
        state: 'ASKING'
      });
    }
    const answerMatch = pathname.match(/^\/api\/mock-interview\/sessions\/([^/]+)\/answer$/);
    if (answerMatch && req.method === 'POST') {
      const body = await readBody(req);
      const session = (db.interviewSessions[user.id] || []).find(s => s.id === answerMatch[1]);
      if (!session) return json(res, 404, { error: 'Interview session not found.' });
      const currentTurn = session.turns[session.turns.length - 1];
      if (!currentTurn) return json(res, 400, { error: 'No active turn found.' });
      currentTurn.answer = String(body.answerText || '').trim();
      currentTurn.endReason = String(body.endReason || 'user_click');
      currentTurn.evaluation = evaluateInterviewAnswer(currentTurn.question, currentTurn.answer);
      session.currentIndex += 1;
      const nextQuestion = session.questionPool[session.currentIndex] || null;
      if (nextQuestion) {
        const nextTurn = { id: makeId('turn'), question: nextQuestion, answer: '', evaluation: null, endReason: '' };
        session.turns.push(nextTurn);
        saveDb(db);
        return json(res, 200, {
          complete: false,
          evaluation: currentTurn.evaluation,
          nextQuestion,
          nextTurnId: nextTurn.id,
          state: 'ASKING'
        });
      }
      session.completedAt = new Date().toISOString();
      saveDb(db);
      const scores = session.turns.map(t => t.evaluation?.score).filter(Number.isFinite);
      return json(res, 200, {
        complete: true,
        evaluation: currentTurn.evaluation,
        overallScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        state: 'COMPLETE'
      });
    }
    const resultsMatch = pathname.match(/^\/api\/mock-interview\/sessions\/([^/]+)\/results$/);
    if (resultsMatch && req.method === 'GET') {
      const session = (db.interviewSessions[user.id] || []).find(s => s.id === resultsMatch[1]);
      if (!session) return json(res, 404, { error: 'Interview session not found.' });
      const scores = session.turns.map(t => t.evaluation?.score).filter(Number.isFinite);
      return json(res, 200, {
        sessionId: session.id,
        role: session.role,
        mode: session.mode,
        difficulty: session.difficulty,
        overallScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        turns: session.turns,
        completedAt: session.completedAt
      });
    }

    if (pathname === '/api/job-monitor/status' && req.method === 'GET') {
      const settings = getMonitorSettings(db);
      const sources = db.jobSources[user.id] || [];
      const jobs = db.jobs[user.id] || [];
      return json(res, 200, {
        settings,
        summary: {
          sources: sources.length,
          autoEnabledSources: sources.filter(s => s.autoScanEnabled !== false).length,
          jobs: jobs.length,
          lastCheckedAt: sources.map(s => s.lastCheckedAt).filter(Boolean).sort().slice(-1)[0] || ''
        }
      });
    }
    if (pathname === '/api/job-monitor/settings' && req.method === 'POST') {
      const body = await readBody(req);
      const settings = getMonitorSettings(db);
      settings.autoScanEnabled = body.autoScanEnabled !== false;
      settings.intervalMinutes = Math.max(1, Math.min(60, Number(body.intervalMinutes || settings.intervalMinutes || 5)));
      saveDb(db);
      return json(res, 200, settings);
    }
    if (pathname === '/api/job-monitor/scan-all' && req.method === 'POST') {
      const stats = await runScanForUser(db, user.id, null);
      const settings = getMonitorSettings(db);
      settings.lastAutoScanAt = new Date().toISOString();
      settings.lastAutoScanSummary = `Manual scan: ${stats.scanned} source(s), ${stats.inserted} new match(es), ${stats.updated} updated.`;
      saveDb(db);
      return json(res, 200, { ok: true, ...stats, settings });
    }

    if (pathname === '/api/job-sources' && req.method === 'GET') return json(res, 200, db.jobSources[user.id] || []);
    if (pathname === '/api/job-sources' && req.method === 'POST') {
      const body = await readBody(req);
      const item = { id: makeId('source'), url: body.url || '', field: body.field || '', location: body.location || '', keywords: body.keywords || '', autoScanEnabled: true, status: 'idle', lastCheckedAt: '', lastResult: '', lastError: '' };
      if (!item.url) return json(res, 400, { error: 'URL is required.' });
      db.jobSources[user.id] = db.jobSources[user.id] || [];
      db.jobSources[user.id].unshift(item);
      saveDb(db);
      return json(res, 201, item);
    }
    const scanMatch = pathname.match(/^\/api\/job-sources\/([^/]+)\/scan$/);
    if (scanMatch && req.method === 'POST') {
      const sourceId = scanMatch[1];
      const source = (db.jobSources[user.id] || []).find(s => s.id === sourceId);
      if (!source) return json(res, 404, { error: 'Source not found.' });
      const stats = await runScanForUser(db, user.id, sourceId);
      saveDb(db);
      const latestJobs = (db.jobs[user.id] || []).filter(j => j.sourceId === sourceId).slice(0, 5);
      return json(res, 200, { ok: true, ...stats, jobs: latestJobs });
    }
    const sourceToggleMatch = pathname.match(/^\/api\/job-sources\/([^/]+)$/);
    if (sourceToggleMatch && req.method === 'PATCH') {
      const source = (db.jobSources[user.id] || []).find(s => s.id === sourceToggleMatch[1]);
      if (!source) return json(res, 404, { error: 'Source not found.' });
      const body = await readBody(req);
      if (typeof body.autoScanEnabled !== 'undefined') source.autoScanEnabled = !!body.autoScanEnabled;
      saveDb(db);
      return json(res, 200, source);
    }
    if (pathname === '/api/jobs' && req.method === 'GET') return json(res, 200, db.jobs[user.id] || []);
    if (pathname === '/api/applications' && req.method === 'GET') return json(res, 200, db.applications[user.id] || []);
    if (pathname === '/api/applications' && req.method === 'POST') {
      const body = await readBody(req);
      const item = { id: makeId('app'), role: body.role || '', company: body.company || '', status: body.status || 'draft', notes: body.notes || '' };
      if (!item.role || !item.company) return json(res, 400, { error: 'Role and company are required.' });
      db.applications[user.id] = db.applications[user.id] || [];
      db.applications[user.id].unshift(item);
      saveDb(db);
      return json(res, 201, item);
    }
    if (pathname === '/api/tailor' && req.method === 'POST') {
      const body = await readBody(req);
      const profile = enrichProfile(db.profiles[user.id] || defaultProfile(user.name));
      return json(res, 200, buildTailoring(profile, body));
    }
    if (pathname === '/api/recruiter-questions' && req.method === 'POST') {
      return json(res, 200, { questions: [
        'What would success look like in the first three months of this role?',
        'Which capabilities matter most for a strong candidate in this team?',
        'How does the organisation support learning and development after hiring?'
      ]});
    }
    if (pathname === '/api/admin/overview' && req.method === 'GET') {
      if (user.role !== 'admin') return json(res, 403, { error: 'Admin access only.' });
      const totalSources = Object.values(db.jobSources).reduce((n, arr) => n + arr.length, 0);
      const totalJobs = Object.values(db.jobs).reduce((n, arr) => n + arr.length, 0);
      const totalApplications = Object.values(db.applications).reduce((n, arr) => n + arr.length, 0);
      const totalPlans = Object.values(db.learningPlans).reduce((n, arr) => n + arr.length, 0);
      const totalInterviewSessions = Object.values(db.interviewSessions).reduce((n, arr) => n + arr.length, 0);
      return json(res, 200, {
        users: db.users.length,
        learningPlans: totalPlans,
        interviewSessions: totalInterviewSessions,
        jobSources: totalSources,
        jobs: totalJobs,
        applications: totalApplications
      });
    }

    const filePath = pathname === '/' ? path.join(PUBLIC_DIR, 'index.html') : path.join(PUBLIC_DIR, pathname.replace(/^\//, ''));
    if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(res, filePath);
    return json(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error(err);
    return json(res, 500, { error: err.message || 'Server error' });
  }
});


async function autoScanTick() {
  const db = loadDb();
  const settings = getMonitorSettings(db);
  if (!settings.autoScanEnabled) return;
  const now = Date.now();
  const last = settings.lastAutoScanAt ? new Date(settings.lastAutoScanAt).getTime() : 0;
  const intervalMs = (settings.intervalMinutes || 5) * 60 * 1000;
  if (last && now - last < intervalMs) return;
  let scanned = 0, inserted = 0, updated = 0, errors = 0;
  for (const user of db.users) {
    const eligible = (db.jobSources[user.id] || []).filter(s => s.autoScanEnabled !== false);
    if (!eligible.length) continue;
    const stats = await runScanForUser(db, user.id, null);
    scanned += stats.scanned; inserted += stats.inserted; updated += stats.updated; errors += stats.errors;
  }
  settings.lastAutoScanAt = new Date().toISOString();
  settings.lastAutoScanSummary = `Auto-scan: ${scanned} source(s), ${inserted} new, ${updated} updated, ${errors} error(s).`;
  saveDb(db);
}
setInterval(() => { autoScanTick().catch(err => console.error('Auto scan failed', err)); }, 15000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Career Buddy app running on port ${PORT}`);
});