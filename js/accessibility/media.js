(function (root) {
  "use strict";

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  function makeCloseButton(label) {
    var btn = el("button", "a11y-icon-btn");
    btn.type = "button";
    btn.setAttribute("aria-label", label);
    var span = el("span", "material-symbols-outlined", "close");
    span.setAttribute("aria-hidden", "true");
    btn.appendChild(span);
    return btn;
  }

  function matchesPage(pages, currentPage) {
    if (!Array.isArray(pages) || pages.length === 0) return true;
    for (var i = 0; i < pages.length; i++) {
      var p = String(pages[i] || "").trim().toLowerCase();
      if (p === "*" || p === currentPage) return true;
    }
    return false;
  }

  function createMediaManager(container, settingsApi, options) {
    var onAnnounce = (options && options.onAnnounce) || function () {};
    var getPageKey =
      (options && options.getPageKey) ||
      function () {
        return String((document.body && document.body.dataset && document.body.dataset.page) || "beranda")
          .trim()
          .toLowerCase();
      };

    // Dock non-modal untuk video penerjemah BISINDO terverifikasi
    var bisindoDock = el("aside", "a11y-media-dock");
    bisindoDock.id = "a11y-bisindo-dock";
    bisindoDock.setAttribute("role", "region");
    bisindoDock.setAttribute("aria-labelledby", "a11y-bisindo-title");
    bisindoDock.hidden = true;

    var bisindoHead = el("div", "a11y-media-dock__head");
    var bisindoTitle = el("h3", "a11y-media-dock__title", "Video Bahasa Isyarat (BISINDO)");
    bisindoTitle.id = "a11y-bisindo-title";
    var bisindoClose = makeCloseButton("Tutup pemutar video BISINDO");
    bisindoHead.appendChild(bisindoTitle);
    bisindoHead.appendChild(bisindoClose);
    var bisindoBody = el("div", "a11y-media-dock__body");
    bisindoDock.appendChild(bisindoHead);
    bisindoDock.appendChild(bisindoBody);
    container.appendChild(bisindoDock);

    // Dialog transkrip audio
    var transcriptBackdrop = el("div", "a11y-backdrop a11y-backdrop--modal");
    transcriptBackdrop.hidden = true;
    var transcriptDialog = el("div", "a11y-transcript-dialog");
    transcriptDialog.id = "a11y-transcript-dialog";
    transcriptDialog.setAttribute("role", "dialog");
    transcriptDialog.setAttribute("aria-modal", "true");
    transcriptDialog.setAttribute("aria-labelledby", "a11y-transcript-title");
    transcriptDialog.hidden = true;

    var trHead = el("div", "a11y-media-dock__head");
    var trTitle = el("h3", "a11y-media-dock__title", "Transkrip Audio");
    trTitle.id = "a11y-transcript-title";
    var trClose = makeCloseButton("Tutup dialog transkrip audio");
    trHead.appendChild(trTitle);
    trHead.appendChild(trClose);
    var trBody = el("div", "a11y-media-dock__body");
    transcriptDialog.appendChild(trHead);
    transcriptDialog.appendChild(trBody);
    container.appendChild(transcriptBackdrop);
    container.appendChild(transcriptDialog);

    var lastBisindoTrigger = null;
    var lastTranscriptTrigger = null;

    function getRegistry() {
      var reg = root.HIMPALUBI_A11Y_MEDIA;
      if (!reg || typeof reg !== "object") {
        return { bisindo: [], transcripts: [] };
      }
      return {
        bisindo: Array.isArray(reg.bisindo) ? reg.bisindo : [],
        transcripts: Array.isArray(reg.transcripts) ? reg.transcripts : [],
      };
    }

    function getVerifiedBisindo() {
      var pageKey = getPageKey();
      var list = getRegistry().bisindo;
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (!item || typeof item !== "object") continue;
        if (!matchesPage(item.pages, pageKey)) continue;
        var safeSrc = settingsApi.sanitizeMediaUrl(item.src);
        if (!safeSrc) continue;
        out.push({
          title: String(item.title || "Terjemahan BISINDO"),
          src: safeSrc,
          captionsSrc: item.captionsSrc ? settingsApi.sanitizeMediaUrl(item.captionsSrc) : null,
          captionsLang: String(item.captionsLang || "id"),
          captionsLabel: String(item.captionsLabel || "Bahasa Indonesia"),
          interpreter: item.interpreter ? String(item.interpreter) : "",
          verifiedBy: item.verifiedBy ? String(item.verifiedBy) : "",
        });
      }
      return out;
    }

    function getTranscripts() {
      var pageKey = getPageKey();
      var list = getRegistry().transcripts;
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (!item || typeof item !== "object") continue;
        if (!matchesPage(item.pages, pageKey)) continue;
        var text = String(item.text || "").trim();
        if (!text) continue;
        out.push({
          title: String(item.title || "Transkrip Audio"),
          text: text,
        });
      }

      var audioNodes = document.querySelectorAll("audio");
      for (var j = 0; j < audioNodes.length; j++) {
        var audio = audioNodes[j];
        var inlineText = (audio.getAttribute("data-transcript") || "").trim();
        if (inlineText) {
          out.push({
            title: audio.getAttribute("aria-label") || audio.getAttribute("title") || "Audio " + (j + 1),
            text: inlineText,
          });
        }
      }
      return out;
    }

    function syncSubtitles(enabled) {
      var videos = document.querySelectorAll("video");
      var withTracks = 0;
      var showingCount = 0;

      for (var i = 0; i < videos.length; i++) {
        var tracks = videos[i].textTracks;
        if (!tracks || tracks.length === 0) continue;
        var hasCaption = false;
        for (var j = 0; j < tracks.length; j++) {
          var t = tracks[j];
          if (t.kind === "subtitles" || t.kind === "captions") {
            hasCaption = true;
            if (enabled) {
              t.mode = "showing";
              showingCount += 1;
            } else if (t.mode === "showing") {
              t.mode = "disabled";
            }
          }
        }
        if (hasCaption) withTracks += 1;
      }

      return {
        videoCount: videos.length,
        withTracks: withTracks,
        showingCount: showingCount,
      };
    }

    function getStatus() {
      var videos = document.querySelectorAll("video");
      var audios = document.querySelectorAll("audio");
      var withTracks = 0;
      for (var i = 0; i < videos.length; i++) {
        var tracks = videos[i].querySelectorAll('track[kind="subtitles"], track[kind="captions"]');
        if (tracks.length > 0) withTracks += 1;
      }
      return {
        videoCount: videos.length,
        videoWithTracks: withTracks,
        audioCount: audios.length,
        bisindoCount: getVerifiedBisindo().length,
        transcriptCount: getTranscripts().length,
      };
    }

    function renderBisindo() {
      bisindoBody.textContent = "";
      var items = getVerifiedBisindo();
      if (items.length === 0) {
        var empty = el("div", "a11y-empty-state");
        empty.appendChild(el("strong", "", "Belum ada video BISINDO untuk halaman ini."));
        empty.appendChild(
          el(
            "p",
            "",
            "Situs ini hanya menampilkan video penerjemah BISINDO yang telah disediakan dan diverifikasi. Terjemahan bahasa isyarat otomatis tidak digunakan untuk menjaga ketepatan informasi."
          )
        );
        bisindoBody.appendChild(empty);
        return;
      }

      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var block = el("div", "a11y-transcript-item");
        block.appendChild(el("h4", "", item.title));
        var video = document.createElement("video");
        video.controls = true;
        video.preload = "metadata";
        video.setAttribute("playsinline", "");
        video.setAttribute("aria-label", item.title);
        var source = document.createElement("source");
        source.src = item.src;
        video.appendChild(source);
        if (item.captionsSrc) {
          var track = document.createElement("track");
          track.kind = "captions";
          track.src = item.captionsSrc;
          track.srclang = item.captionsLang;
          track.label = item.captionsLabel;
          video.appendChild(track);
        }
        block.appendChild(video);
        if (item.interpreter || item.verifiedBy) {
          var metaParts = [];
          if (item.interpreter) metaParts.push("Penerjemah: " + item.interpreter);
          if (item.verifiedBy) metaParts.push("Verifikasi: " + item.verifiedBy);
          block.appendChild(el("p", "a11y-media-dock__note", metaParts.join(" | ")));
        }
        bisindoBody.appendChild(block);
      }
    }

    function renderTranscripts() {
      trBody.textContent = "";
      var items = getTranscripts();
      if (items.length === 0) {
        var empty = el("div", "a11y-empty-state");
        var audioCount = document.querySelectorAll("audio").length;
        empty.appendChild(
          el(
            "strong",
            "",
            audioCount > 0
              ? "Audio ditemukan, tetapi transkrip belum tersedia."
              : "Belum ada konten audio atau transkrip pada halaman ini."
          )
        );
        empty.appendChild(
          el(
            "p",
            "",
            "Saat konten audio diterbitkan beserta transkrip resminya, teks lengkap akan muncul di sini agar dapat dibaca tanpa suara."
          )
        );
        trBody.appendChild(empty);
        return;
      }

      for (var i = 0; i < items.length; i++) {
        var card = el("article", "a11y-transcript-item");
        card.appendChild(el("h4", "", items[i].title));
        card.appendChild(el("p", "", items[i].text));
        trBody.appendChild(card);
      }
    }

    function openBisindo(trigger) {
      lastBisindoTrigger = trigger || document.activeElement;
      renderBisindo();
      bisindoDock.hidden = false;
      bisindoClose.focus();
      onAnnounce("Pemutar video BISINDO dibuka.");
    }

    function closeBisindo() {
      if (bisindoDock.hidden) return;
      var vids = bisindoDock.querySelectorAll("video");
      for (var i = 0; i < vids.length; i++) {
        try {
          vids[i].pause();
        } catch (_) {}
      }
      bisindoDock.hidden = true;
      if (lastBisindoTrigger && typeof lastBisindoTrigger.focus === "function" && lastBisindoTrigger.offsetParent !== null) {
        lastBisindoTrigger.focus();
      }
      onAnnounce("Pemutar video BISINDO ditutup.");
    }

    function toggleBisindo(trigger) {
      if (bisindoDock.hidden) {
        openBisindo(trigger);
      } else {
        closeBisindo();
      }
    }

    function openTranscript(trigger) {
      lastTranscriptTrigger = trigger || document.activeElement;
      renderTranscripts();
      transcriptBackdrop.hidden = false;
      transcriptBackdrop.classList.add("is-open");
      transcriptDialog.hidden = false;
      trClose.focus();
      onAnnounce("Dialog transkrip audio dibuka.");
    }

    function closeTranscript() {
      if (transcriptDialog.hidden) return;
      transcriptDialog.hidden = true;
      transcriptBackdrop.classList.remove("is-open");
      transcriptBackdrop.hidden = true;
      if (lastTranscriptTrigger && typeof lastTranscriptTrigger.focus === "function") {
        lastTranscriptTrigger.focus();
      }
      onAnnounce("Dialog transkrip audio ditutup.");
    }

    bisindoClose.addEventListener("click", closeBisindo);
    trClose.addEventListener("click", closeTranscript);
    transcriptBackdrop.addEventListener("click", closeTranscript);

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        if (!transcriptDialog.hidden) {
          ev.stopPropagation();
          closeTranscript();
        } else if (!bisindoDock.hidden && document.activeElement && bisindoDock.contains(document.activeElement)) {
          ev.stopPropagation();
          closeBisindo();
        }
      }
    });

    return {
      syncSubtitles: syncSubtitles,
      getStatus: getStatus,
      openBisindo: openBisindo,
      closeBisindo: closeBisindo,
      toggleBisindo: toggleBisindo,
      isBisindoOpen: function () {
        return !bisindoDock.hidden;
      },
      openTranscript: openTranscript,
      closeTranscript: closeTranscript,
      isTranscriptOpen: function () {
        return !transcriptDialog.hidden;
      },
    };
  }

  root.HimpalubiA11yMedia = {
    create: createMediaManager,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
