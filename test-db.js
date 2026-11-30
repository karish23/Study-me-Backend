    require("dotenv").config();

const { MongoClient } = require("mongodb");

const client = new MongoClient(process.env.MONGODB_URI);

async function connectDB() {
    try {
        await client.connect();

        const db = client.db(process.env.DB_NAME);

        console.log("Connected to MongoDB successfully!");
        console.log("Database:", db.databaseName);

        const lessons = await db
            .collection("lesson")
            .find({})
            .toArray();

        console.log("Total lessons:", lessons.length);

        console.table(lessons);

    } catch (error) {
        console.error("MongoDB connection failed:", error.message);

    } finally {
        await client.close();
    }
}

connectDB();