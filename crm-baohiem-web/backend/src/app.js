const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRoutes = require('./routes/auth');
const leadRoutes = require('./routes/leads');
const customerRoutes = require('./routes/customers');
const dealRoutes = require('./routes/deals');
const contractRoutes = require('./routes/contracts');
const interactionRoutes = require('./routes/interactions');
const appointmentRoutes = require('./routes/appointments');
const ticketRoutes = require('./routes/tickets');
const catalogRoutes = require('./routes/catalog');
const dashboardRoutes = require('./routes/dashboard');

function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'CRM Bảo hiểm nhân thọ (IS017)' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/leads', leadRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/deals', dealRoutes);
  app.use('/api/contracts', contractRoutes);
  app.use('/api/interactions', interactionRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/tickets', ticketRoutes);
  app.use('/api/catalog', catalogRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  // Global error handler
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    if (status >= 500) {
      console.error('[API Error]', err.message);
    }
    res.status(status).json({
      error: err.message || 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại.',
    });
  });

  return app;
}

module.exports = { createApp };
