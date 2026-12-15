const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const UPLOAD_DIR = path.resolve(
    process.env.UPLOAD_DIR || path.join(__dirname, '../uploads')
);

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// STORAGE CONFIGURATION
const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        cb(null, UPLOAD_DIR);
    },

    filename: (req, file, cb) => {

        const uniqueName =
            uuidv4() + path.extname(file.originalname);

        cb(null, uniqueName);
    }
});


// FILE FILTER
const fileFilter = (req, file, cb) => {

    const allowedTypes = ['.mp4', '.mov', '.avi'];

    const extension = path.extname(file.originalname).toLowerCase();

    if (allowedTypes.includes(extension)) {
        cb(null, true);
    } else {
        cb(new Error('Only video files are allowed'), false);
    }
};


const upload = multer({
    storage,
    fileFilter
});

module.exports = upload;