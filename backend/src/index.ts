import "dotenv/config";
import cors from "cors";
import express from "express";
import sitesRouter from "./routes/sites.js";

const app = express();
const port = Number(process.env.PORT) || 4000;
const origin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "stylesync" });
});

app.use("/api/sites", sitesRouter);

app.listen(port, () => {
  console.log(`StyleSync API http://localhost:${port}`);
});
