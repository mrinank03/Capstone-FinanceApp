// MongoDB Replica Set Initialization Script
// This script is executed when MongoDB container starts

// Wait for MongoDB to be ready
try {
    rs.status();
} catch (err) {
    // Initialize replica set with localhost (since we access port from host)
    rs.initiate({
        _id: 'rs0',
        members: [
            { _id: 0, host: 'localhost:27017' }
        ]
    });
}
