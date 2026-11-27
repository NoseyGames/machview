// Provider messages are interpreted only after the active frame's source and origin match.
// CineSrc events: https://cinesrc.st/docs#events
function machviewPlayerSignal(provider, input) {
  let data = input;
  if (typeof data === "string") {
    if (data.length > 16384) return null;
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  if (provider === "cinesrc" && data.type === "cinesrc:error") return "failed";
  if (provider === "cinesrc" && data.type === "cinesrc:play") return "playing";
  if (provider === "cinesrc" && data.type === "cinesrc:timeupdate" && Number(data.currentTime) > 0) return "playing";
  // Other embeds can opt into explicit, common player-event envelopes. Silence,
  // buffering, autoplay rejection, and generic page messages are not failures.
  const envelope = data.type === "PLAYER_EVENT" || data.type === "player_event";
  const payload = envelope ? data.data : data;
  if (!payload || typeof payload !== "object") return null;
  const event = payload.event ?? payload.type;
  if (["error", "player:error", "playback_error", "video_not_found", "not_found", "unavailable", "source_error", "media_error"].includes(event)) return "failed";
  if (["play", "playing", "player:play"].includes(event)) return "playing";
  return null;
}

function machviewNextServer(servers, current, failed) {
  const index = servers.findIndex(server => server.id === current);
  if (index < 0) return null;
  return servers.slice(index + 1).find(server => !failed.has(server.id)) ?? null;
}

function machviewPlayerSources({servers, selected, choose, active, fallback}) {
  const primary=servers.filter(item=>!item.backup), backups=servers.filter(item=>item.backup);
  const button=item=>m.jsx("button",{type:"button",className:"mv-server-button","aria-pressed":selected===item.id,onClick:()=>choose(item.id),children:item.name},item.id);
  return m.jsxs("div",{className:"mv-player-source-controls",children:[
    m.jsxs("div",{className:"mv-player-status",children:[m.jsx("p",{role:"status","aria-live":"polite",children:fallback.text}),active&&m.jsx("button",{type:"button",onClick:fallback.exhausted?fallback.retry:fallback.next,children:fallback.exhausted?"Try again":"Try next server"})]}),
    m.jsx("div",{className:"mv-player-primary",children:primary.map(button)}),
    backups.length>0&&m.jsxs("details",{className:"mv-player-backups",open:backups.some(item=>item.id===selected),children:[m.jsx("summary",{children:`Backup sources (${backups.length})`}),m.jsx("div",{className:"mv-player-backup-buttons",children:backups.map(button)})]})
  ]});
}

function machviewUsePlayerFallback({ servers, server, selectServer, active, source, sessionKey, attempt, setLoading }) {
  const frameRef = E.useRef(null);
  const failures = E.useRef({ sessionKey, ids: new Set() });
  const attemptRef = E.useRef(null);
  const [notice, setNotice] = E.useState(null);
  if (failures.current.sessionKey !== sessionKey) failures.current = { sessionKey, ids: new Set() };
  const attemptKey = JSON.stringify([sessionKey, server, attempt, source, active]);
  if (attemptRef.current?.key !== attemptKey) attemptRef.current = { key: attemptKey, failed: false };
  const currentAttempt = attemptRef.current;
  const label = servers.find(item => item.id === server)?.name ?? "Selected server";
  const fail = (reason = "error") => {
    if (!active || attemptRef.current !== currentAttempt || currentAttempt.failed) return;
    currentAttempt.failed = true;
    failures.current.ids.add(server);
    const next = machviewNextServer(servers, server, failures.current.ids);
    if (next) {
      setNotice({ sessionKey, text: reason === "manual" ? `Trying ${next.name}.` : `${label} couldn’t play this title. Trying ${next.name}.`, exhausted: false });
      setLoading(true);
      selectServer(next.id);
    } else {
      setLoading(false);
      setNotice({ sessionKey, text: "No more servers to try. Choose another server or try again.", exhausted: true });
    }
  };
  E.useEffect(() => {
    if (!active || !source) return;
    let origin;
    try { origin = new URL(source).origin; } catch { return; }
    const message = event => {
      const frame = frameRef.current;
      if (!frame || event.source !== frame.contentWindow || event.origin !== origin || frame.getAttribute("src") !== source) return;
      if (attemptRef.current !== currentAttempt || currentAttempt.failed) return;
      const signal = machviewPlayerSignal(server, event.data);
      if (signal === "failed") fail();
      if (signal === "playing") {
        setLoading(false);
        setNotice({ sessionKey, text: `Playing on ${label}`, exhausted: false });
      }
    };
    window.addEventListener("message", message);
    return () => window.removeEventListener("message", message);
  }, [server, active, source, sessionKey, attempt, selectServer, setLoading]);
  const choose = id => {
    if (!servers.some(item => item.id === id)) return;
    currentAttempt.failed = true;
    failures.current.ids.delete(id);
    setNotice(null);
    setLoading(active);
    selectServer(id);
  };
  const onLoad = event => {
    if (active && attemptRef.current === currentAttempt && event.currentTarget === frameRef.current && event.currentTarget.getAttribute("src") === source) setLoading(false);
  };
  const onError = event => {
    if (attemptRef.current === currentAttempt && event.currentTarget === frameRef.current && event.currentTarget.getAttribute("src") === source) fail();
  };
  const visibleNotice = notice?.sessionKey === sessionKey ? notice : null;
  return {
    frameRef, onLoad, onError, choose,
    next: () => fail("manual"),
    retry: () => { failures.current.ids.clear(); choose(servers[0].id); },
    text: visibleNotice?.text ?? (active ? `${label} selected` : "Starts with Server 1. Advances when a server reports a playback error."),
    exhausted: visibleNotice?.exhausted ?? false
  };
}
