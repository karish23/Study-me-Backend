    require("dotenv").config();

const express = require("express");
const { MongoClient } = require("mongodb");

const app = express();

const PORT = process.env.PORT || 3001;

const client = new MongoClient(process.env.MONGODB_URI);

let db;

app.get("/", (req, res) => {
    res.send("AfterSchool API is running");
});

async function startServer() {
    try {
        await client.connect();

        db = client.db(process.env.DB_NAME);

        await db.command({ ping: 1 });

        console.log("Connected to MongoDB successfully!");
        console.log("Database: " + process.env.DB_NAME);

        app.listen(PORT, () => {
            console.log("Server running on port " + PORT);
        });

    } catch (error) {
        console.error("Connection failed:", error.message);
        await client.close();
        process.exitCode = 1;
    }
}

startServer();