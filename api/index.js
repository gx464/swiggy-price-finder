// Vercel Serverless Function Entry Point
const path = require('path');

// Import the built server
const serverPath = path.join(__dirname, '..', 'server', 'dist', 'index.js');

try {
  const server = require(serverPath);
  module.exports = server;
} catch (error) {
  console.error('Failed to load server:', error);
  module.exports = (req, res) => {
    res.status(500).json({ 
      error: 'Server initialization failed',
      message: error.message 
    });
  };
}
