require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Models ---
const userSchema = new mongoose.Schema({
  firstName: String,
  lastName: String,
  email: { type: String, unique: true },
  password: String, // Plain text for demo purely per requirement
  phone: String,
  role: { type: String, default: 'Passenger' }, // 'Passenger' or 'Admin'
  status: { type: String, default: 'Active' },
  joined: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const trainSchema = new mongoose.Schema({
  trainNo: String,
  name: String,
  from: String,
  to: String,
  departure: String,
  arrival: String,
  duration: String,
  baseFare: Number,
  runDays: [String],
  classes: [String],
  status: { type: String, default: 'Active' }
});
const Train = mongoose.model('Train', trainSchema);

const bookingSchema = new mongoose.Schema({
  pnr: { type: String, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  train: { type: mongoose.Schema.Types.ObjectId, ref: 'Train' },
  route: String,
  date: String,
  travelClass: String,
  passengers: Number,
  fare: Number,
  status: { type: String, default: 'Confirmed' } // Confirmed, Cancelled
});
const Booking = mongoose.model('Booking', bookingSchema);

// --- Initial Data Seed ---
async function seedDatabase() {
  const usersCount = await User.countDocuments();
  if (usersCount === 0) {
    console.log('Seeding initial data...');
    const users = await User.insertMany([
      { firstName: 'Demo', lastName: 'User', email: 'user@rail.com', password: 'user123', phone: '9876543210', role: 'Passenger', status: 'Active' },
      { firstName: 'Admin', lastName: 'User', email: 'admin@rail.com', password: 'admin123', phone: '9999999999', role: 'Admin', status: 'Active' },
      { firstName: 'Blocked', lastName: 'User', email: 'blocked@rail.com', password: 'user123', phone: '1111111111', role: 'Passenger', status: 'Blocked' },
      { firstName: 'Alice', lastName: 'Smith', email: 'alice@rail.com', password: 'user123', phone: '2222222222', role: 'Passenger', status: 'Active' },
      { firstName: 'Bob', lastName: 'Jones', email: 'bob@rail.com', password: 'user123', phone: '3333333333', role: 'Passenger', status: 'Active' }
    ]);

    const trains = await Train.insertMany([
      { trainNo: '12951', name: 'Mumbai Rajdhani', from: 'Mumbai Central', to: 'New Delhi', departure: '17:00', arrival: '08:32', duration: '15h 32m', baseFare: 2500, runDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], classes: ['1A', '2A', '3A'], status: 'Active' },
      { trainNo: '12239', name: 'Duronto Express', from: 'Mumbai Central', to: 'Jaipur', departure: '23:15', arrival: '14:35', duration: '15h 20m', baseFare: 1800, runDays: ['Tue', 'Thu'], classes: ['1A', '2A', '3A', 'SL'], status: 'Active' },
      { trainNo: '12301', name: 'Rajdhani Express', from: 'Howrah', to: 'New Delhi', departure: '16:50', arrival: '10:05', duration: '17h 15m', baseFare: 3000, runDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], classes: ['1A', '2A', '3A'], status: 'Active' },
      { trainNo: '12009', name: 'Shatabdi Express', from: 'Mumbai Central', to: 'Ahmedabad', departure: '06:20', arrival: '12:40', duration: '6h 20m', baseFare: 1200, runDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], classes: ['CC', 'EC'], status: 'Active' },
      { trainNo: '12269', name: 'Chennai Duronto', from: 'Chennai Central', to: 'Nizamuddin', departure: '06:35', arrival: '10:40', duration: '28h 05m', baseFare: 2800, runDays: ['Mon', 'Fri'], classes: ['1A', '2A', '3A', 'SL'], status: 'Active' }
    ]);

    await Booking.insertMany([
      { pnr: 'PNR1000001', user: users[0]._id, train: trains[0]._id, route: 'Mumbai Central -> New Delhi', date: '2026-04-01', travelClass: '3A', passengers: 2, fare: 5000, status: 'Confirmed' },
      { pnr: 'PNR1000002', user: users[0]._id, train: trains[1]._id, route: 'Mumbai Central -> Jaipur', date: '2026-04-05', travelClass: '2A', passengers: 1, fare: 1800, status: 'Confirmed' },
      { pnr: 'PNR1000003', user: users[3]._id, train: trains[2]._id, route: 'Howrah -> New Delhi', date: '2026-04-10', travelClass: '1A', passengers: 1, fare: 3000, status: 'Confirmed' },
      { pnr: 'PNR1000004', user: users[4]._id, train: trains[3]._id, route: 'Mumbai Central -> Ahmedabad', date: '2026-04-12', travelClass: 'CC', passengers: 3, fare: 3600, status: 'Cancelled' },
      { pnr: 'PNR1000005', user: users[3]._id, train: trains[4]._id, route: 'Chennai Central -> Nizamuddin', date: '2026-04-15', travelClass: 'SL', passengers: 1, fare: 2800, status: 'Confirmed' } // Not Waitlisted to keep stats simpler later
    ]);
    console.log('Database seeded successfully.');
  }
}

// --- API Routes ---

// Auth Routes
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email, password });
  if (user) {
    if (user.status === 'Blocked') return res.status(403).json({ error: 'Account blocked by admin.' });
    res.json({ success: true, user });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const user = new User(req.body);
    await user.save();
    res.json({ success: true, user });
  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ error: 'Email already exists' });
    res.status(400).json({ error: 'Registration failed' });
  }
});

// Train Routes
app.get('/api/trains', async (req, res) => {
  const trains = await Train.find();
  res.json(trains);
});

app.post('/api/trains', async (req, res) => {
  const train = new Train(req.body);
  await train.save();
  res.json(train);
});

app.put('/api/trains/:id', async (req, res) => {
  const train = await Train.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(train);
});

app.delete('/api/trains/:id', async (req, res) => {
  await Train.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

// Booking Routes
app.get('/api/bookings', async (req, res) => {
  const bookings = await Booking.find().populate('user').populate('train');
  res.json(bookings);
});

app.get('/api/bookings/user/:userId', async (req, res) => {
  const userBookings = await Booking.find({ user: req.params.userId }).populate('train');
  res.json(userBookings);
});

app.post('/api/bookings', async (req, res) => {
  const booking = new Booking(req.body);
  booking.pnr = 'PNR' + Math.floor(1000000 + Math.random() * 9000000);
  await booking.save();
  res.json(booking);
});

app.put('/api/bookings/:id/cancel', async (req, res) => {
  const booking = await Booking.findByIdAndUpdate(req.params.id, { status: 'Cancelled' }, { new: true });
  res.json(booking);
});

// User Routes
app.get('/api/users', async (req, res) => {
  const users = await User.find();
  res.json(users);
});

app.post('/api/users', async (req, res) => {
  const user = new User(req.body);
  await user.save();
  res.json(user);
});

app.put('/api/users/:id/block', async (req, res) => {
  const user = await User.findById(req.params.id);
  user.status = user.status === 'Blocked' ? 'Active' : 'Blocked';
  await user.save();
  res.json(user);
});

// --- Server Initialization ---
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGODB_URI;

if (MONGO_URI) {
  mongoose.connect(MONGO_URI)
    .then(() => {
      console.log('Connected to MongoDB Atlas');
      seedDatabase();
      app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    })
    .catch(err => console.error('MongoDB connection error:', err));
} else {
  console.log('--- WARNING ---');
  console.log('MONGODB_URI not found in environment variables.');
  console.log('Server is running without database connection for UI preview purposes.');
  console.log('Please add your MongoDB connection string in .env file and restart the server.');
  console.log('---------------');
  app.listen(PORT, () => console.log(`Server running on port ${PORT} (UI Preview Mode)`));
}
