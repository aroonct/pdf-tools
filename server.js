const express = require('express');
const multer = require('multer');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;

const limiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 100,
  message: 'Demasiadas solicitudes desde esta IP.',
});
app.use(limiter);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Solo PDFs'));
  },
  limits: { fileSize: 50 * 1024 * 1024 },
});

app.use(express.static('public'));

app.post('/compress', upload.single('pdf'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se subió archivo' });

  const inputPath = req.file.path;
  const outputPath = path.join('compressed', `${Date.now()}.pdf`);

  if (!fs.existsSync('compressed')) fs.mkdirSync('compressed');

  const isWindows = process.platform === 'win32';
  const gsCommand = isWindows ? 'gswin64c' : 'gs';
  const command = `"${process.env.GHOSTSCRIPT_PATH || gsCommand}" -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dNOPAUSE -dQUIET -dBATCH -dSAFER -dPDFSETTINGS=/ebook -sOutputFile="${outputPath}" "${inputPath}"`;

  exec(command, (error, stdout, stderr) => {
    fs.unlinkSync(inputPath);
    if (error) {
      console.error('Error:', error);
      return res.status(500).json({ error: 'Error al comprimir' });
    }
    res.download(outputPath, () => fs.unlinkSync(outputPath));
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
});