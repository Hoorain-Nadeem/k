import 'dotenv/config';
import { connectDB } from './config/db.js';
import mongoose from 'mongoose';
import User from './models/User.js';
import Asset from './models/Asset.js';
import Issue from './models/Issue.js';
import History from './models/History.js';
import Counter from './models/Counter.js';
import { newPublicId } from './utils/helpers.js';
import { nextIssueNumber } from './models/Counter.js';
import { logHistory } from './services/history.js';

await connectDB();
await Promise.all([User, Asset, Issue, Counter].map((m) => m.deleteMany({})));
await mongoose.connection.collection('histories').deleteMany({}); // bypass the immutability guard for reseeding

const admin = await User.create({ name: 'Ayesha Admin', email: 'admin@maintainiq.dev', password: 'Admin123!', role: 'admin' });
const t1 = await User.create({ name: 'Bilal Technician', email: 'tech@maintainiq.dev', password: 'Tech123!', role: 'technician' });
const t2 = await User.create({ name: 'Sana Technician', email: 'tech2@maintainiq.dev', password: 'Tech123!', role: 'technician' });

const day = 864e5;
const mk = (o) => Asset.create({ publicId: newPublicId(), createdBy: admin._id, ...o });
const projector = await mk({ assetCode: 'PROJ-001', name: 'Classroom Projector 01', category: 'Projector', location: 'Block A, Room 12', model: 'Epson EB-X49', serialNumber: 'EP-77391-X', condition: 'good', assignedTechnician: t1._id, lastServiceDate: new Date(Date.now() - 120 * day), nextServiceDate: new Date(Date.now() + 10 * day) });
const ac = await mk({ assetCode: 'AC-014', name: 'Split AC, Admin Office', category: 'Air Conditioner', location: 'Admin Block, Ground Floor', model: 'Haier HSU-18', condition: 'fair', assignedTechnician: t2._id, lastServiceDate: new Date(Date.now() - 200 * day), nextServiceDate: new Date(Date.now() - 5 * day) });
await mk({ assetCode: 'GEN-002', name: 'Backup Generator', category: 'Generator', location: 'Utility Yard', model: 'Perkins 60kVA', condition: 'good', nextServiceDate: new Date(Date.now() + 40 * day) });
await mk({ assetCode: 'LAB-PC-07', name: 'Lab Workstation 07', category: 'Computer', location: 'Computer Lab 2', condition: 'good' });
await mk({ assetCode: 'WTR-003', name: 'Water Cooler', category: 'Water Dispenser', location: 'Cafeteria', condition: 'fair', nextServiceDate: new Date(Date.now() + 25 * day) });
await mk({ assetCode: 'LIFT-001', name: 'Passenger Lift', category: 'Elevator', location: 'Main Building', condition: 'excellent', nextServiceDate: new Date(Date.now() + 60 * day) });
const old = await mk({ assetCode: 'FAN-009', name: 'Ceiling Fan 09', category: 'Fan', location: 'Room 4', condition: 'poor', status: 'retired' });

for (const a of [projector, ac, old]) await logHistory({ asset: a, actor: admin, action: 'Asset registered', detail: `${a.name} added`, isPublic: true });

// An AC with a live issue and an earlier resolved one, so the recurring-failure card has data.
const prev = await Issue.create({ issueNumber: await nextIssueNumber(), asset: ac._id, title: 'Weak cooling', description: 'AC cooling is weak since last week', category: 'Performance', priority: 'medium', status: 'resolved', assignedTo: t2._id, reporter: { name: 'Front Desk' }, resolvedAt: new Date(Date.now() - 40 * day), maintenance: [{ by: t2._id, byName: t2.name, workPerformed: 'Cleaned filters and recharged gas', totalCost: 3500, completedAt: new Date(Date.now() - 40 * day) }] });
await logHistory({ asset: ac, issue: prev, actor: t2, action: 'Issue resolved', detail: `${prev.issueNumber}: Weak cooling`, isPublic: true });
const live = await Issue.create({ issueNumber: await nextIssueNumber(), asset: ac._id, title: 'Water leakage and reduced cooling', description: 'The AC is leaking water, making unusual noise, and cooling is weak.', category: 'Leakage', priority: 'high', status: 'assigned', assignedTo: t2._id, reporter: { name: 'Office Manager', email: 'office@example.com' } });
ac.status = 'issue_reported'; await ac.save();
await logHistory({ asset: ac, issue: live, actor: null, action: 'Issue reported', detail: `${live.issueNumber}: ${live.title}`, isPublic: true });

console.log('Seeded. Demo logins:\n  admin@maintainiq.dev / Admin123!\n  tech@maintainiq.dev  / Tech123!\n  tech2@maintainiq.dev / Tech123!');
console.log('Public asset page: /a/' + projector.publicId);
process.exit(0);
