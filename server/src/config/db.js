import mongoose from 'mongoose';

// Cached connection: works for a long-running server and for serverless
// functions (where the process is reused between requests).
let connecting = null;

export function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose);
  if (!connecting) {
    mongoose.set('strictQuery', true);
    mongoose.set('bufferCommands', false);
    connecting = mongoose
      .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/maintainiq', { serverSelectionTimeoutMS: 8000 })
      .then((m) => { console.log('MongoDB connected'); return m; })
      .catch((err) => { connecting = null; throw err; });
  }
  return connecting;
}
