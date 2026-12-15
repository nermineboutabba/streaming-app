const kafka = require('./kafkaClient');
const { Partitioners } = require('kafkajs');
const producer = kafka.producer({
    createPartitioner: Partitioners.LegacyPartitioner
});

let producerConnected = false;

async function connectProducer() {
    await producer.connect();
    producerConnected = true;
    console.log('Kafka Producer Connected');
}

async function sendVideoUploadedEvent(video) {
    try {
        if (!producerConnected) {
            await connectProducer();
        }
        await producer.send({
            topic: 'video.uploaded',
            messages: [
                { value: JSON.stringify(video) }
            ]
        });
        console.log('video.uploaded event sent');
    } catch (err) {
        console.error('⚠️ Failed to send video.uploaded event:', err.message);
    }
}

module.exports = {
    connectProducer,
    sendVideoUploadedEvent
};