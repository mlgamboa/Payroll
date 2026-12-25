import express from "express";
import { routes } from "./routes.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use("/api", routes);

app.listen(port, () => {
  console.log(`Payroll API listening on port ${port}`);
});
