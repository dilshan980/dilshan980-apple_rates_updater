const axios = require('axios');
const formidable = require('formidable');
const FormData = require('form-data');
const fs = require('fs');

const N8N_WEBHOOK_URL = 'https://aahaas-ai.app.n8n.cloud/webhook/hotel-rate-extract';

module.exports = async (req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  // Handle OPTIONS request
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    console.log('Received PDF extraction request');
    
    // Parse the multipart form data
    const form = formidable({});
    const [fields, files] = await form.parse(req);
    
    const file = files.file?.[0];
    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    console.log('File received:', file.originalFilename, file.size, 'bytes');

    // Read file buffer
    const fileBuffer = fs.readFileSync(file.filepath);

    // Create form data to send to n8n
    const formData = new FormData();
    formData.append('data', fileBuffer, {
      filename: file.originalFilename,
      contentType: file.mimetype
    });

    const response = await axios.post(N8N_WEBHOOK_URL, formData, {
      responseType: 'arraybuffer',
      headers: {
        ...formData.getHeaders()
      }
    });

    console.log('n8n response status:', response.status);

    // Clean up temp file
    fs.unlinkSync(file.filepath);

    // Set response headers for Excel file
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="hotel_rates.xlsx"');

    res.send(Buffer.from(response.data));
  } catch (error) {
    console.error('Error calling n8n webhook:', error.message);
    if (error.response) {
      console.error('n8n error response:', error.response.status);
      res.status(error.response.status).json({ 
        error: 'n8n webhook error', 
        details: error.message 
      });
    } else {
      res.status(500).json({ error: 'Failed to connect to n8n', details: error.message });
    }
  }
};
