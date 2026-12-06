import nextEnv from "@next/env";
import { MongoClient } from "mongodb";

nextEnv.loadEnvConfig(process.cwd());

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run promote-admin -- <email>");
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not configured.");
const databaseName = process.env.MONGODB_DB;
const client = new MongoClient(uri);

try {
  await client.connect();
  const db = databaseName ? client.db(databaseName) : client.db();
  const user = await db.collection("users").findOneAndUpdate(
    { email },
    { $set: { role: "admin" } },
    { returnDocument: "after", projection: { password: 0 } },
  );

  if (!user) {
    console.error(`No account found for ${email}.`);
    process.exitCode = 1;
  } else {
    console.log(
      JSON.stringify(
        { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
        null,
        2,
      ),
    );
  }
} finally {
  await client.close();
}
