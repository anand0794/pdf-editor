import { Users, Wifi, WifiOff, Link } from "lucide-react";
import { useState } from "react";

export default function CollabBar({ enabled, onToggle, peers, myInfo, roomId }) {
  const [copied, setCopied] = useState(false);

  const copyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onToggle}
        className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] transition-colors ${
          enabled
            ? "bg-green-600/20 text-green-400"
            : "theme-text-muted hover:theme-surface-2 hover:theme-text"
        }`}
        title={enabled ? "Disconnect" : "Start collaboration"}
      >
        {enabled ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
        {enabled ? "Live" : "Collab"}
      </button>

      {enabled && (
        <>
          <div className="flex -space-x-1">
            {myInfo && (
              <div
                className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white ring-2 ring-gray-900"
                style={{ backgroundColor: myInfo.color }}
                title={`${myInfo.name} (you)`}
              >
                {myInfo.name.charAt(myInfo.name.length - 1)}
              </div>
            )}
            {peers.map((p) => (
              <div
                key={p.id}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white ring-2 ring-gray-900"
                style={{ backgroundColor: p.color }}
                title={p.name}
              >
                {p.name.charAt(p.name.length - 1)}
              </div>
            ))}
          </div>

          <button
            onClick={copyLink}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] theme-text-2 hover:theme-surface-2"
            title="Copy invite link"
          >
            <Link className="h-3 w-3" />
            {copied ? "Copied!" : "Invite"}
          </button>

          <span className="text-[10px] theme-text-muted">
            <Users className="mr-0.5 inline h-3 w-3" />
            {(peers.length || 0) + 1}
          </span>
        </>
      )}
    </div>
  );
}
