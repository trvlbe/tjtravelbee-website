/* ============================================================
   FABLE RADIO — radio.js
   Streams audio (MP3/WAV) straight from a public Google Drive
   folder. Two ways to go live:

   1) RECOMMENDED — add a free Google API key below (CONFIG.apiKey).
      The player will list every audio file in the folder
      automatically, so new uploads appear with no code changes.
      Get a key: console.cloud.google.com → Credentials → API key,
      then enable the "Google Drive API". Restrict the key to your
      site's domain + Drive API (read-only scope is inherent for
      public files).

   2) FALLBACK — paste tracks into CONFIG.manualTracks as
      { name: "Song Title", id: "DRIVE_FILE_ID" } entries.
      File ID comes from each file's share link.

   The Drive folder must be shared as "Anyone with the link".
   ============================================================ */

(function () {
  "use strict";

  var CONFIG = {
    folderId: "1O5YAfELGcxkdQNYWmGMEEMlsdillzaQa",
    apiKey: "AIzaSyCw_eOkmvqqxpRfgy2UMXYtEFzaS_rQPns", // EDIT (optional): paste a Google API key to auto-sync new uploads
    // Snapshot of the folder as of build time — station works with no API key.
    // With an apiKey set, this list is ignored and the folder is read live.
    manualTracks: [
      { name: "Another Number One (rough)", id: "1gNHle9EkS4iPRdd27KBdfN6ZDOD8yahI" },
      { name: "Another Number One (tracking)", id: "186uRf1TYw8CQJx7CrF_La7-krIZQv2XV" },
      { name: "Big Bamboo (Larry demo)", id: "1ciEdz7Pbwztly4ykKAamIfYcZYWv3g57" },
      { name: "Blue Ravel (rough)", id: "151-3z1pbrKAfokAx38C5jdgej1z-nhYm" },
      { name: "Dollar Becomes A Dime (rough)", id: "1ZvSgoYQcixD2OzRFAkRLSlWUHdmMrM-X" },
      { name: "Donna Toledo (concept)", id: "1Qx1CUthsgQ8KGl6yGd2qleP9FmOPA-hD" },
      { name: "Donna Toledo (rough parts)", id: "14MMayQ7K_JLqcWvIZsdylSUCzUNvJcUb" },
      { name: "Donna Toledo (for Ted 2)", id: "12_Qs5XaVcFEw6OQ2AD33cCJtArM9fuJz" },
      { name: "Donna Toledo (rough)", id: "1d_JM8nB4cbXDk0eS0EDtQg9HHAbCnoXp" },
      { name: "Electric Garden (rough)", id: "1i6wlkqnGysoAJ6UwctafDPVSSEmfFOu1" },
      { name: "Fools Game (w/ bass)", id: "1_R7CW1fUco26yNJFPDlGE5Mky0-MH4Hb" },
      { name: "Highway Jam (rough)", id: "1EnTms3UnynHNnbaUwCqjerZbUf4tQbeD" },
      { name: "Limousine (w/ bass)", id: "1a3gT5zdgbeLhumBtB-MTenWZQTDRVpDf" },
      { name: "One Liter A Day (rough)", id: "1f1opfdEtc-oFcW6Fg_v7-dt-qsHQQuNm" },
      { name: "One More Trip Around The Sun (Larry demo)", id: "1A1cBWG-8ViF-oFr-dGZa5xrkYK0ZIxQd" },
      { name: "Pine Grove Cemetery (rough)", id: "109tCChVPN2mkAYn6p9VAlojfW9wEZ_bO" },
      { name: "Presence Tune (rough)", id: "1zBpf1nruegHwy2wMD5AFrlNcr7JAAyrX" },
      { name: "Randy (rough)", id: "1zoXFKALonqxrmdjHfAfuOLqKy3CgKBJn" },
      { name: "Spirit Of Rock N Roll (rough)", id: "1JIkq4_nq1ppxBJw69obinNFpx2yMGOZa" },
      { name: "Sunday Night (rough)", id: "1cla4um2IFjFun-FW8-GjgZGOTxKVRnuP" },
      { name: "Sweet and Lazy (rough)", id: "1pzQqt27enzaE6O6y_bXaBNUHv4lSQYpw" },
      { name: "The Sound (rough)", id: "1j8vxZ2dbmYct0c4tnZDKQHPW0ytKUwRi" },
      { name: "Think About Us (concept)", id: "1MTi_08b_v3HyI2s2lUyoOXbu5cZM9mi_" },
      { name: "Think About Us (w/ bass)", id: "1wNLYqGRBxxAnN-emlnAeeaGtaju29YiY" },
      { name: "Video Star (concept)", id: "17bHpmWcTLQfy37U3J0YNNv6hvLCEYGLK" },
      { name: "Video Star (rough)", id: "17dpgEGWKexvlNY8oI73syue3g4LV6ceL" }
    ]
  };

  var AUDIO_EXT = /\.(mp3|wav|m4a|ogg|flac|aac)$/i;

  /* ---------- elements ---------- */
  var audio = new Audio();
  // "auto" matters: Drive's API endpoint is slow to first byte (~5-10s) and
  // Chrome won't buffer enough to start under stingier preload modes.
  audio.preload = "auto";
  // CORS note: googleapis.com (API-key path) sends CORS headers, enabling the
  // real WebAudio visualizer. The keyless uc?export=download path does NOT —
  // setting crossOrigin there would break playback entirely, so we only set
  // it when an API key is configured.
  if (CONFIG.apiKey) audio.crossOrigin = "anonymous";

  var els = {
    onAir: document.getElementById("onAir"),
    trackCount: document.getElementById("trackCount"),
    title: document.getElementById("nowPlayingTitle"),
    play: document.getElementById("btnPlay"),
    prev: document.getElementById("btnPrev"),
    next: document.getElementById("btnNext"),
    shuffle: document.getElementById("btnShuffle"),
    seek: document.getElementById("seekBar"),
    vol: document.getElementById("volBar"),
    timeCur: document.getElementById("timeCur"),
    timeDur: document.getElementById("timeDur"),
    playlist: document.getElementById("playlist"),
    offline: document.getElementById("radioOffline"),
    viz: document.getElementById("vizCanvas"),
    dock: document.getElementById("radioDock"),
    dockPlay: document.getElementById("dockPlay"),
    dockNext: document.getElementById("dockNext"),
    dockTitle: document.getElementById("dockTitle"),
    heroListen: document.getElementById("heroListenBtn")
  };

  var tracks = [];
  var current = -1;
  var shuffle = false;
  var started = false;

  /* ---------- helpers ---------- */
  function cleanName(name) {
    return name.replace(AUDIO_EXT, "").replace(/[_-]+/g, " ").trim();
  }

  function fmtTime(s) {
    if (!isFinite(s)) return "0:00";
    var m = Math.floor(s / 60);
    var sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }

  function streamUrl(t) {
    if (CONFIG.apiKey) {
      return "https://www.googleapis.com/drive/v3/files/" + t.id +
             "?alt=media&key=" + CONFIG.apiKey;
    }
    // Keyless best-effort. NOTE: Google frequently gates this endpoint behind
    // an HTML confirm page, so playback may never start without an API key —
    // the watchdog below surfaces a setup hint if that happens.
    return "https://drive.usercontent.google.com/download?id=" + t.id + "&export=download&confirm=t";
  }

  /* ---------- playback watchdog ---------- */
  var watchdog = null;
  function armWatchdog() {
    clearTimeout(watchdog);
    if (CONFIG.apiKey) return; // keyed path is reliable
    watchdog = setTimeout(function () {
      if (audio.readyState === 0) {
        audio.pause();
        started = false;
        setTitles("—");
        updateUI();
        stationOffline("Google Drive is blocking direct streams. Add a free Google API key in radio.js (CONFIG.apiKey) to bring the station online — takes ~2 minutes, see README.");
        if (els.offline) els.offline.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 12000);
  }
  audio.addEventListener("canplay", function () { clearTimeout(watchdog); });

  /* ---------- load track list ---------- */
  function loadTracks() {
    if (CONFIG.apiKey) {
      var url = "https://www.googleapis.com/drive/v3/files" +
        "?q=" + encodeURIComponent("'" + CONFIG.folderId + "' in parents and trashed=false") +
        "&fields=" + encodeURIComponent("files(id,name,mimeType)") +
        "&pageSize=1000&orderBy=name&key=" + CONFIG.apiKey;
      fetch(url)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          var files = (data.files || []).filter(function (f) {
            return (f.mimeType && f.mimeType.indexOf("audio/") === 0) || AUDIO_EXT.test(f.name);
          });
          if (files.length) {
            tracks = files.map(function (f) { return { name: cleanName(f.name), id: f.id }; });
            stationOnline();
          } else {
            stationOffline("No audio files found in the folder.");
          }
        })
        .catch(function () {
          if (location.protocol === "file:") {
            stationOffline("Open the site through a local server, not by double-clicking the file. " +
              "Browsers send a 'null' origin from file:// and Google rejects it. " +
              "Double-click start-local.bat, then use http://localhost:8000");
          } else {
            stationOffline("Could not reach Google Drive — check the API key and its referrer restrictions.");
          }
        });
    } else if (CONFIG.manualTracks.length) {
      tracks = CONFIG.manualTracks.map(function (t) { return { name: cleanName(t.name), id: t.id }; });
      stationOnline();
    } else {
      stationOffline();
    }
  }

  function stationOnline() {
    if (els.offline) els.offline.style.display = "none";
    if (els.trackCount) els.trackCount.textContent = tracks.length + " tracks in rotation";
    renderPlaylist();
  }

  function stationOffline(msg) {
    if (els.offline) {
      els.offline.style.display = "block";
      if (msg) {
        var p = els.offline.querySelector(".muted");
        if (p) p.textContent = msg;
      }
    }
  }

  /* ---------- playlist UI ---------- */
  function renderPlaylist() {
    if (!els.playlist) return;
    els.playlist.innerHTML = "";
    tracks.forEach(function (t, idx) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pl-track";
      btn.innerHTML = '<span class="pl-num mono">' + String(idx + 1).padStart(2, "0") + '</span>' +
                      '<span class="pl-name"></span><span class="pl-eq" aria-hidden="true"><i></i><i></i><i></i></span>';
      btn.querySelector(".pl-name").textContent = t.name;
      btn.addEventListener("click", function () { playIndex(idx); });
      li.appendChild(btn);
      els.playlist.appendChild(li);
    });
  }

  function markActive() {
    if (!els.playlist) return;
    els.playlist.querySelectorAll(".pl-track").forEach(function (b, idx) {
      b.classList.toggle("playing", idx === current && !audio.paused);
      b.classList.toggle("current", idx === current);
    });
  }

  /* ---------- playback ---------- */
  function playIndex(idx) {
    if (!tracks.length) return;
    current = ((idx % tracks.length) + tracks.length) % tracks.length;
    var t = tracks[current];
    audio.src = streamUrl(t);
    audio.play().catch(function () {});
    setTitles(t.name);
    started = true;
    armWatchdog();
    updateUI();
  }

  function togglePlay() {
    if (!started) { playIndex(0); return; }
    if (audio.paused) { audio.play().catch(function () {}); } else { audio.pause(); }
  }

  function nextTrack(auto) {
    if (!tracks.length) return;
    if (shuffle && tracks.length > 1) {
      var n;
      do { n = Math.floor(Math.random() * tracks.length); } while (n === current);
      playIndex(n);
    } else {
      playIndex(current + 1);
    }
  }

  function prevTrack() {
    if (audio.currentTime > 4) { audio.currentTime = 0; return; }
    playIndex(current - 1);
  }

  function setTitles(name) {
    if (els.title) els.title.textContent = name;
    if (els.dockTitle) els.dockTitle.textContent = name;
  }

  function updateUI() {
    var playing = started && !audio.paused;
    var buffering = playing && audio.readyState < 3;
    var icon = playing ? "❚❚" : "▶";
    if (els.play) els.play.textContent = icon;
    if (els.dockPlay) els.dockPlay.textContent = icon;
    if (els.onAir) {
      els.onAir.classList.toggle("live", playing);
      els.onAir.innerHTML = '<span class="onair-dot"></span>' +
        (buffering ? "TUNING…" : (playing ? "ON AIR" : (started ? "PAUSED" : "OFF AIR")));
    }
    if (els.dock) els.dock.classList.toggle("visible", started);
    markActive();
  }

  /* ---------- audio events ---------- */
  audio.addEventListener("play", updateUI);
  audio.addEventListener("playing", updateUI);
  audio.addEventListener("waiting", updateUI);
  audio.addEventListener("canplay", updateUI);
  audio.addEventListener("pause", updateUI);
  audio.addEventListener("ended", function () { nextTrack(true); });
  audio.addEventListener("error", function () {
    // Skip unplayable tracks (e.g. oversized files behind Drive's confirm page)
    if (started && tracks.length > 1) nextTrack(true);
  });
  audio.addEventListener("timeupdate", function () {
    if (els.timeCur) els.timeCur.textContent = fmtTime(audio.currentTime);
    if (els.timeDur) els.timeDur.textContent = fmtTime(audio.duration);
    if (els.seek && isFinite(audio.duration) && audio.duration > 0) {
      els.seek.value = (audio.currentTime / audio.duration) * 100;
    }
  });

  /* ---------- control wiring ---------- */
  if (els.play) els.play.addEventListener("click", togglePlay);
  if (els.dockPlay) els.dockPlay.addEventListener("click", togglePlay);
  if (els.prev) els.prev.addEventListener("click", prevTrack);
  if (els.next) els.next.addEventListener("click", function () { nextTrack(false); });
  if (els.dockNext) els.dockNext.addEventListener("click", function () { nextTrack(false); });
  if (els.shuffle) els.shuffle.addEventListener("click", function () {
    shuffle = !shuffle;
    els.shuffle.classList.toggle("active", shuffle);
    els.shuffle.setAttribute("aria-pressed", String(shuffle));
  });
  if (els.seek) els.seek.addEventListener("input", function () {
    if (isFinite(audio.duration)) audio.currentTime = (els.seek.value / 100) * audio.duration;
  });
  if (els.vol) els.vol.addEventListener("input", function () { audio.volume = parseFloat(els.vol.value); });
  audio.volume = els.vol ? parseFloat(els.vol.value) : 0.9;

  if (els.heroListen) els.heroListen.addEventListener("click", function () {
    var target = document.getElementById("p2") || document.getElementById("radio");
    if (target) target.scrollIntoView({ behavior: "smooth" });
    if (!started && tracks.length) playIndex(0);
    else if (audio.paused && started) audio.play().catch(function () {});
  });

  // Buttons anywhere on the page can cue a specific song by name:
  // <button data-play-track="Think About Us (w/ bass)">
  document.querySelectorAll("[data-play-track]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var want = (btn.getAttribute("data-play-track") || "").toLowerCase();
      var idx = -1;
      for (var i = 0; i < tracks.length; i++) {
        if (tracks[i].name.toLowerCase().indexOf(want) !== -1) { idx = i; break; }
      }
      if (idx === -1) {
        // fall back to a loose match on the first word group
        var loose = want.split("(")[0].trim();
        for (var j = 0; j < tracks.length; j++) {
          if (tracks[j].name.toLowerCase().indexOf(loose) !== -1) { idx = j; break; }
        }
      }
      if (idx !== -1) {
        playIndex(idx);
        var t = document.getElementById("p2");
        if (t) t.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  // Let the theme switcher recolor the visualizer immediately.
  window.__fableRadioRefresh = function () { /* viz reads CSS vars each frame */ };

  /* ---------- visualizer ---------- */
  // Tries the real WebAudio analyser first (needs CORS — works with the
  // API-key streaming path). Falls back to a synthetic animation.
  var viz = els.viz;
  if (viz) {
    var vctx = viz.getContext("2d");
    var analyser = null, freq = null, audioCtx = null, wired = false;

    function wireAnalyser() {
      if (wired) return;
      wired = true;
      // Without CORS (no API key) the analyser only reads silence — skip it
      // and let the synthetic wave animate instead.
      if (!CONFIG.apiKey) return;
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        var src = audioCtx.createMediaElementSource(audio);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        analyser.connect(audioCtx.destination);
        freq = new Uint8Array(analyser.frequencyBinCount);
      } catch (e) { analyser = null; }
    }

    audio.addEventListener("play", function () {
      wireAnalyser();
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    });

    function accentColor() {
      return getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#66fcf1";
    }

    function sizeViz() {
      viz.width = viz.clientWidth * 2;
      viz.height = viz.clientHeight * 2;
    }
    window.addEventListener("resize", sizeViz);
    sizeViz();

    var phase = 0;
    (function drawViz() {
      requestAnimationFrame(drawViz);
      var W = viz.width, H = viz.height;
      vctx.clearRect(0, 0, W, H);
      var bars = 48;
      var bw = W / bars;
      var playing = started && !audio.paused;
      vctx.fillStyle = accentColor();
      var gotData = false;
      if (analyser && playing) {
        analyser.getByteFrequencyData(freq);
        for (var i = 0; i < freq.length; i++) { if (freq[i] > 0) { gotData = true; break; } }
      }
      phase += playing ? 0.06 : 0.008;
      for (var b = 0; b < bars; b++) {
        var v;
        if (gotData) {
          v = freq[Math.floor(b * freq.length / bars)] / 255;
        } else {
          // synthetic idle/fallback wave
          v = playing
            ? 0.25 + 0.55 * Math.abs(Math.sin(phase + b * 0.45) * Math.sin(phase * 0.7 + b * 0.13))
            : 0.05 + 0.04 * Math.sin(phase + b * 0.5);
        }
        var bh = Math.max(2, v * H * 0.9);
        vctx.globalAlpha = 0.35 + v * 0.65;
        vctx.fillRect(b * bw + bw * 0.18, H - bh, bw * 0.64, bh);
      }
      vctx.globalAlpha = 1;
    })();
  }

  /* ---------- go ---------- */
  loadTracks();
})();
