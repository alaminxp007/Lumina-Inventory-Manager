import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import path from "path";
import { fileURLToPath } from "url";
import router from "./routes";
import { logger } from "./lib/logger";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// Serve uploaded files (logos, etc.) under /api/uploads so Replit proxy routes it correctly
app.use("/api/uploads", express.static(path.join(__dirname, "../uploads")));

// Root health check — so visiting :8080/ in a browser returns something useful
app.get("/", (_req, res) => {
  res.json({ status: "ok", name: "ISP Inventory API", version: "1.0.0" });
});

// Global error handler — catches errors forwarded via next(err) and unhandled
// rejections that bubble up through Express 5-compatible async route wrapping.
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error({ err }, "Unhandled route error");
  const status: number =
    typeof err.status === "number" ? err.status :
    typeof err.statusCode === "number" ? err.statusCode : 500;
  if (!res.headersSent) {
    res.status(status).json({ error: err.message ?? "Internal server error" });
  }
});

export default app;
