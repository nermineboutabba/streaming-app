const { ApolloServer } = require('@apollo/server');
const { startStandaloneServer } = require('@apollo/server/standalone');

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const http = require('http');
const https = require('https');
const { URL } = require('url');
const client = require('prom-client');

const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');

const path = require('path');

/* ======================================================
   CONFIGURATION (ENVIRONMENT VARIABLES)
====================================================== */

const PORT = parseInt(process.env.PORT || '3001', 10);
const GRAPHQL_PORT = parseInt(process.env.GRAPHQL_PORT || '4000', 10);
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'localhost:50051';
const VIDEO_SERVICE_URL = process.env.VIDEO_SERVICE_URL || 'localhost:50052';
const VIDEO_HTTP_URL = process.env.VIDEO_HTTP_URL || 'http://localhost:3002';
const INTERACTION_SERVICE_URL = process.env.INTERACTION_SERVICE_URL || 'localhost:50053';

/* ======================================================
   PROMETHEUS METRICS
====================================================== */

const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'gateway_' });

const httpRequestsTotal = new client.Counter({
    name: 'gateway_http_requests_total',
    help: 'Total number of HTTP requests handled by gateway',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register]
});

const httpRequestDuration = new client.Histogram({
    name: 'gateway_http_request_duration_seconds',
    help: 'Duration of HTTP requests handled by gateway in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [register]
});

const app = express();
app.use(cors());

// Request instrumentation middleware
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

/* ======================================================
   HEALTH & METRICS ENDPOINTS
====================================================== */

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        service: 'gateway',
        uptime: process.uptime()
    });
});

app.get('/ready', (req, res) => {
    res.status(200).json({
        status: 'ready',
        service: 'gateway'
    });
});

app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
});

/* ======================================================
   STREAMING HTTP PROXY FOR VIDEO UPLOADS & STATIC MEDIA
   (Registered before bodyParser.json to preserve multipart stream)
====================================================== */

function proxyToVideoService(req, res, targetPath) {
    const targetUrl = new URL(targetPath, VIDEO_HTTP_URL);
    const transport = targetUrl.protocol === 'https:' ? https : http;
    const headers = { ...req.headers, host: targetUrl.host };

    const proxyReq = transport.request(
        {
            hostname: targetUrl.hostname,
            port: targetUrl.port,
            path: targetUrl.pathname + targetUrl.search,
            method: req.method,
            headers
        },
        (proxyRes) => {
            res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
            proxyRes.pipe(res, { end: true });
        }
    );

    proxyReq.on('error', (err) => {
        console.error('Video HTTP proxy error:', err.message);
        if (!res.headersSent) {
            res.status(502).json({ error: 'Video service unavailable' });
        }
    });

    req.pipe(proxyReq, { end: true });
}

app.post('/api/videos/upload', (req, res) => {
    proxyToVideoService(req, res, '/api/videos/upload');
});

app.use('/uploads', (req, res) => {
    proxyToVideoService(req, res, `/uploads${req.url}`);
});

app.use(bodyParser.json());

/* ======================================================
   LOAD PROTO FILES
====================================================== */

const interactionProtoPath = path.resolve(__dirname, '../proto/interaction.proto');
const userProtoPath = path.resolve(__dirname, '../proto/user.proto');
const videoProtoPath = path.resolve(__dirname, '../proto/video.proto');

const interactionPackage = protoLoader.loadSync(interactionProtoPath);
const userPackage = protoLoader.loadSync(userProtoPath);
const videoPackage = protoLoader.loadSync(videoProtoPath);

const interactionProto = grpc.loadPackageDefinition(interactionPackage).interaction;
const userProto = grpc.loadPackageDefinition(userPackage).user;
const videoProto = grpc.loadPackageDefinition(videoPackage).video;

/* ======================================================
   CREATE gRPC CLIENTS
====================================================== */

const interactionClient =
    new interactionProto.InteractionService(
        INTERACTION_SERVICE_URL,
        grpc.credentials.createInsecure()
    );

const userClient =
    new userProto.UserService(
        USER_SERVICE_URL,
        grpc.credentials.createInsecure()
    );

const videoClient =
    new videoProto.VideoService(
        VIDEO_SERVICE_URL,
        grpc.credentials.createInsecure()
    );

/* ======================================================
   REST ROUTES
====================================================== */

/* ---------- USER ROUTES ---------- */

// REGISTER
app.post('/api/register', (req, res) => {

    userClient.Register(req.body, (err, response) => {

        if (err) {
            return res.status(500).json(err);
        }

        res.json(response);
    });
});

// LOGIN
app.post('/api/login', (req, res) => {

    userClient.Login(req.body, (err, response) => {

        if (err) {
            return res.status(500).json(err);
        }

        res.json(response);
    });
});

// GET USER
app.get('/api/users/:id', (req, res) => {

    userClient.GetUser(
        { user_id: req.params.id },
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

app.put('/api/users/:id', (req, res) => {

    userClient.UpdateUser(
        {
            user_id: req.params.id,
            username: req.body.username,
            email: req.body.email
        },
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

app.post('/api/follow', (req, res) => {

    userClient.FollowUser(req.body, (err, response) => {

        if (err) {
            return res.status(500).json(err);
        }

        res.json(response);
    });
});

app.get('/api/followers/:id', (req, res) => {

    userClient.GetFollowers(
        { user_id: req.params.id },
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

/* ---------- VIDEO ROUTES ---------- */

// LIST VIDEOS
app.get('/api/videos', (req, res) => {

    videoClient.ListVideos({}, (err, response) => {

        if (err) {
            return res.status(500).json(err);
        }

        res.json(response);
    });
});

// GET LATEST VIDEOS
app.get('/api/videos/latest', (req, res) => {

    videoClient.GetLatestVideos(
        {},
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

// GET TRENDING VIDEOS
app.get('/api/videos/trending', (req, res) => {

    videoClient.GetTrendingVideos(
        {},
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

// GET VIDEO
app.get('/api/videos/:id', (req, res) => {

    videoClient.GetVideo(
        { id: parseInt(req.params.id) },
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

// SEARCH VIDEOS
app.get('/api/search/:query', (req, res) => {

    videoClient.SearchVideos(
        { query: req.params.query },
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

// DELETE VIDEO
app.delete('/api/videos/:id', (req, res) => {

    videoClient.DeleteVideo(
        { id: parseInt(req.params.id) },
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

/* ---------- INTERACTION ROUTES ---------- */

// Fonction helper pour gérer les erreurs gRPC
function handleGrpcError(err, res) {
    console.error('gRPC Error:', err);
    
    let statusCode = 400;
    let errorMessage = err.message || 'Une erreur est survenue';
    
    // Gérer les différents codes d'erreur gRPC
    if (err.code === 3) { // INVALID_ARGUMENT
        statusCode = 400;
        errorMessage = err.message || 'Paramètres invalides';
    } else if (err.code === 6) { // ALREADY_EXISTS
        statusCode = 409;
        errorMessage = err.message || 'Ressource déjà existante';
    } else if (err.code === 5) { // NOT_FOUND
        statusCode = 404;
        errorMessage = err.message || 'Ressource non trouvée';
    } else if (err.code === 13) { // INTERNAL
        statusCode = 500;
        errorMessage = 'Erreur interne du serveur';
    }
    
    return res.status(statusCode).json({ 
        success: false,
        error: errorMessage,
        code: err.code
    });
}

// ADD COMMENT
app.post('/api/comments', (req, res) => {
    const { videoId, userId, content } = req.body;
    
    // Validation côté gateway avant d'appeler gRPC
    if (!videoId || videoId.trim() === '') {
        return res.status(400).json({ 
            success: false,
            error: "videoId est requis et ne peut pas être vide" 
        });
    }
    
    if (!userId || userId.trim() === '') {
        return res.status(400).json({ 
            success: false,
            error: "userId est requis et ne peut pas être vide" 
        });
    }
    
    if (!content || content.trim() === '') {
        return res.status(400).json({ 
            success: false,
            error: "Le contenu du commentaire ne peut pas être vide" 
        });
    }
    
    interactionClient.AddComment(req.body, (err, response) => {
        if (err) {
            return handleGrpcError(err, res);
        }
        res.status(201).json({ 
            success: true,
            ...response 
        });
    });
});

// LIKE VIDEO
app.post('/api/like', (req, res) => {
    const { videoId, userId } = req.body;
    
    // Validation côté gateway avant d'appeler gRPC
    if (!videoId || videoId.trim() === '') {
        return res.status(400).json({ 
            success: false,
            error: "videoId est requis et ne peut pas être vide" 
        });
    }
    
    if (!userId || userId.trim() === '') {
        return res.status(400).json({ 
            success: false,
            error: "userId est requis et ne peut pas être vide" 
        });
    }
    
    interactionClient.LikeVideo(req.body, (err, response) => {
        if (err) {
            return handleGrpcError(err, res);
        }
        res.json({ 
            success: true,
            ...response 
        });
    });
});

// GET COMMENTS FOR A VIDEO
app.get('/api/comments/:videoId', (req, res) => {

    interactionClient.GetComments(
        { videoId: req.params.videoId },
        (err, response) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(response);
        }
    );
});

/* ======================================================
   START EXPRESS SERVER
====================================================== */

app.listen(PORT, '0.0.0.0', () => {

    console.log(`✅ API Gateway running on port ${PORT}`);
});

/* ======================================================
   GRAPHQL
====================================================== */

const typeDefs = `#graphql

type Comment {
    id: String
    userId: String
    content: String
}

type Video {
    id: Int
    title: String
    description: String
    category: String
    filename: String
    filepath: String
    creatorId: Int
    views: Int
    likes: Int
    comments: [Comment]
    createdAt: String
}

type Query {

    getVideoComments(videoId: String!): [Comment]

    getVideos: [Video]

    getTrendingVideos: [Video]

    getLatestVideos: [Video]
}
`;

const resolvers = {

    Query: {

        getVideoComments: async (_, { videoId }) => {

            return new Promise((resolve, reject) => {

                interactionClient.GetComments(
                    { videoId },
                    (err, response) => {

                        if (err) reject(err);

                        else resolve(response.comments || []);
                    }
                );
            });
        },

        getVideos: async () => {

            return new Promise((resolve, reject) => {

                videoClient.ListVideos(
                    {},
                    (err, response) => {

                        if (err) reject(err);

                        else resolve(response.videos || []);
                    }
                );
            });
        },

        getTrendingVideos: async () => {

            return new Promise((resolve, reject) => {

                videoClient.GetTrendingVideos(
                    {},
                    (err, response) => {

                        if (err) reject(err);

                        else resolve(response.videos || []);
                    }
                );
            });
        },

        getLatestVideos: async () => {

            return new Promise((resolve, reject) => {

                videoClient.GetLatestVideos(
                    {},
                    (err, response) => {

                        if (err) reject(err);

                        else resolve(response.videos || []);
                    }
                );
            });
        },
    },

    Video: {

        comments: async (parent) => {

            return new Promise((resolve, reject) => {

                interactionClient.GetComments(
                    { videoId: String(parent.id) },
                    (err, response) => {

                        if (err) reject(err);

                        else resolve(response.comments || []);
                    }
                );
            });
        }
    }
};

const server = new ApolloServer({
    typeDefs,
    resolvers
});

async function startGraphQL() {

    const { url } = await startStandaloneServer(server, {
        listen: { port: GRAPHQL_PORT, host: '0.0.0.0' }
    });

    console.log(`🚀 GraphQL Gateway running at ${url}`);
}

startGraphQL();
