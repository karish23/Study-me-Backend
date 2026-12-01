    require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { MongoClient, ObjectId } = require("mongodb");

const app = express();

const PORT = process.env.PORT || 300;

const client = new MongoClient(process.env.MONGODB_URI);

let db;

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

// Handle missing images
app.use("/images", function(request, response) {
    response.status(404).send("Image not found");
});

// Home route
app.get("/", (req, res) => {
    res.send("AfterSchool API is running");
});

// ==========================================
// GET ROUTE - RETRIEVE ALL LESSONS
// ==========================================

app.get("/lessons", async (req, res) => {
    try {
        const lessons = await db.collection("lesson")
            .find({})
            .toArray();

        res.status(200).json(lessons);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to retrieve lessons"
        });
    }
});

// ==========================================
// POST ROUTE - SAVE AN ORDER
// ==========================================

app.post("/orders", async (req, res) => {
    try {
        const { name, phone, lessons } = req.body || {};

        // Validate customer details
        if (
            typeof name !== "string" ||
            name.trim() === "" ||
            typeof phone !== "string" ||
            !/^[0-9]+$/.test(phone) ||
            !Array.isArray(lessons) ||
            lessons.length === 0
        ) {
            return res.status(400).json({
                message: "Invalid order details"
            });
        }

        // Validate lesson IDs and quantities
        for (const lesson of lessons) {
            if (
                !lesson ||
                typeof lesson.lessonId !== "string" ||
                !ObjectId.isValid(lesson.lessonId) ||
                !Number.isInteger(lesson.spaces) ||
                lesson.spaces <= 0
            ) {
                return res.status(400).json({
                    message: "Invalid lesson details"
                });
            }
        }

        // Prepare order document
        const order = {
            name: name.trim(),
            phone: phone,

            lessons: lessons.map(lesson => ({
                lessonId: lesson.lessonId,
                spaces: lesson.spaces
            }))
        };

        // Save order in MongoDB
        const result = await db.collection("order")
            .insertOne(order);

        res.status(201).json({
            message: "Order saved successfully",
            orderId: result.insertedId
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to save order"
        });
    }
});

// ==========================================
// PUT ROUTE - UPDATE A LESSON
// ==========================================

app.put("/lessons/:id", async (req, res) => {
    try {

        console.log("PUT route reached");

        const id = req.params.id;

        // Validate MongoDB lesson ID
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid lesson ID"
            });
        }

        const updates = req.body;

        // Allowed update fields
        const allowedFields = [
            "topic",
            "location",
            "price",
            "space",
            "icon"
        ];

        // Check that updates have been provided
        if (
            !updates ||
            typeof updates !== "object" ||
            Array.isArray(updates) ||
            Object.keys(updates).length === 0
        ) {
            return res.status(400).json({
                message: "No valid updates provided"
            });
        }

        // Validate each field
        for (const field of Object.keys(updates)) {

            if (!allowedFields.includes(field)) {
                return res.status(400).json({
                    message: "Invalid field: " + field
                });
            }

            const value = updates[field];

            if (field === "space") {

                if (!Number.isInteger(value) || value < 0) {
                    return res.status(400).json({
                        message: "Invalid number of spaces"
                    });
                }

            } else if (field === "price") {

                if (!Number.isFinite(value) || value < 0) {
                    return res.status(400).json({
                        message: "Invalid price"
                    });
                }

            } else {

                if (
                    typeof value !== "string" ||
                    value.trim() === ""
                ) {
                    return res.status(400).json({
                        message: "Invalid value for " + field
                    });
                }
            }
        }

        // Update lesson in MongoDB
        const result = await db.collection("lesson")
            .updateOne(
                { _id: new ObjectId(id) },
                { $set: updates }
            );

        // Check whether the lesson exists
        if (result.matchedCount === 0) {
            return res.status(404).json({
                message: "Lesson not found"
            });
        }

        res.status(200).json({
            message: "Lesson updated successfully"
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to update lesson"
        });
    }
});

// ==========================================
// CHALLENGE 1 - BACK-END SEARCH FUNCTIONALITY
// ==========================================

app.get("/search", async (req, res) => {
    try {

        // Retrieve search text from the URL
        const query = String(req.query.q || "")
            .trim()
            .toLowerCase();

        // Retrieve lessons from MongoDB
        const lessons = await db.collection("lesson")
            .find({})
            .toArray();

        // Search across all four required fields
        const results = lessons.filter(lesson => {

            return (
                String(lesson.topic)
                    .toLowerCase()
                    .includes(query) ||

                String(lesson.location)
                    .toLowerCase()
                    .includes(query) ||

                String(lesson.price)
                    .includes(query) ||

                String(lesson.space)
                    .includes(query)
            );
        });

        // Return matching lessons
        res.status(200).json(results);

    } catch (error) {

        console.error("Search error:", error);

        res.status(500).json({
            message: "Failed to search lessons"
        });
    }
});

// ==========================================
// CHALLENGE 2 - TEACHERS FUNCTIONALITY
// ==========================================

// GET route - Retrieve all teachers
app.get("/teachers", async (req, res) => {
    try {

        const teachers = await db.collection("teacher")
            .find({})
            .toArray();

        res.status(200).json(teachers);

    } catch (error) {

        console.error("Teacher retrieval error:", error);

        res.status(500).json({
            message: "Failed to retrieve teachers"
        });
    }
});

// GET route - Retrieve lessons taught by a teacher
app.get("/teachers/:id/lessons", async (req, res) => {
    try {

        const id = req.params.id;

        // Validate teacher ID
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid teacher ID"
            });
        }

        // Find the selected teacher
        const teacher = await db.collection("teacher")
            .findOne({
                _id: new ObjectId(id)
            });

        // Check whether the teacher exists
        if (!teacher) {
            return res.status(404).json({
                message: "Teacher not found"
            });
        }

        // Validate the stored lesson ID array
        if (
            !Array.isArray(teacher.lessonIDs) ||
            !teacher.lessonIDs.every(
                lessonId => ObjectId.isValid(lessonId)
            )
        ) {
            return res.status(500).json({
                message: "Invalid stored teacher lesson IDs"
            });
        }

        // Convert lesson IDs into MongoDB ObjectIds
        const lessonIds = teacher.lessonIDs.map(
            lessonId => new ObjectId(lessonId)
        );

        // Retrieve lessons taught by the teacher
        const lessons = await db.collection("lesson")
            .find({
                _id: { $in: lessonIds }
            })
            .toArray();

        res.status(200).json(lessons);

    } catch (error) {

        console.error("Teacher lessons error:", error);

        res.status(500).json({
            message: "Failed to retrieve teacher lessons"
        });
    }
});

// ==========================================
// CONNECT TO MONGODB AND START SERVER
// ==========================================

async function startServer() {
    try {

        await client.connect();

        db = client.db(process.env.DB_NAME);

        await db.command({ ping: 1 });

        console.log("Connected to MongoDB successfully!");
        console.log("Database: " + process.env.DB_NAME);

        const server = http.createServer(app);

        // Handle server startup errors
        server.on("error", async (error) => {

            console.error(
                "Server startup failed:",
                error.message
            );

            await client.close();

            process.exitCode = 1;
        });

        // Start Express server
        server.listen(PORT, () => {

            console.log("Server running on port " + PORT);

            console.log("Server PID: " + process.pid);

            console.log("Server file: " + __filename);

            console.log(
                "Updated server with GET, POST, PUT, SEARCH and TEACHERS routes"
            );
        });

    } catch (error) {

        console.error("Connection failed:", error.message);

        await client.close();

        process.exitCode = 1;
    }
}

startServer();