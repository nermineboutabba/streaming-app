const { Kafka } = require('kafkajs');

const brokers = (process.env.KAFKA_BROKER || 'localhost:9092')
    .split(',')
    .map((b) => b.trim());

const kafka = new Kafka({
    clientId: 'video-service',
    brokers,
    retry: {
        initialRetryTime: 300,
        retries: 10
    }
});

module.exports = kafka;