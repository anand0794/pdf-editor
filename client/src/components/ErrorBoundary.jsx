import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary caught:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-screen items-center justify-center theme-app p-8">
          <div className="max-w-xl rounded-xl border border-red-800 bg-red-950/50 p-6">
            <h2 className="text-lg font-bold text-red-400">Something crashed</h2>
            <pre className="mt-3 whitespace-pre-wrap text-sm text-red-300">
              {this.state.error.message}
            </pre>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap text-xs text-red-400/60">
              {this.state.error.stack}
            </pre>
            <button
              onClick={() => this.setState({ error: null })}
              className="mt-4 rounded bg-red-800 px-4 py-2 text-sm text-white hover:bg-red-700"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
