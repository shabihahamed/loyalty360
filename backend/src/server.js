require('dotenv').config({ quiet: true });
const app = require('./app');
const connectDB = require('./config/db');
require('./models');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing in backend/.env');
    await connectDB(process.env.MONGODB_URI);
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
})();