import express from "express";
import cors from "cors";
import { createServer } from "http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import pdfRoutes from "./routes/pdf.js";
import { setupCollaboration } from "./collaboration.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use("/api/pdf", pdfRoutes);

// Serve built client in production
const clientDist = join(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get("/{*path}", (req, res) => {
  if (!req.path.startsWith("/api")) {
    res.sendFile(join(clientDist, "index.html"));
  }
});

const server = createServer(app);
setupCollaboration(server);

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
