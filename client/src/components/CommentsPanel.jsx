import { useState } from "react";
import { MessageCircle, Send, Check, X, Reply } from "lucide-react";

export default function CommentsPanel({ isOpen, onToggle, comments, onAddComment, onResolve, onReply, currentPage }) {
  const [newComment, setNewComment] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [replyText, setReplyText] = useState("");

  const pageComments = comments.filter((c) => c.page === currentPage);

  const handleAdd = () => {
    if (!newComment.trim()) return;
    onAddComment({ text: newComment, page: currentPage, x: 50, y: 50, timestamp: new Date().toLocaleTimeString(), resolved: false, replies: [] });
    setNewComment("");
  };

  const handleReply = (commentId) => {
    if (!replyText.trim()) return;
    onReply(commentId, { text: replyText, timestamp: new Date().toLocaleTimeString() });
    setReplyTo(null);
    setReplyText("");
  };

  if (!isOpen) {
    return (
      <button onClick={onToggle} className="absolute right-4 z-20 flex items-center gap-1.5 rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text shadow-lg theme-hover" style={{ bottom: 124 }}>
        <MessageCircle className="h-3.5 w-3.5" /> Comments ({comments.length})
      </button>
    );
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col border-l theme-border theme-surface">
      <div className="flex items-center justify-between border-b theme-border px-3 py-2">
        <span className="text-[11px] font-medium uppercase tracking-wider theme-text-muted">Comments — Page {currentPage}</span>
        <button onClick={onToggle} className="theme-text-muted hover:theme-text"><X className="h-3.5 w-3.5" /></button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {pageComments.length === 0 && <p className="px-2 py-4 text-[11px] theme-text-muted">No comments on this page.</p>}
        {pageComments.map((c) => (
          <div key={c.id} className={`rounded-lg border p-2 ${c.resolved ? "border-green-800/30 bg-green-900/10" : "theme-border theme-surface-2"}`}>
            <div className="flex items-start justify-between">
              <p className={`text-xs ${c.resolved ? "theme-text-muted line-through" : "theme-text"}`}>{c.text}</p>
              <div className="flex gap-0.5 shrink-0 ml-1">
                {!c.resolved && <button onClick={() => onResolve(c.id)} title="Resolve" className="rounded p-0.5 theme-text-muted hover:text-green-400"><Check className="h-3 w-3" /></button>}
                <button onClick={() => setReplyTo(replyTo === c.id ? null : c.id)} className="rounded p-0.5 theme-text-muted hover:text-blue-400"><Reply className="h-3 w-3" /></button>
              </div>
            </div>
            <span className="text-[9px] theme-text-muted">{c.timestamp}</span>
            {c.replies?.map((r, i) => (
              <div key={i} className="mt-1.5 ml-2 border-l-2 theme-border-strong pl-2">
                <p className="text-[11px] theme-text-2">{r.text}</p>
                <span className="text-[9px] theme-text-muted">{r.timestamp}</span>
              </div>
            ))}
            {replyTo === c.id && (
              <div className="mt-1.5 flex gap-1">
                <input value={replyText} onChange={(e) => setReplyText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleReply(c.id)}
                  placeholder="Reply..." className="flex-1 rounded theme-surface-2 px-2 py-1 text-[11px] theme-text outline-none" />
                <button onClick={() => handleReply(c.id)} className="rounded bg-blue-600 px-1.5 text-white"><Send className="h-3 w-3" /></button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="border-t theme-border p-2">
        <div className="flex gap-1">
          <input value={newComment} onChange={(e) => setNewComment(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="Add comment..." className="flex-1 rounded theme-surface-2 px-2 py-1.5 text-xs theme-text outline-none" />
          <button onClick={handleAdd} className="rounded bg-blue-600 px-2 py-1.5 text-white hover:bg-blue-500"><Send className="h-3 w-3" /></button>
        </div>
      </div>
    </aside>
  );
}
