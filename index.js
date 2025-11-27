const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 3000;

// Create uploads directory if it doesn't exist
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage configuration - keep original filename
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Decode the original filename (handles Japanese characters etc.)
        const originalName = Buffer.from(file.originalname, "latin1").toString(
            "utf8"
        );
        // Add timestamp to avoid overwrites
        const timestamp = Date.now();
        const ext = path.extname(originalName);
        const baseName = path.basename(originalName, ext);
        cb(null, `${baseName}_${timestamp}${ext}`);
    },
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024 * 1024, // 10GB limit
    },
});

// Simple HTML upload form
app.get("/", (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>File Upload</title>
      <style>
        * { box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          max-width: 600px;
          margin: 50px auto;
          padding: 20px;
          background: #f5f5f5;
        }
        .container {
          background: white;
          padding: 30px;
          border-radius: 10px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        h1 { color: #333; margin-bottom: 20px; }
        .upload-area {
          border: 2px dashed #ccc;
          padding: 40px;
          text-align: center;
          border-radius: 8px;
          margin-bottom: 20px;
          transition: border-color 0.3s;
        }
        .upload-area:hover { border-color: #007bff; }
        .upload-area.dragover {
          border-color: #007bff;
          background: #f0f7ff;
        }
        input[type="file"] { margin: 10px 0; }
        button {
          background: #007bff;
          color: white;
          padding: 12px 30px;
          border: none;
          border-radius: 5px;
          cursor: pointer;
          font-size: 16px;
        }
        button:hover { background: #0056b3; }
        button:disabled {
          background: #ccc;
          cursor: not-allowed;
        }
        .progress {
          width: 100%;
          height: 20px;
          background: #eee;
          border-radius: 10px;
          overflow: hidden;
          margin-top: 20px;
          display: none;
        }
        .progress-bar {
          height: 100%;
          background: linear-gradient(90deg, #007bff, #00d4ff);
          width: 0%;
          transition: width 0.3s;
        }
        .status {
          margin-top: 15px;
          padding: 10px;
          border-radius: 5px;
          display: none;
        }
        .status.success {
          background: #d4edda;
          color: #155724;
          display: block;
        }
        .status.error {
          background: #f8d7da;
          color: #721c24;
          display: block;
        }
        .file-info {
          margin-top: 10px;
          font-size: 14px;
          color: #666;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>📁 File Upload</h1>
        <form id="uploadForm" enctype="multipart/form-data">
          <div class="upload-area" id="dropArea">
            <p>Drag & drop a file here, or click to select</p>
            <input type="file" name="file" id="fileInput" required>
            <div class="file-info" id="fileInfo"></div>
          </div>
          <button type="submit" id="submitBtn">Upload</button>
        </form>
        <div class="progress" id="progress">
          <div class="progress-bar" id="progressBar"></div>
        </div>
        <div class="status" id="status"></div>
      </div>

      <script>
        const form = document.getElementById('uploadForm');
        const fileInput = document.getElementById('fileInput');
        const dropArea = document.getElementById('dropArea');
        const progress = document.getElementById('progress');
        const progressBar = document.getElementById('progressBar');
        const status = document.getElementById('status');
        const submitBtn = document.getElementById('submitBtn');
        const fileInfo = document.getElementById('fileInfo');

        // Format file size
        function formatSize(bytes) {
          if (bytes === 0) return '0 Bytes';
          const k = 1024;
          const sizes = ['Bytes', 'KB', 'MB', 'GB'];
          const i = Math.floor(Math.log(bytes) / Math.log(k));
          return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
        }

        // Show selected file info
        fileInput.addEventListener('change', () => {
          if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            fileInfo.textContent = file.name + ' (' + formatSize(file.size) + ')';
          }
        });

        // Drag and drop
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(event => {
          dropArea.addEventListener(event, e => {
            e.preventDefault();
            e.stopPropagation();
          });
        });

        ['dragenter', 'dragover'].forEach(event => {
          dropArea.addEventListener(event, () => dropArea.classList.add('dragover'));
        });

        ['dragleave', 'drop'].forEach(event => {
          dropArea.addEventListener(event, () => dropArea.classList.remove('dragover'));
        });

        dropArea.addEventListener('drop', e => {
          fileInput.files = e.dataTransfer.files;
          if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            fileInfo.textContent = file.name + ' (' + formatSize(file.size) + ')';
          }
        });

        // Form submit with XHR for progress
        form.addEventListener('submit', e => {
          e.preventDefault();
          
          const formData = new FormData();
          formData.append('file', fileInput.files[0]);

          const xhr = new XMLHttpRequest();
          
          xhr.upload.addEventListener('progress', e => {
            if (e.lengthComputable) {
              const percent = Math.round((e.loaded / e.total) * 100);
              progressBar.style.width = percent + '%';
            }
          });

          xhr.addEventListener('load', () => {
            submitBtn.disabled = false;
            if (xhr.status === 200) {
              status.className = 'status success';
              status.textContent = '✅ Upload complete!';
            } else {
              status.className = 'status error';
              status.textContent = '❌ Upload failed: ' + xhr.responseText;
            }
          });

          xhr.addEventListener('error', () => {
            submitBtn.disabled = false;
            status.className = 'status error';
            status.textContent = '❌ Network error occurred';
          });

          xhr.open('POST', '/upload');
          progress.style.display = 'block';
          status.className = 'status';
          submitBtn.disabled = true;
          xhr.send(formData);
        });
      </script>
    </body>
    </html>
  `);
});

// Upload endpoint
app.post("/upload", upload.single("file"), (req, res) => {
    if (!req.file) {
        return res.status(400).send("No file uploaded");
    }

    console.log("📁 File received:", req.file.filename);
    console.log("   Size:", (req.file.size / 1024 / 1024).toFixed(2), "MB");
    console.log("   Saved to:", req.file.path);

    res.send("File uploaded successfully: " + req.file.filename);
});

// Error handling for multer
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).send("File too large (max 10GB)");
        }
        return res.status(400).send("Upload error: " + err.message);
    }
    next(err);
});

app.listen(PORT, () => {
    console.log("");
    console.log("🚀 File upload server running!");
    console.log("   Local: http://localhost:" + PORT);
    console.log("");
    console.log("📌 Next step: Run ngrok to expose publicly");
    console.log("   $ ngrok http " + PORT);
    console.log("");
    console.log("📂 Files will be saved to: " + uploadDir);
    console.log("");
});
