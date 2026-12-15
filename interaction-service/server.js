const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const http = require('http');
const client = require('prom-client');
const db = require('./db');
const path = require('path');
const { Kafka } = require('kafkajs');

const GRPC_PORT = process.env.GRPC_PORT || '50053';
const METRICS_PORT = parseInt(process.env.METRICS_PORT || '3003', 10);
const kafkaBrokers = (process.env.KAFKA_BROKER || 'localhost:9092')
    .split(',')
    .map((b) => b.trim());

const kafka = new Kafka({
    clientId: 'interaction-service',
    brokers: kafkaBrokers,
    retry: {
        initialRetryTime: 300,
        retries: 10
    }
});
const producer = kafka.producer();
let kafkaReady = false;

// Prometheus metrics
const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'interaction_service_' });

const grpcRequestsTotal = new client.Counter({
    name: 'interaction_service_grpc_requests_total',
    help: 'Total gRPC requests handled by interaction-service',
    labelNames: ['method', 'status'],
    registers: [register]
});

function instrument(method, handler) {
    return (call, callback) => {
        const wrappedCallback = (err, response) => {
            grpcRequestsTotal.inc({ method, status: err ? 'error' : 'ok' });
            callback(err, response);
        };
        return handler(call, wrappedCallback);
    };
}

const PROTO_PATH = path.join(__dirname, '..', 'proto', 'interaction.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, { keepCase: true, longs: String, enums: String, defaults: true, oneofs: true });
const interactionProto = grpc.loadPackageDefinition(packageDefinition).interaction;

const server = new grpc.Server();

async function sendEvent(type, data) {
    try {
        if (!kafkaReady) {
            await producer.connect();
            kafkaReady = true;
        }
        await producer.send({
            topic: 'video-events',
            messages: [{ value: JSON.stringify({ type, ...data, timestamp: new Date() }) }],
        });
        console.log(`📢 Kafka : Événement [${type}] envoyé.`);
    } catch (err) { console.error("❌ Erreur Kafka:", err.message); }
}

// Fonction de validation pour les IDs
function validateId(id, fieldName) {
    if (!id || id === undefined || id === null) {
        return `${fieldName} est requis`;
    }
    if (typeof id === 'string' && id.trim() === '') {
        return `${fieldName} ne peut pas être vide`;
    }
    if (typeof id === 'number' && id <= 0) {
        return `${fieldName} doit être un nombre positif`;
    }
    return null;
}

const interactionHandlers = {
    AddComment: (call, callback) => {
        const { videoId, userId, content } = call.request;
        
        // Validations
        const videoIdError = validateId(videoId, 'videoId');
        const userIdError = validateId(userId, 'userId');
        
        if (videoIdError) {
            return callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: videoIdError,
                details: "Paramètre invalide"
            });
        }
        
        if (userIdError) {
            return callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: userIdError,
                details: "Paramètre invalide"
            });
        }
        
        if (!content || content.trim() === '') {
            return callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: "Le contenu du commentaire ne peut pas être vide",
                details: "Paramètre invalide"
            });
        }
        
        db.run("INSERT INTO comments (videoId, userId, content) VALUES (?, ?, ?)", 
            [videoId, userId, content], 
            function(err) {
                if (err) {
                    console.error("Erreur DB:", err);
                    return callback({
                        code: grpc.status.INTERNAL,
                        message: "Erreur lors de l'ajout du commentaire: " + err.message
                    });
                }
                sendEvent('COMMENT_ADDED', { videoId, userId });
                callback(null, { 
                    id: this.lastID.toString(), 
                    message: "Commentaire ajouté avec succès !" 
                });
            }
        );
    },
    
    GetComments: (call, callback) => {
        const { videoId } = call.request;
        
        // Validation
        const videoIdError = validateId(videoId, 'videoId');
        if (videoIdError) {
            return callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: videoIdError
            });
        }
        
        db.all("SELECT id, userId, content FROM comments WHERE videoId = ?", [videoId], (err, rows) => {
            if (err) {
                return callback({
                    code: grpc.status.INTERNAL,
                    message: "Erreur lors de la récupération des commentaires"
                });
            }
            callback(null, { comments: rows || [] });
        });
    },
    
    LikeVideo: (call, callback) => {
        const { videoId, userId } = call.request;
        
        // Validations
        const videoIdError = validateId(videoId, 'videoId');
        const userIdError = validateId(userId, 'userId');
        
        if (videoIdError) {
            return callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: videoIdError,
                details: "Paramètre invalide"
            });
        }
        
        if (userIdError) {
            return callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: userIdError,
                details: "Paramètre invalide"
            });
        }
        
        // Vérifier si l'utilisateur a déjà liké cette vidéo
        db.get("SELECT * FROM likes WHERE videoId = ? AND userId = ?", [videoId, userId], (err, existing) => {
            if (err) {
                return callback({
                    code: grpc.status.INTERNAL,
                    message: "Erreur lors de la vérification du like"
                });
            }
            
            if (existing) {
                return callback({
                    code: grpc.status.ALREADY_EXISTS,
                    message: "Vous avez déjà liké cette vidéo"
                });
            }
            
            db.run("INSERT INTO likes (videoId, userId) VALUES (?, ?)", [videoId, userId], function(err) {
                if (err) {
                    return callback({
                        code: grpc.status.INTERNAL,
                        message: "Erreur lors de l'ajout du like: " + err.message
                    });
                }
                
                db.get("SELECT COUNT(*) as total FROM likes WHERE videoId = ?", [videoId], (err, row) => {
                    sendEvent('VIDEO_LIKED', { videoId, userId });
                    callback(null, { 
                        message: "Like ajouté avec succès !", 
                        totalLikes: row ? row.total : 0 
                    });
                });
            });
        });
    }
};

const instrumentedHandlers = Object.fromEntries(
    Object.entries(interactionHandlers).map(([name, fn]) => [name, instrument(name, fn)])
);
server.addService(interactionProto.InteractionService.service, instrumentedHandlers);

function startHealthAndMetricsServer() {
    const httpServer = http.createServer(async (req, res) => {
        if (req.url === '/health') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({
                status: 'ok',
                service: 'interaction-service',
                kafkaReady,
                uptime: process.uptime()
            }));
        }
        if (req.url === '/ready') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({
                status: 'ready',
                service: 'interaction-service',
                kafkaReady
            }));
        }
        if (req.url === '/metrics') {
            res.writeHead(200, { 'Content-Type': register.contentType });
            return res.end(await register.metrics());
        }
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found' }));
    });

    httpServer.listen(METRICS_PORT, '0.0.0.0', () => {
        console.log(`✅ Interaction Service health/metrics HTTP server running on 0.0.0.0:${METRICS_PORT}`);
    });
}

async function connectKafkaWithRetry(attempt = 1) {
    try {
        await producer.connect();
        kafkaReady = true;
        console.log(`✅ Interaction Service Kafka producer connected (${kafkaBrokers.join(',')})`);
    } catch (err) {
        const delayMs = Math.min(30000, 2000 * attempt);
        console.error(`⚠️ Kafka connection attempt ${attempt} failed (${err.message}); retrying in ${delayMs / 1000}s...`);
        setTimeout(() => connectKafkaWithRetry(attempt + 1), delayMs);
    }
}

async function run() {
    startHealthAndMetricsServer();

    const bindAddress = `0.0.0.0:${GRPC_PORT}`;
    server.bindAsync(bindAddress, grpc.ServerCredentials.createInsecure(), (err, port) => {
        if (err) {
            console.error('❌ Failed to start gRPC Interaction Service:', err);
            return;
        }
        console.log(`✅ Service Interaction prêt (${bindAddress})`);
    });

    connectKafkaWithRetry();
}
run().catch(console.error);
