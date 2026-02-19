/**
 * AudioPlayer — Audio engine for Czech audiobook player PWA
 *
 * Event-driven design: subscribe to events, never poll.
 * Supports both real audio playback and simulation mode for demo books.
 *
 * Events: onTimeUpdate, onStateChange, onChapterChange, onSleepTick, onSleepEnd, onError
 */

const SPEEDS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

class AudioPlayer {
  constructor() {
    // Audio element
    this.audio = new Audio();
    this.audio.preload = 'auto';

    // Book and chapter state
    this.book = null;
    this.chapterIndex = 0;
    this.chapterStarts = []; // cumulative seconds at start of each chapter

    // Playback state
    this.isPlaying = false;
    this.speed = 1.0;
    this._pendingSeek = null;

    // Sleep timer state
    this.sleepTimer = null;
    this.sleepEndTime = null;
    this.sleepMode = null; // 'time' | 'chapter' | null
    this._sleepStartPosition = 0;
    this._sleepDuration = 0;

    // iOS silent keepalive blob URL (lazily created)
    this._silentBlobUrl = null;

    // Simulation mode state (for demo books without real audio)
    this._simulatedTime = undefined;
    this._simulationInterval = null;

    // Event listener arrays
    this._onTimeUpdate = [];
    this._onStateChange = [];
    this._onChapterChange = [];
    this._onSleepTick = [];
    this._onSleepEnd = [];
    this._onError = [];

    // Bind native audio events and set up Media Session
    this._bindAudioEvents();
    this._setupMediaSession();
  }

  // ---------------------------------------------------------------------------
  // Event system
  // ---------------------------------------------------------------------------

  onTimeUpdate(fn) { this._onTimeUpdate.push(fn); }
  onStateChange(fn) { this._onStateChange.push(fn); }
  onChapterChange(fn) { this._onChapterChange.push(fn); }
  onSleepTick(fn) { this._onSleepTick.push(fn); }
  onSleepEnd(fn) { this._onSleepEnd.push(fn); }
  onError(fn) { this._onError.push(fn); }

  _emit(listeners, data) {
    for (const fn of listeners) {
      fn(data);
    }
  }

  // ---------------------------------------------------------------------------
  // Core playback
  // ---------------------------------------------------------------------------

  /**
   * Load a book and prepare for playback.
   * Book object must have: { title, author, coverUrl, duration, chapters, currentChapter?, currentPosition? }
   * Each chapter: { title, duration, url? }
   */
  loadBook(book) {
    this.book = book;
    this.chapterIndex = book.currentChapter || 0;
    this._buildChapterStarts();
    this._loadChapter(this.chapterIndex, book.currentPosition || 0);
    this._updateMediaSession();
  }

  play() {
    if (!this.book) return;

    // Simulation mode: no real audio source available
    if (!this.audio.src || this.audio.src === window.location.href) {
      this.isPlaying = true;
      this._emit(this._onStateChange, { isPlaying: true });
      this._startSimulation();
      this._updateMediaSessionState();
      return;
    }

    // Optimistic state update so UI responds instantly
    this.isPlaying = true;
    this._emit(this._onStateChange, { isPlaying: true });

    this.audio.play().then(() => {
      this._updateMediaSessionState();
    }).catch(() => {
      // Autoplay blocked — revert optimistic state
      this.isPlaying = false;
      this._emit(this._onStateChange, { isPlaying: false });
      this._emit(this._onError, { code: 'AUTOPLAY_BLOCKED', message: 'Autoplay was blocked by the browser.' });
      this._updateMediaSessionState();
    });
  }

  pause() {
    this.audio.pause();
    this.isPlaying = false;
    this._stopSimulation();
    this._emit(this._onStateChange, { isPlaying: false });
    this._updateMediaSessionState();
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  /**
   * Seek within the current chapter (seconds from chapter start).
   */
  seek(time) {
    if (!this.book) return;
    const chapter = this.book.chapters[this.chapterIndex];
    const clamped = Math.max(0, Math.min(time, chapter.duration));

    if (this._simulatedTime !== undefined) {
      // Simulation mode — update simulated position directly
      this._simulatedTime = clamped;
    } else if (this.audio.src && this.audio.src !== window.location.href) {
      if (this.audio.readyState === 0) {
        // Audio metadata not loaded yet — defer seek
        this._pendingSeek = clamped;
      } else {
        this.audio.currentTime = clamped;
      }
    }

    // Always emit so UI updates immediately (browser timeupdate can lag)
    this._emitTimeUpdate();
  }

  /**
   * Skip forward or backward by the given number of seconds (relative to current absolute position).
   */
  skip(seconds) {
    if (!this.book) return;
    const newAbsolute = this.getAbsolutePosition() + seconds;
    this.seekAbsolute(newAbsolute);
  }

  nextChapter() {
    if (!this.book) return;
    if (this.chapterIndex < this.book.chapters.length - 1) {
      this._loadChapter(this.chapterIndex + 1, 0);
    }
  }

  prevChapter() {
    if (!this.book) return;
    const current = this.getCurrentTime();

    // If more than 3s into chapter, restart current chapter
    if (current > 3) {
      this.seek(0);
      return;
    }

    // Otherwise go to previous chapter
    if (this.chapterIndex > 0) {
      this._loadChapter(this.chapterIndex - 1, 0);
    }
  }

  goToChapter(index) {
    if (!this.book) return;
    if (index < 0 || index >= this.book.chapters.length) return;

    this._loadChapter(index, 0);
    if (!this.isPlaying) {
      this.play();
    }
  }

  // ---------------------------------------------------------------------------
  // Chapter management
  // ---------------------------------------------------------------------------

  /**
   * Load a specific chapter and optionally seek to startPosition.
   * Handles both real audio URLs and simulation mode (no URL).
   */
  _loadChapter(index, startPosition = 0) {
    if (!this.book) return;
    const chapters = this.book.chapters;
    if (index < 0 || index >= chapters.length) return;

    // Stop any running simulation before switching
    this._stopSimulation();

    this.chapterIndex = index;
    this._pendingSeek = null;
    const chapter = chapters[index];
    const url = chapter.url || '';

    if (url) {
      // Real audio available
      this._simulatedTime = undefined;
      this.audio.loop = false;
      this.audio.src = url;
      this.audio.currentTime = startPosition;
      this.audio.playbackRate = this.speed;

      if (this.isPlaying) {
        this.audio.play().catch(() => {
          this._emit(this._onError, { code: 'AUTOPLAY_BLOCKED', message: 'Autoplay was blocked during chapter load.' });
        });
      }
    } else {
      // No audio URL — enter simulation mode.
      // On iOS, play silent keepalive to preserve background audio session.
      this._simulatedTime = startPosition;

      if (this.isPlaying) {
        this.audio.src = this._getSilentBlobUrl();
        this.audio.loop = true;
        this.audio.play().catch(() => {});
        this._startSimulation();
      }
    }

    this._emit(this._onChapterChange, {
      index: this.chapterIndex,
      chapter,
      total: chapters.length,
    });
    this._updateMediaSession();
    this._emitTimeUpdate();
  }

  /**
   * Build cumulative duration array for chapter start positions.
   * chapterStarts[i] = total seconds from book start to the beginning of chapter i.
   */
  _buildChapterStarts() {
    this.chapterStarts = [];
    if (!this.book) return;

    let cumulative = 0;
    for (const ch of this.book.chapters) {
      this.chapterStarts.push(cumulative);
      cumulative += ch.duration;
    }
  }

  /**
   * Seek to an absolute position (seconds from book start).
   * Uses binary search to find the correct chapter, then loads it at the right offset.
   */
  seekAbsolute(absoluteSeconds) {
    if (!this.book || this.chapterStarts.length === 0) return;

    const total = this.getTotalDuration();
    const clamped = Math.max(0, Math.min(absoluteSeconds, total));

    // Binary search for the chapter containing this position
    let lo = 0;
    let hi = this.chapterStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.chapterStarts[mid] <= clamped) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }

    const targetChapter = lo;
    const offset = clamped - this.chapterStarts[targetChapter];

    if (targetChapter !== this.chapterIndex) {
      this._loadChapter(targetChapter, offset);
    } else {
      this.seek(offset);
    }
  }

  // ---------------------------------------------------------------------------
  // Speed
  // ---------------------------------------------------------------------------

  setSpeed(speed) {
    this.speed = speed;
    this.audio.playbackRate = speed;
    this._emit(this._onStateChange, { isPlaying: this.isPlaying, speed: this.speed });
  }

  cycleSpeed() {
    const currentIndex = SPEEDS.indexOf(this.speed);
    const nextIndex = (currentIndex + 1) % SPEEDS.length;
    this.setSpeed(SPEEDS[nextIndex]);
  }

  // ---------------------------------------------------------------------------
  // Sleep timer
  // ---------------------------------------------------------------------------

  /**
   * Set a countdown sleep timer (pauses playback after N minutes).
   */
  setSleepTimer(minutes) {
    this.clearSleepTimer();
    this.sleepMode = 'time';
    this.sleepEndTime = Date.now() + minutes * 60 * 1000;
    this._sleepStartPosition = this.getAbsolutePosition();
    this._sleepDuration = minutes;

    // Emit immediately so UI updates without waiting for the first tick
    this._emit(this._onSleepTick, { remaining: minutes * 60 * 1000, mode: 'time' });

    this.sleepTimer = setInterval(() => {
      const remaining = Math.max(0, this.sleepEndTime - Date.now());
      this._emit(this._onSleepTick, { remaining, mode: 'time' });

      if (remaining <= 0) {
        this._triggerSleepEnd();
      }
    }, 1000);
  }

  /**
   * Set sleep timer to pause at the end of the current chapter.
   */
  setSleepEndOfChapter() {
    this.clearSleepTimer();
    this.sleepMode = 'chapter';
    this._sleepStartPosition = this.getAbsolutePosition();
    this._sleepDuration = 0;
    this._emit(this._onSleepTick, { remaining: null, mode: 'chapter' });
  }

  clearSleepTimer() {
    if (this.sleepTimer) {
      clearInterval(this.sleepTimer);
      this.sleepTimer = null;
    }
    this.sleepEndTime = null;
    this.sleepMode = null;
    this._emit(this._onSleepTick, { remaining: null, mode: null });
  }

  _triggerSleepEnd() {
    const startPos = this._sleepStartPosition;
    const duration = this._sleepDuration;
    this.clearSleepTimer();
    this.pause();
    this._emit(this._onSleepEnd, { startPosition: startPos, duration });
  }

  // ---------------------------------------------------------------------------
  // Media Session API
  // ---------------------------------------------------------------------------

  _setupMediaSession() {
    if (!('mediaSession' in navigator)) return;

    navigator.mediaSession.setActionHandler('play', () => this.play());
    navigator.mediaSession.setActionHandler('pause', () => this.pause());
    navigator.mediaSession.setActionHandler('seekbackward', () => this.skip(-30));
    navigator.mediaSession.setActionHandler('seekforward', () => this.skip(30));
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime != null) this.seek(details.seekTime);
    });
    navigator.mediaSession.setActionHandler('previoustrack', () => this.prevChapter());
    navigator.mediaSession.setActionHandler('nexttrack', () => this.nextChapter());
  }

  /**
   * Update Media Session metadata (title, artist, album, artwork).
   */
  _updateMediaSession() {
    if (!('mediaSession' in navigator) || !this.book) return;

    const chapter = this.book.chapters[this.chapterIndex];
    const artwork = this.book.coverUrl
      ? [{ src: this.book.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
      : [];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: chapter ? chapter.title : this.book.title,
      artist: this.book.author,
      album: this.book.title,
      artwork,
    });
  }

  _updateMediaSessionState() {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = this.isPlaying ? 'playing' : 'paused';
  }

  // ---------------------------------------------------------------------------
  // Time helpers
  // ---------------------------------------------------------------------------

  getCurrentTime() {
    if (this._simulatedTime !== undefined) {
      return this._simulatedTime;
    }
    if (this._pendingSeek != null) {
      return this._pendingSeek;
    }
    return this.audio.currentTime || 0;
  }

  getChapterDuration() {
    if (!this.book) return 0;
    const chapter = this.book.chapters[this.chapterIndex];
    return chapter ? chapter.duration : 0;
  }

  getAbsolutePosition() {
    if (!this.book) return 0;
    const start = this.chapterStarts[this.chapterIndex] || 0;
    return start + this.getCurrentTime();
  }

  getTotalDuration() {
    if (!this.book) return 0;
    return this.book.duration;
  }

  // ---------------------------------------------------------------------------
  // iOS keepalive — silent WAV blob
  // ---------------------------------------------------------------------------

  /**
   * Generate (once) a 1-second silent WAV blob URL.
   * 8kHz, 8-bit, mono PCM. Silence at 8-bit is byte value 128.
   * Used to keep the iOS audio session alive during async operations.
   */
  _getSilentBlobUrl() {
    if (this._silentBlobUrl) return this._silentBlobUrl;

    const numSamples = 8000; // 1 second at 8kHz
    const dataSize = numSamples;
    const fileSize = 44 + dataSize; // 44-byte WAV header + PCM data
    const buf = new ArrayBuffer(fileSize);
    const view = new DataView(buf);

    // Helper to write ASCII strings into the buffer
    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    // RIFF header
    writeStr(0, 'RIFF');
    view.setUint32(4, fileSize - 8, true); // file size minus RIFF header
    writeStr(8, 'WAVE');

    // fmt subchunk
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);    // subchunk size (PCM = 16)
    view.setUint16(20, 1, true);     // audio format (1 = PCM)
    view.setUint16(22, 1, true);     // number of channels (mono)
    view.setUint32(24, 8000, true);  // sample rate
    view.setUint32(28, 8000, true);  // byte rate (sampleRate * channels * bitsPerSample/8)
    view.setUint16(32, 1, true);     // block align (channels * bitsPerSample/8)
    view.setUint16(34, 8, true);     // bits per sample

    // data subchunk
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    // Fill PCM data with silence (128 for unsigned 8-bit PCM)
    const bytes = new Uint8Array(buf);
    bytes.fill(128, 44);

    this._silentBlobUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    return this._silentBlobUrl;
  }

  // ---------------------------------------------------------------------------
  // Simulation mode (demo books without real audio files)
  // ---------------------------------------------------------------------------

  /**
   * Start advancing _simulatedTime based on current speed.
   * Emits timeupdate events and triggers chapter transitions
   * when simulated time exceeds the current chapter's duration.
   */
  _startSimulation() {
    if (this._simulationInterval) return;

    const startedAt = Date.now();
    const startTime = this._simulatedTime || 0;

    this._simulationInterval = setInterval(() => {
      const elapsed = ((Date.now() - startedAt) / 1000) * this.speed;
      this._simulatedTime = startTime + elapsed;

      const chapterDuration = this.getChapterDuration();

      // Chapter boundary reached — advance to next chapter or end
      if (chapterDuration > 0 && this._simulatedTime >= chapterDuration) {
        // If sleep-end-of-chapter is active, trigger sleep instead of advancing
        if (this.sleepMode === 'chapter') {
          this._triggerSleepEnd();
          return;
        }

        this._stopSimulation();

        if (this.chapterIndex < this.book.chapters.length - 1) {
          // Advance to next chapter
          this._loadChapter(this.chapterIndex + 1, 0);
        } else {
          // Last chapter finished — stop playback
          this.isPlaying = false;
          this._emit(this._onStateChange, { isPlaying: false });
          this._updateMediaSessionState();
        }
        return;
      }

      // Check sleep-end-of-chapter proximity
      if (this.sleepMode === 'chapter' && chapterDuration > 0) {
        const remaining = chapterDuration - this._simulatedTime;
        if (remaining <= 0.5) {
          this._triggerSleepEnd();
          return;
        }
      }

      this._emitTimeUpdate();
    }, 250);
  }

  _stopSimulation() {
    if (this._simulationInterval) {
      clearInterval(this._simulationInterval);
      this._simulationInterval = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Private: Native audio event bindings
  // ---------------------------------------------------------------------------

  _bindAudioEvents() {
    this.audio.addEventListener('timeupdate', () => {
      // Only emit for real audio (not during simulation)
      if (this._simulatedTime === undefined) {
        this._emitTimeUpdate();
        this._checkSleepEndOfChapter();
      }
    });

    this.audio.addEventListener('ended', () => {
      // If sleep-end-of-chapter is active, trigger sleep instead of advancing
      if (this.sleepMode === 'chapter') {
        this._triggerSleepEnd();
        return;
      }
      this.nextChapter();
    });

    this.audio.addEventListener('loadedmetadata', () => {
      // Apply any pending seek that was queued before metadata loaded
      if (this._pendingSeek != null) {
        this.audio.currentTime = this._pendingSeek;
        this._pendingSeek = null;
      }
    });

    this.audio.addEventListener('error', (e) => {
      const err = this.audio.error;
      this._emit(this._onError, {
        code: err ? err.code : 0,
        message: err ? err.message : 'Unknown audio error',
        event: e,
      });
    });
  }

  /**
   * Emit a unified time update event with all relevant position data.
   */
  _emitTimeUpdate() {
    const current = this.getCurrentTime();
    const duration = this.getChapterDuration();
    const progress = duration > 0 ? current / duration : 0;
    const absolutePosition = this.getAbsolutePosition();
    const totalDuration = this.getTotalDuration();
    const bookProgress = totalDuration > 0 ? absolutePosition / totalDuration : 0;

    this._emit(this._onTimeUpdate, {
      currentTime: current,
      duration,
      progress,
      chapterIndex: this.chapterIndex,
      absolutePosition,
      totalDuration,
      bookProgress,
    });
  }

  /**
   * Check if we're near the end of the chapter and sleep-end-of-chapter is active.
   */
  _checkSleepEndOfChapter() {
    if (this.sleepMode !== 'chapter') return;
    const chapterDuration = this.getChapterDuration();
    if (chapterDuration <= 0) return;
    const remaining = chapterDuration - this.getCurrentTime();
    if (remaining <= 0.5) {
      this._triggerSleepEnd();
    }
  }
}

export { AudioPlayer };
