import React from "react";
import ReactDOM from "react-dom/client";
import "./pdfWorkerSetup.js";
import "./utils/pluginSystem.js";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
