import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { authLimiter, publicReportLimiter, aiLimiter } from '../middleware/rateLimit.js';
import { upload } from '../middleware/upload.js';
import * as auth from '../controllers/auth.js';
import * as users from '../controllers/users.js';
import * as assets from '../controllers/assets.js';
import * as issues from '../controllers/issues.js';
import * as pub from '../controllers/public.js';
import * as dash from '../controllers/dashboard.js';
import * as media from '../controllers/media.js';

const r = Router();
const admin = requireRole('admin');

// Auth
r.post('/auth/register', authLimiter, auth.register);
r.post('/auth/login', authLimiter, auth.login);
r.post('/auth/logout', auth.logout);
r.get('/auth/me', requireAuth, auth.me);

// Public (no login): safe asset page, issue reporting, AI triage, status tracking
r.get('/public/assets/:publicId', pub.getPublicAsset);
r.post('/public/assets/:publicId/triage', aiLimiter, pub.triage);
r.post('/public/assets/:publicId/issues', publicReportLimiter, upload.array('evidence', 4), pub.reportIssue);
r.get('/public/issues/:issueNumber', pub.trackIssue);

// Evidence files stored in MongoDB
r.get('/media/:publicId', media.getMedia);

// Internal
r.use(requireAuth);
r.get('/dashboard', dash.summary);
r.get('/users', users.listUsers);
r.patch('/users/:id/role', admin, users.setRole);

r.get('/assets', assets.listAssets);
r.post('/assets', admin, assets.createAsset);
r.get('/assets/:id', assets.getAsset);
r.put('/assets/:id', admin, assets.updateAsset);
r.delete('/assets/:id', admin, assets.retireAsset); // soft-retire; history is preserved
r.get('/assets/:id/qr', assets.getQr);

r.get('/issues', issues.listIssues);
r.get('/issues/:id', issues.getIssue);
r.post('/issues/:id/assign', admin, issues.assignIssue);
r.post('/issues/:id/transition', issues.transitionIssue);
r.post('/issues/:id/maintenance', upload.array('evidence', 4), issues.addMaintenance);
r.post('/issues/:id/critical', issues.markCritical);
r.post('/issues/:id/ai-summary', issues.aiSummary);

export default r;
