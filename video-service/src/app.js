const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const client = require('prom-client');
require('./database/db');

//const testRoutes = require('./routes/testRoutes');
const videoRoutes = require('./routes/videoRoutes');
const startGrpcServer = require('./grpc/videoGrpcServer');
const { connectProducer } = require('./kafka/producer');
const startConsumer = require('./kafka/consumer');
const app = express();

const PORT = parseInt(process.env.PORT || '3002', 10);
const UPLOAD_DIR = path.resolve(
    process.env.UPLOAD_DIR || path.join(__dirname, 'uploads')
);
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Prometheus metrics
const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'video_service_' });

const httpRequestsTotal = new client.Counter({
    name: 'video_service_http_requests_total',
    help: 'Total HTTP requests handled by video-service',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register]
});

const httpRequestDuration = new client.Histogram({
    name: 'video_service_http_request_duration_seconds',
    help: 'Duration of HTTP requests handled by video-service in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [register]
});

let kafkaReady = false;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
    if (req.path === '/metrics') return next();
    const end = httpRequestDuration.startTimer();
    res.on('finish', () => {
        const route = req.route ? req.route.path : req.path;
        const labels = {
            method: req.method,
            route,
            status_code: String(res.statusCode)
        };
        httpRequestsTotal.inc(labels);
        end(labels);
    });
    next();
});

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        service: 'video-service',
        kafkaReady,
        uptime: process.uptime()
    });
});

app.get('/ready', (req, res) => {
    res.status(200).json({
        status: 'ready',
        service: 'video-service',
        kafkaReady
    });
});

app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
});

//app.use('/', testRoutes);
app.use('/uploads', express.static(UPLOAD_DIR));
app.use('/api', videoRoutes);

app.get('/', (req, res) => {
    res.send('Video Service Running');
});

async function connectKafkaWithRetry(attempt = 1) {
    try {
        await connectProducer();
        await startConsumer();
        kafkaReady = true;
        console.log('✅ Video Service Kafka producer & consumer ready');
    } catch (err) {
        const delayMs = Math.min(30000, 2000 * attempt);
        console.error(`⚠️ Kafka connection attempt ${attempt} failed (${err.message}); retrying in ${delayMs / 1000}s...`);
        setTimeout(() => connectKafkaWithRetry(attempt + 1), delayMs);
    }
}

async function startServices() {
    startGrpcServer();

    app.listen(PORT, '0.0.0.0', () => {
        console.log(`✅ Video Service running on 0.0.0.0:${PORT}`);
    });

    connectKafkaWithRetry();
}

startServices();

app.use((err, req, res, next) => {

    res.status(500).json({
        error: err.message
    });
});