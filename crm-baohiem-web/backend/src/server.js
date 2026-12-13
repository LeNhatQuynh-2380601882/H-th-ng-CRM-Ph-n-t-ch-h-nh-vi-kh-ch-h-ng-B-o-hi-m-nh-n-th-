const { getDb } = require('./db/database');
const { seedDatabase } = require('./db/seed');
const { syncOverdueContracts } = require('./services/contractService');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 4000);

// Khởi tạo CSDL, tự động seed nếu chưa có dữ liệu và đồng bộ hợp đồng quá hạn (FR-31)
const db = getDb();
const seedRes = seedDatabase(db);
if (seedRes.seeded) {
  console.log('[DB]', seedRes.message);
}
syncOverdueContracts(db);

const app = createApp();
app.listen(PORT, () => {
  console.log(`CRM Bảo hiểm API đang chạy tại http://localhost:${PORT}`);
});
