import express from "express";
import { routes } from "./routes.js";

const app = express();
if (process.env.VERCEL === "1") app.set("trust proxy", 1);
app.use("/api", routes);

export default app;
