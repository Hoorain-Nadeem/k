import { z } from 'zod';

const PRIORITIES = ['low', 'medium', 'high', 'critical'];

export const triageSchema = z.object({
  title: z.string().min(3).max(120),
  category: z.string().min(2).max(60),
  priority: z.enum(PRIORITIES),
  possibleCauses: z.array(z.string()).min(1).max(6),
  initialChecks: z.array(z.string()).min(1).max(6),
  recurringWarning: z.string().max(300).optional().default(''),
});

const HAZARD = /(spark|smok|burn|fire|shock|electric|exposed wire|gas|explos|short.?circuit|sparking|flood|collapse|toxic|chemical|fume)/i;
const SAFETY_LINE = 'If there is any risk to people, stop using the asset, keep others away, and contact a qualified technician. Do not attempt repairs yourself.';

const SYSTEM = `You are the triage assistant inside a maintenance-management product.
Convert a user's plain-language complaint about a physical asset into structured JSON.
Rules:
- Reply with ONLY a JSON object, no markdown, matching exactly:
  {"title": string, "category": string, "priority": "low"|"medium"|"high"|"critical", "possibleCauses": string[], "initialChecks": string[], "recurringWarning": string}
- title: professional, under 80 characters.
- initialChecks must be SAFE, non-invasive checks a non-expert can do (look, listen, check power switch, check filters). Never instruct opening electrical panels, working on live wiring, gas, pressurised, fire, medical or industrial equipment.
- For electrical, fire, gas, smoke, shock, structural or other safety hazards: priority must be "critical", and the first initialCheck must tell the user to stop using the asset and contact a qualified technician.
- possibleCauses are hypotheses, not diagnoses.
- recurringWarning: mention a pattern only if the supplied history shows similar past issues; otherwise "".
- The complaint may be in English, Urdu or Roman Urdu; always answer in English.`;

async function callModel(system, userText, maxTokens = 600) {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('AI key not configured');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Number(process.env.AI_TIMEOUT_MS || 12000));
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages: [{ role: 'user', content: userText }] }),
    });
    if (!res.ok) throw new Error(`AI provider returned ${res.status}`);
    const data = await res.json();
    return (data.content || []).map((b) => b.text || '').join('').trim();
  } finally {
    clearTimeout(timer);
  }
}

const parseJson = (text) => JSON.parse(text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim());

// Rule-based fallback so reporting never depends on the AI service being up.
function fallbackTriage(complaint, asset, history) {
  const t = complaint.toLowerCase();
  const rules = [
    { re: /(spark|smok|burn|fire|shock|exposed wire|short.?circuit|gas)/, title: 'Possible electrical or fire hazard', category: 'Safety', priority: 'critical', causes: ['Damaged wiring or insulation', 'Overheating component', 'Internal electrical fault'] },
    { re: /(leak|drip|water|seep)/, title: 'Water leakage', category: 'Leakage', priority: 'high', causes: ['Blocked drain line', 'Loose or worn seal', 'Condensation overflow'] },
    { re: /(noise|loud|rattl|grind|squeal|vibrat)/, title: 'Unusual noise during operation', category: 'Mechanical', priority: 'medium', causes: ['Loose parts', 'Worn bearing or fan', 'Debris inside the unit'] },
    { re: /(flicker|display|screen|hdmi|projector|blank|no signal)/, title: 'Display or signal fault', category: 'Display / Signal', priority: 'medium', causes: ['Damaged or loose cable', 'Failing input port', 'Aging lamp or panel'] },
    { re: /(not (turn|start|work|power)|dead|no power|won't|wont|trip)/, title: 'Asset not powering on', category: 'Power', priority: 'high', causes: ['Power supply or outlet issue', 'Tripped breaker or fuse', 'Failed internal component'] },
    { re: /(weak|slow|poor|not cool|warm|hot|heat|overheat)/, title: 'Reduced performance', category: 'Performance', priority: 'medium', causes: ['Dirty filter or vents', 'Wear on key components', 'Settings or load issue'] },
  ];
  const hit = rules.find((r) => r.re.test(t)) || { title: `Issue reported on ${asset.name}`, category: 'General', priority: 'medium', causes: ['Wear and tear', 'Loose connection', 'Needs inspection to confirm'] };
  const similar = history.filter((h) => h.category === hit.category).length;
  return {
    title: hit.title,
    category: hit.category,
    priority: hit.priority,
    possibleCauses: hit.causes,
    initialChecks: ['Check that the asset is switched on and plugged in properly', 'Look for visible damage, loose cables or blockages without opening any panels', 'Note when the problem started and how often it happens'],
    recurringWarning: similar >= 2 ? `${similar} similar issues were reported on this asset recently.` : '',
  };
}

function applySafety(result, complaint) {
  const out = { ...result };
  if (HAZARD.test(complaint) || out.priority === 'critical') {
    out.priority = 'critical';
    if (!out.initialChecks[0]?.toLowerCase().includes('stop using')) out.initialChecks = [SAFETY_LINE, ...out.initialChecks].slice(0, 6);
  }
  out.safetyNotice = out.priority === 'critical' || out.priority === 'high' ? SAFETY_LINE : '';
  return out;
}

export async function triageComplaint({ asset, complaint, history }) {
  const context = {
    asset: { name: asset.name, type: asset.category, model: asset.model || 'unknown', condition: asset.condition, location: asset.location },
    recentIssues: history.map((h) => ({ title: h.title, category: h.category, status: h.status, when: h.createdAt })),
  };
  try {
    const raw = await callModel(SYSTEM, `Asset context:\n${JSON.stringify(context)}\n\nUser complaint:\n"""${complaint}"""`);
    const parsed = triageSchema.parse(parseJson(raw));
    return { source: 'ai', ...applySafety(parsed, complaint) };
  } catch (err) {
    console.warn('AI triage fallback:', err.message);
    return { source: 'fallback', ...applySafety(fallbackTriage(complaint, asset, history), complaint) };
  }
}

export async function summarizeIssue({ asset, issue }) {
  const notes = issue.maintenance.map((m) => `Findings: ${m.inspectionFindings || 'n/a'}. Work: ${m.workPerformed}. Parts: ${m.parts.map((p) => `${p.name} x${p.quantity}`).join(', ') || 'none'}. Cost: ${m.totalCost}.`).join('\n');
  const prompt = `Asset: ${asset.name} (${asset.assetCode}), ${asset.location}.\nIssue: ${issue.title} - ${issue.description}\nMaintenance records:\n${notes}\n\nReturn ONLY JSON: {"summary": "3-4 sentence professional service report", "preventive": "one concrete preventive recommendation with a suggested next inspection window"}`;
  try {
    const raw = await callModel('You write concise, factual maintenance service reports. No unsafe instructions. Recommend a qualified technician for safety issues.', prompt, 500);
    const j = z.object({ summary: z.string().min(10), preventive: z.string().min(5) }).parse(parseJson(raw));
    return { source: 'ai', ...j };
  } catch (err) {
    console.warn('AI summary fallback:', err.message);
    const last = issue.maintenance[issue.maintenance.length - 1];
    return {
      source: 'fallback',
      summary: `${asset.name} was reported with "${issue.title}". ${last?.inspectionFindings ? `Inspection found: ${last.inspectionFindings}. ` : ''}${last ? `Work performed: ${last.workPerformed}.` : ''} The asset has been returned to service.`,
      preventive: `Schedule a follow-up inspection of ${asset.name} within 30 days to confirm the repair holds.`,
    };
  }
}
