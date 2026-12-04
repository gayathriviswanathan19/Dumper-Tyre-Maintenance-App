const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Initialize Firebase
const { db } = require('./config/firebase');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
const path = require('path');
app.use(express.static(path.join(__dirname, 'public')));

// Import Routes
const dumperRoutes = require('./routes/dumperRoutes');
const tyreRoutes = require('./routes/tyreRoutes');
const maintenanceRoutes = require('./routes/maintenanceRoutes');
const alertRoutes = require('./routes/alertRoutes');
const damageRoutes = require('./routes/damageRoutes');
const monitoringRoutes = require('./routes/monitoringRoutes');
const roadReportRoutes = require('./routes/roadReportRoutes');

// Use Routes
app.use('/api/dumpers', dumperRoutes);
app.use('/api/tyres', tyreRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/damage-reports', damageRoutes);
app.use('/api/road-reports', roadReportRoutes);
app.use('/api', monitoringRoutes);

// Dashboard / home route: serves web dashboard for browser, json for API consumers
app.get('/', (req, res) => {
  if (req.accepts('html')) {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  res.json({ message: 'Dumper Tyre Maintenance API is running!' });
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Test Firebase connection route
app.get('/api/test-db', async (req, res) => {
  try {
    const docRef = await db.collection('test').add({
      message: 'Hello Firebase!',
      timestamp: new Date()
    });
    res.json({ success: true, message: 'Connected to Firebase!', docId: docRef.id });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Firebase connection failed', error: error.message });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
