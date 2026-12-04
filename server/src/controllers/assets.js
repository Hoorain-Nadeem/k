import QRCode from 'qrcode';
import { z } from 'zod';
import Asset from '../models/Asset.js';
import Issue from '../models/Issue.js';
import History from '../models/History.js';
import { HttpError, asyncHandler, newPublicId } from '../utils/helpers.js';
import { logHistory } from '../services/history.js';

const clientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
const publicUrl = (asset) => `${clientUrl()}/a/${asset.publicId}`;
const withUrl = (a) => ({ ...a.toObject(), publicUrl: publicUrl(a) });

const dateish = z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.date().optional());
const assetSchema = z.object({
  assetCode: z.string().min(2).max(30),
  name: z.string().min(2),
  category: z.string().min(2),
  location: z.string().min(2),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  notes: z.string().optional(),
  condition: z.enum(['excellent', 'good', 'fair', 'poor']).default('good'),
  status: z.enum(['operational', 'issue_reported', 'under_inspection', 'under_maintenance', 'out_of_service', 'retired']).optional(),
  purchaseDate: dateish,
  lastServiceDate: dateish,
  nextServiceDate: dateish,
  assignedTechnician: z.preprocess((v) => (v ? v : undefined), z.string().optional()),
});

function checkDates(d) {
  if (d.lastServiceDate && d.nextServiceDate && d.nextServiceDate < d.lastServiceDate)
    throw new HttpError(400, 'Next service date cannot be before the last service date');
}

export const createAsset = asyncHandler(async (req, res) => {
  const data = assetSchema.parse(req.body);
  checkDates(data);
  const asset = await Asset.create({ ...data, publicId: newPublicId(), createdBy: req.user._id });
  await logHistory({ asset, actor: req.user, action: 'Asset registered', detail: `${asset.name} (${asset.assetCode}) added`, isPublic: true });
  res.status(201).json({ asset: withUrl(asset) });
});

export const listAssets = asyncHandler(async (req, res) => {
  const { q, status, category, location, technician } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (location) filter.location = new RegExp(String(location).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (technician) filter.assignedTechnician = technician;
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { assetCode: rx }, { location: rx }, { category: rx }];
  }
  const assets = await Asset.find(filter).populate('assignedTechnician', 'name').sort('-updatedAt');
  const categories = await Asset.distinct('category');
  res.json({ assets: assets.map(withUrl), categories });
});

export const getAsset = asyncHandler(async (req, res) => {
  const asset = await Asset.findById(req.params.id).populate('assignedTechnician', 'name email');
  if (!asset) throw new HttpError(404, 'Asset not found');
  const [issues, history] = await Promise.all([
    Issue.find({ asset: asset._id }).sort('-createdAt').populate('assignedTo', 'name'),
    History.find({ asset: asset._id }).sort('-createdAt').limit(100),
  ]);
  res.json({ asset: withUrl(asset), issues, history });
});

export const updateAsset = asyncHandler(async (req, res) => {
  const data = assetSchema.partial().parse(req.body);
  const asset = await Asset.findById(req.params.id);
  if (!asset) throw new HttpError(404, 'Asset not found');
  checkDates({ lastServiceDate: data.lastServiceDate ?? asset.lastServiceDate, nextServiceDate: data.nextServiceDate ?? asset.nextServiceDate });
  const before = asset.status;
  Object.assign(asset, data); // publicId is immutable, so the QR mapping can never change
  await asset.save();
  await logHistory({ asset, actor: req.user, action: 'Asset details updated', detail: before !== asset.status ? `Status changed to ${asset.status}` : undefined });
  res.json({ asset: withUrl(asset) });
});

export const retireAsset = asyncHandler(async (req, res) => {
  const asset = await Asset.findByIdAndUpdate(req.params.id, { status: 'retired' }, { new: true });
  if (!asset) throw new HttpError(404, 'Asset not found');
  await logHistory({ asset, actor: req.user, action: 'Asset retired', detail: 'Permanently removed from service', isPublic: true });
  res.json({ asset: withUrl(asset) });
});

// The QR encodes ONLY the public URL: no serials, notes, costs or user data.
export const getQr = asyncHandler(async (req, res) => {
  const asset = await Asset.findById(req.params.id);
  if (!asset) throw new HttpError(404, 'Asset not found');
  const url = publicUrl(asset);
  const qr = await QRCode.toDataURL(url, { width: 600, margin: 1, errorCorrectionLevel: 'M' });
  res.json({ url, qr, orgName: process.env.ORG_NAME || 'MaintainIQ', asset: { name: asset.name, assetCode: asset.assetCode, location: asset.location } });
});
