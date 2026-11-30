    require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const { MongoClient } = require("mongodb");

const app = express();

// Logger middleware
app.use(function(request, response, next) {
    console.log(request.method + " " + request.originalUrl);
    next();
});

// CORS middleware
app.use(cors());

// JSON middleware
app.use(express.json());

// Static file middleware
app.use("/images", express.static(
    path.join(__dirname, "staticFiles")
));

// Missing image error handling
app.use("/images", function(request, response) {
    response.status(404).send("Image not found");
});

const PORT = process.env.PORT || 3001;

const client = new MongoClient(process.env.MONGODB_URI);

let db;

// Home route
app.get("/", (req, res) => {
    res.send("AfterSchool API is running");
});

// GET all lessons
app.get("/lessons", async (req, res) => {
    try {
        const lessons = await db.collection("lesson")
            .find({})
            .toArray();

        res.json(lessons);

    } catch (error) {
        console.error("Failed to retrieve lessons:", error.message);

        res.status(500).json({
            message: "Failed to retrieve lessons"
        });
    }
});

// Connect to MongoDB and start server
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