  // PWA: Service Worker রেজিস্টার (অফলাইন + দ্রুত লোড)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
  document.addEventListener('DOMContentLoaded', () => {

    // FEATURE: Live Visitor Counter using localStorage
    // আসল কাউন্টার: /api/visit (Cloudflare KV)। সার্ভার না পেলে আগের লোকাল কাউন্টারে ফিরে যায়।
    const visitorCountEl = document.getElementById('visitorCount');
    const localVisitFallback = () => {
      let visits = parseInt(localStorage.getItem('zihad_biodata_visits') || 1240, 10) + 1;
      localStorage.setItem('zihad_biodata_visits', visits);
      if (visitorCountEl) visitorCountEl.innerText = visits;
    };
    (async () => {
      try {
        let first = true;
        try { first = !sessionStorage.getItem('zv_counted'); } catch (_) {}
        const res = await fetch('/api/visit', { method: first ? 'POST' : 'GET', cache: 'no-store' });
        if (!res.ok) throw new Error('bad status');
        const data = await res.json();
        if (typeof data.count !== 'number') throw new Error('bad data');
        try { if (first) sessionStorage.setItem('zv_counted', '1'); } catch (_) {}
        if (visitorCountEl) visitorCountEl.innerText = data.count;
      } catch (_) {
        localVisitFallback();
      }
    })();

    // FEATURE: Live Digital Clock
    const liveClockEl = document.getElementById('liveClock');
    setInterval(() => {
      if (liveClockEl && !document.hidden) {
        const now = new Date();
        liveClockEl.innerText = now.toLocaleTimeString();
      }
    }, 1000);

    // FEATURE: Load Saved Theme from localStorage
    const themeBtn = document.getElementById('themeToggleBtn');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    // Default is light; dark only after the visitor clicks the toggle
    if (themeBtn) themeBtn.innerHTML = document.body.classList.contains('light-theme') ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';

    // SCROLL PROGRESS BAR & BACK TO TOP BUTTON — rAF throttled at 240 FPS cap for smoothness
    const progressBar = document.getElementById('scrollProgress');
    const scrollTopBtn = document.getElementById('scrollTopBtn');

    let scrollTicking = false;

    const updateScrollUI = () => {
      const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (progressBar) progressBar.style.transform = 'scaleX(' + (height > 0 ? Math.min(1, winScroll / height) : 0) + ')';

      if (scrollTopBtn) {
        if (winScroll > 300) {
          scrollTopBtn.classList.add('visible');
        } else {
          scrollTopBtn.classList.remove('visible');
        }
      }
      scrollTicking = false;
    };

    const onScrollFrame = () => { updateScrollUI(); };

    window.addEventListener('scroll', () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(onScrollFrame);
      }
    }, { passive: true });

    if (scrollTopBtn) {
      scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // 1. ADVANCED MUSIC CONTROLLER SYSTEM
    const bgMusic = document.getElementById('bgMusic');
    const musicBtn = document.getElementById('musicToggleBtn');
    let isMusicPlaying = false;

    const toggleAudio = () => {
      if (!bgMusic) return;
      if (bgMusic.paused) {
        bgMusic.play().then(() => {
          isMusicPlaying = true;
          musicBtn.classList.add('playing');
          musicBtn.innerHTML = '<i class="fas fa-pause"></i>';
        }).catch(err => {
          console.warn("Autoplay interaction blocked by browser:", err);
        });
      } else {
        bgMusic.pause();
        isMusicPlaying = false;
        musicBtn.classList.remove('playing');
        musicBtn.innerHTML = '<i class="fas fa-music"></i>';
      }
    };

    // Manual Music Button Click Handler
    if (musicBtn) {
      musicBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleAudio();
      });
    }

    // Auto Start Audio on FIRST User Interaction Anywhere on Document
    const autoPlayOnFirstTouch = () => {
      if (window.ZarSite && ZarSite.cfg.music.autoplay === false) return;
      if (document.body.classList.contains('owner-edit')) return;
      if (bgMusic && bgMusic.paused) {
        bgMusic.play().then(() => {
          isMusicPlaying = true;
          if (musicBtn) {
            musicBtn.classList.add('playing');
            musicBtn.innerHTML = '<i class="fas fa-pause"></i>';
          }
          document.removeEventListener('click', autoPlayOnFirstTouch);
          document.removeEventListener('touchstart', autoPlayOnFirstTouch);
        }).catch(() => {});
      }
    };

    document.addEventListener('click', autoPlayOnFirstTouch);
    document.addEventListener('touchstart', autoPlayOnFirstTouch);

    // 2. CLICK SOUND SYSTEM (Web Audio API)
    let audioCtx = null;
    const playClickSound = () => {
      if (window.ZarSite && ZarSite.cfg.show.click === false) return;
      try {
        if (!audioCtx) {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
          audioCtx.resume();
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.04);
        
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.04);
        
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.04);
      } catch (e) {}
    };

    document.addEventListener('click', (e) => {
      if (e.target.closest('button, a, .info-row, .bank-card, .pill, .card-item, .slideshow-btn, span[data-copy], .gallery-toggle-btn')) {
        playClickSound();
      }
    });

    // 3. LANGUAGE SWITCHING
    const langToggleBtn = document.getElementById('langToggleBtn');
    const langBtnText = document.getElementById('langBtnText');
    let currentLang = 'en';
    const I18N = {
      online: { en: 'Online', bn: 'অনলাইন' }, offline: { en: 'Offline', bn: 'অফলাইন' },
      copiedAll: { en: 'Full information copied!', bn: 'সম্পূর্ণ তথ্য কপি করা হয়েছে!' },
      listen: { en: 'Listen to profile', bn: 'প্রোফাইল শুনুন' }, stop: { en: 'Stop', bn: 'থামান' },
      lastVisit: { en: 'Last visit: ', bn: 'সর্বশেষ পরিদর্শন: ' }
    };
    const tr = (k) => I18N[k][currentLang];

    const switchLanguage = (lang) => {
      currentLang = lang;
      document.documentElement.lang = lang;
      langBtnText.innerText = lang === 'bn' ? 'EN' : 'বাংলা';
      try { localStorage.setItem('zihad_biodata_lang', lang); } catch (_) {}

      const translatableElements = document.querySelectorAll('[data-bn][data-en]');
      for (let i = 0; i < translatableElements.length; i++) {
        translatableElements[i].innerText = translatableElements[i].getAttribute(`data-${lang}`);
      }

      const searchInputEl = document.getElementById('searchInput');
      if (searchInputEl) {
        searchInputEl.placeholder = searchInputEl.getAttribute(`data-placeholder-${lang}`);
      }

      calculateAge();
      window.dispatchEvent(new Event('zarlang'));
    };

    langToggleBtn.addEventListener('click', () => {
      switchLanguage(currentLang === 'bn' ? 'en' : 'bn');
    }, { passive: true });

    // ডিফল্ট ইংরেজি; ভিজিটর বাংলা বেছে নিলে সেটা মনে রাখা হয়
    try { if (localStorage.getItem('zihad_biodata_lang') === 'bn') switchLanguage('bn'); } catch (_) {}

    // 4. VCARD GENERATOR
    const downloadVcardBtn = document.getElementById('downloadVcardBtn');
    if (downloadVcardBtn) {
      downloadVcardBtn.addEventListener('click', () => {
        const Z = window.ZarSite ? ZarSite.cfg.id : {};
        const nm = (document.querySelector('.name-title h1') || {}).getAttribute ? (document.querySelector('.name-title h1').getAttribute('data-en') || 'Portfolio') : 'Portfolio';
        const ttl = (document.querySelector('.badge-wow [data-en]') || { getAttribute: () => '' }).getAttribute('data-en') || '';
        const parts = nm.trim().split(/\s+/);
        const last = parts.length > 1 ? parts[parts.length - 1] : '';
        const first = parts.slice(0, parts.length > 1 ? -1 : 1).join(' ');
        const phones = Array.from(document.querySelectorAll('.contact-pills .pill[data-copy]')).map(p => (p.getAttribute('data-copy') || '').replace(/[^0-9+]/g, '')).filter(x => x.length >= 6).map(x => /^01\d{9}$/.test(x) ? '+88' + x : x);
        let v = 'BEGIN:VCARD\nVERSION:3.0\nFN:' + nm + '\nN:' + last + ';' + first + ';;;\nTITLE:' + ttl + '\n';
        phones.forEach((ph, i) => { v += 'TEL;TYPE=' + (i < 2 ? 'CELL' : 'WORK') + ':' + ph + '\n'; });
        if (Z.note) v += 'NOTE:' + Z.note.replace(/\n/g, ' ') + '\n';
        v += 'URL:' + window.zarLink('facebook', '') + '\nEND:VCARD';
        const vcardData = v;
        const blob = new Blob([vcardData], { type: 'text/vcard;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nm.replace(/[^A-Za-z0-9]+/g, '_') + '.vcf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      });
    }

    // 5. LIVE AGE CALCULATOR
    const calculateAge = () => {
      const bs = (window.ZarSite ? ZarSite.cfg.id.birth : '2001-12-30').split('-').map(Number);
      const birthDate = new Date(bs[0], bs[1] - 1, bs[2]);
      const today = new Date();
      let years = today.getFullYear() - birthDate.getFullYear();
      let months = today.getMonth() - birthDate.getMonth();
      let days = today.getDate() - birthDate.getDate();

      if (days < 0) {
        months--;
        days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
      }
      if (months < 0) {
        years--;
        months += 12;
      }
      
      const ageEl = document.getElementById('calculatedAge');
      const prefix = ageEl.getAttribute(currentLang === 'bn' ? 'data-bn-prefix' : 'data-en-prefix');
      ageEl.innerText = currentLang === 'bn' 
        ? `${prefix}${years} বছর, ${months} মাস, ${days} দিন` 
        : `${prefix}${years} years, ${months} months, ${days} days`;
    };
    calculateAge();
    window.zarAfterSite = calculateAge;

    // 6. SEARCH FILTER
    const searchInput = document.getElementById('searchInput');
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const query = e.target.value.toLowerCase().trim();
        document.querySelectorAll('.info-row, .list-item, .skill-badge, .bank-card').forEach(item => {
          const textContent = item.innerText.toLowerCase();
          const dataCopy = (item.getAttribute('data-copy') || '').toLowerCase();
          if (textContent.includes(query) || dataCopy.includes(query)) {
            item.style.display = '';
          } else {
            item.style.display = 'none';
          }
        });
      }, 80);
    });

    // 7. COPY TO CLIPBOARD
    const toast = document.getElementById('toastCopy');
    let toastTimeout;

    const showToast = (text) => {
      toast.innerHTML = `<i class="fas fa-check-circle"></i> ${text}`;
      toast.classList.add('show');
      clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => toast.classList.remove('show'), 1800);
    };

    document.getElementById('shareProfileBtn').addEventListener('click', () => {
      if (navigator.share) {
        navigator.share({
          title: document.title,
          url: window.location.href
        }).catch(() => {});
      } else {
        navigator.clipboard.writeText(window.location.href);
        showToast(currentLang === 'bn' ? 'প্রোফাইল লিংক কপি করা হয়েছে!' : 'Profile link copied!');
      }
    });

    document.addEventListener('click', (e) => {
      const copyEl = e.target.closest('[data-copy]');
      if (copyEl) {
        navigator.clipboard.writeText(copyEl.getAttribute('data-copy'));
        showToast(currentLang === 'bn' ? 'তথ্য কপি করা হয়েছে!' : 'Information copied!');
      }
    });

    // 8. CONTACT FORM
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
      contactForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('senderName').value.trim();
        const contact = document.getElementById('senderContact').value.trim();
        const msg = document.getElementById('senderMessage').value.trim();
        
        const fullMessage = `Hello Zihad,%0AName: ${name}%0AContact: ${contact}%0AMessage: ${msg}`;
        window.open(window.zarWaUrl(fullMessage), '_blank');
        contactForm.reset();
      });
    }

    // 9. PRINT PDF
    document.getElementById('downloadPdfBtn').addEventListener('click', () => window.print());

    // 10. THEME TOGGLE
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const root = document.documentElement;
        root.classList.add('theme-switching'); // pause transitions/animations for one frame => instant, glitch-free switch
        document.body.classList.toggle('light-theme');
        const isLight = document.body.classList.contains('light-theme');
        themeBtn.innerHTML = isLight ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        if (themeMeta) themeMeta.setAttribute('content', window.ZarSite ? ZarSite.bgFor(isLight) : (isLight ? '#EDE6D6' : '#1a1c23'));
        try { localStorage.setItem('zihad_biodata_theme', isLight ? 'light' : 'dark'); } catch (_) {}
        requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
      }, { passive: true });
    }

    // 11. LIGHTBOX & SLIDESHOW ENGINE
    const lightboxModal = document.getElementById('lightboxModal');
    const lightboxImage = document.getElementById('lightboxImage');
    const slideshowCounter = document.getElementById('slideshowCounter');
    const slideshowEffectTitle = document.getElementById('slideshowEffectTitle');
    const playPauseBtn = document.getElementById('playPauseBtn');
    const prevSlideBtn = document.getElementById('prevSlideBtn');
    const nextSlideBtn = document.getElementById('nextSlideBtn');
    const galleryToggleBtn = document.getElementById('galleryToggleBtn');

    let currentSlideIndex = 0;
    let slideshowInterval = null;
    let isPlaying = false;

    const effectNames = [
      "Style #1: Zoom Blur", "Style #2: Skew Slide Right", "Style #3: 3D Flip Down",
      "Style #4: 3D Y-Axis Flip", "Style #5: Hyper Flash Zoom", "Style #6: Rotate Spin Left",
      "Style #7: Pop-Up Scale", "Style #8: Tornado Spiral", "Style #9: Skew Distortion",
      "Style #10: 3D Depth Zoom", "Style #11: Horizontal Unfold", "Style #12: Vertical Unfold",
      "Style #13: Diagonal Spin Slide"
    ];

    // গ্যালারির ছবি এখন ডায়নামিক (Owner যোগ/মুছতে পারেন) — তাই সংখ্যা অনুযায়ী পাখার মতো সাজানো হয়
    const layoutDeck = () => {
      const items = document.querySelectorAll('.card-deck .card-item');
      const n = items.length;
      if (!n) return;
      const mobile = window.matchMedia('(max-width: 850px)').matches;
      const mid = (n - 1) / 2;
      const baseStep = mobile ? 15 : 20, half = mobile ? 90 : 120, tyMax = mobile ? 18 : 24;
      const step = mid > 0 ? Math.min(baseStep, half / mid) : 0;
      const rotStep = mid > 0 ? Math.min(5, 30 / mid) : 0;
      items.forEach((it, i) => {
        const d = i - mid;
        const a = mid > 0 ? Math.abs(d) / mid : 0;
        it.style.setProperty('--tx', (d * step).toFixed(1) + 'px');
        it.style.setProperty('--ty', (tyMax * Math.pow(a, 1.5)).toFixed(1) + 'px');
        it.style.setProperty('--rot', (d * rotStep).toFixed(1) + 'deg');
        it.style.setProperty('--z', String(i + 1));
      });
    };
    layoutDeck();
    window.zarLayoutDeck = layoutDeck;
    window.addEventListener('resize', layoutDeck, { passive: true });

    const showSlide = (index) => {
      const cards = Array.from(document.querySelectorAll('.card-item img'));
      if (!cards.length) return;
      currentSlideIndex = (index + cards.length) % cards.length;
      lightboxImage.className = 'lightbox-content ' + `effect-${currentSlideIndex % 13}`;
      slideshowEffectTitle.innerText = effectNames[currentSlideIndex % 13];

      setTimeout(() => {
        if (!cards[currentSlideIndex]) return;
        lightboxImage.src = cards[currentSlideIndex].src;
        slideshowCounter.innerText = `${currentSlideIndex + 1} / ${cards.length}`;
        lightboxImage.className = 'lightbox-content';
      }, 650);
    };

    const startSlideshow = () => {
      isPlaying = true;
      playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
      clearInterval(slideshowInterval);
      slideshowInterval = setInterval(() => {
        showSlide(currentSlideIndex + 1);
      }, 3000);
    };

    const stopSlideshow = () => {
      isPlaying = false;
      playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
      clearInterval(slideshowInterval);
    };

    const openSlideshowModal = (startIndex = 0) => {
      showSlide(startIndex);
      lightboxModal.classList.add('active');
      startSlideshow();
    };

    galleryToggleBtn.addEventListener('click', () => { if (document.querySelector('.card-deck .card-item')) openSlideshowModal(0); });

    const deckEl = document.querySelector('.card-deck');
    if (deckEl) {
      deckEl.addEventListener('click', (e) => {
        if (document.body.classList.contains('owner-edit')) return;
        const it = e.target.closest('.card-item');
        if (!it) return;
        openSlideshowModal(Array.prototype.indexOf.call(deckEl.children, it));
      }, { passive: true });
    }

    playPauseBtn.addEventListener('click', () => {
      if (isPlaying) stopSlideshow();
      else startSlideshow();
    });

    nextSlideBtn.addEventListener('click', () => {
      showSlide(currentSlideIndex + 1);
      if (isPlaying) startSlideshow();
    });

    prevSlideBtn.addEventListener('click', () => {
      showSlide(currentSlideIndex - 1);
      if (isPlaying) startSlideshow();
    });

    // ক্লিক ডেলিগেশন: আইকন বদলে গেলেও × বাটন কাজ করবে; কালো ব্যাকগ্রাউন্ডে ট্যাপ করলেও বন্ধ হবে
    lightboxModal.addEventListener('click', (e) => {
      if (e.target === lightboxModal || e.target.closest('#lightboxClose')) {
        stopSlideshow();
        lightboxModal.classList.remove('active');
      }
    });

    // FEATURE A: Network Online/Offline Status Badge — smart vector icon, click-to-recheck
    const netBadge = document.getElementById('netStatusBadge');
    const netText = document.getElementById('netStatusText');
    const netIcon = document.getElementById('netVectorIcon');
    const updateNetStatus = () => {
      if (!netBadge || !netText) return;
      if (navigator.onLine) {
        netBadge.classList.remove('offline');
        netText.innerText = tr('online');
        if (netIcon) netIcon.className = 'fas fa-wifi net-vector-icon';
      } else {
        netBadge.classList.add('offline');
        netText.innerText = tr('offline');
        if (netIcon) netIcon.className = 'fas fa-wifi-slash net-vector-icon';
      }
    };
    window.addEventListener('online', updateNetStatus, { passive: true });
    window.addEventListener('offline', updateNetStatus, { passive: true });
    window.addEventListener('zarlang', updateNetStatus);
    updateNetStatus();

    // Click the badge to manually re-check the connection (spins the vector icon)
    if (netBadge) {
      netBadge.addEventListener('click', () => {
        netBadge.classList.add('checking');
        updateNetStatus();
        setTimeout(() => netBadge.classList.remove('checking'), 650);
      });
    }

    // FEATURE B: Copy Full Profile Info as formatted text
    const copyAllBtn = document.getElementById('copyAllInfoBtn');
    if (copyAllBtn) {
      copyAllBtn.addEventListener('click', () => {
        const rows = document.querySelectorAll('.info-row, .list-item, .pill, .bank-card, .mobile-bank-pills span');
        const hn = document.querySelector('.name-title h1'); let lines = [((hn && hn.getAttribute('data-en')) || document.title) + ' - Biodata', '--------------------------------'];
        rows.forEach(row => {
          const text = row.innerText.trim().replace(/\s+/g, ' ');
          if (text) lines.push(text);
        });
        const fullText = lines.join('\n');
        navigator.clipboard.writeText(fullText).then(() => {
          const toast = document.getElementById('toastCopy');
          if (toast) {
            toast.innerHTML = '<i class="fas fa-check-circle"></i> ' + tr('copiedAll');
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 1800);
          }
        }).catch(() => {});
      });
    }

    // FEATURE C: QR Code Modal (profile link)
    const showQrBtn = document.getElementById('showQrBtn');
    const qrModalOverlay = document.getElementById('qrModalOverlay');
    const qrModalImg = document.getElementById('qrModalImg');
    const qrModalCloseBtn = document.getElementById('qrModalCloseBtn');

    if (showQrBtn && qrModalOverlay && qrModalImg) {
      showQrBtn.addEventListener('click', () => {
        const profileUrl = window.location.href;
        qrModalImg.src = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=' + encodeURIComponent(profileUrl);
        qrModalOverlay.classList.add('active');
      });
    }
    if (qrModalCloseBtn && qrModalOverlay) {
      qrModalCloseBtn.addEventListener('click', () => qrModalOverlay.classList.remove('active'));
    }
    if (qrModalOverlay) {
      qrModalOverlay.addEventListener('click', (e) => {
        if (e.target === qrModalOverlay) qrModalOverlay.classList.remove('active');
      });
    }

    // FEATURE D: Read Aloud — Text-to-Speech for the "About Me" section (professional accessibility touch)
    const readAloudBtn = document.getElementById('readAloudBtn');
    if (readAloudBtn && 'speechSynthesis' in window) {
      let speaking = false;
      readAloudBtn.addEventListener('click', () => {
        if (speaking) {
          window.speechSynthesis.cancel();
          speaking = false;
          readAloudBtn.innerHTML = '<i class="fas fa-volume-up"></i><span class="fab-tooltip" data-en="Listen to profile" data-bn="প্রোফাইল শুনুন">' + tr('listen') + '</span>';
          return;
        }
        const aboutEl = document.querySelector('#aboutSection .about-text');
        const nameEl = document.querySelector('.name-title h1');
        const textToRead = (nameEl ? nameEl.innerText + '. ' : '') + (aboutEl ? aboutEl.innerText : '');
        if (!textToRead.trim()) return;

        const detectedLang = (nameEl && nameEl.innerText === nameEl.getAttribute('data-bn')) ? 'bn' : 'en';

        const utterance = new SpeechSynthesisUtterance(textToRead);
        utterance.lang = (detectedLang === 'bn') ? 'bn-BD' : 'en-US';
        utterance.rate = 0.95;
        utterance.onend = () => {
          speaking = false;
          readAloudBtn.innerHTML = '<i class="fas fa-volume-up"></i><span class="fab-tooltip" data-en="Listen to profile" data-bn="প্রোফাইল শুনুন">' + tr('listen') + '</span>';
        };
        window.speechSynthesis.speak(utterance);
        speaking = true;
        readAloudBtn.innerHTML = '<i class="fas fa-stop"></i><span class="fab-tooltip" data-en="Stop" data-bn="থামান">' + tr('stop') + '</span>';
      });
    } else if (readAloudBtn) {
      readAloudBtn.style.display = 'none';
    }

    // FEATURE H: Download Digital Business Card (auto-generated PNG via canvas) — professional networking touch
    const downloadCardBtn = document.getElementById('downloadCardBtn');
    if (downloadCardBtn) {
      downloadCardBtn.addEventListener('click', () => {
        const cw = 1000, ch = 620;
        const cardCanvas = document.createElement('canvas');
        cardCanvas.width = cw;
        cardCanvas.height = ch;
        const cctx = cardCanvas.getContext('2d');

        const roundRect = (x, y, w, h, r) => {
          cctx.beginPath();
          cctx.moveTo(x + r, y);
          cctx.arcTo(x + w, y, x + w, y + h, r);
          cctx.arcTo(x + w, y + h, x, y + h, r);
          cctx.arcTo(x, y + h, x, y, r);
          cctx.arcTo(x, y, x + w, y, r);
          cctx.closePath();
        };

        const en = (sel) => { const e = document.querySelector(sel); return e ? (e.getAttribute('data-en') || e.textContent).trim() : ''; };
        const cName = en('.name-title h1') || document.title, cTitle = en('.badge-wow [data-en]');
        const ZI = window.ZarSite ? ZarSite.cfg.id : { tagline: '', location: '' };
        const pillTxt = (e) => e.innerText.trim().replace(/\s+/g, ' ');
        const drawCardContents = (photoImg) => {
          // Background gradient
          const bgGrad = cctx.createLinearGradient(0, 0, cw, ch);
          bgGrad.addColorStop(0, '#0b0f1a');
          bgGrad.addColorStop(0.55, '#1a1330');
          bgGrad.addColorStop(1, '#100b1c');
          cctx.fillStyle = bgGrad;
          cctx.fillRect(0, 0, cw, ch);

          // Soft radial glow accent (top-right)
          const glow = cctx.createRadialGradient(cw - 120, 90, 10, cw - 120, 90, 320);
          glow.addColorStop(0, 'rgba(224, 184, 79,0.16)');
          glow.addColorStop(1, 'rgba(224, 184, 79,0)');
          cctx.fillStyle = glow;
          cctx.fillRect(0, 0, cw, ch);

          // Outer gold double border
          cctx.strokeStyle = '#e0b84f';
          cctx.lineWidth = 3;
          roundRect(14, 14, cw - 28, ch - 28, 22);
          cctx.stroke();
          cctx.strokeStyle = 'rgba(224, 184, 79,0.35)';
          cctx.lineWidth = 1;
          roundRect(24, 24, cw - 48, ch - 48, 16);
          cctx.stroke();

          // Header gold accent bar
          const headerGrad = cctx.createLinearGradient(50, 0, cw - 50, 0);
          headerGrad.addColorStop(0, '#e0b84f');
          headerGrad.addColorStop(1, '#ff6b9d');
          cctx.fillStyle = headerGrad;
          roundRect(50, 48, cw - 100, 6, 3);
          cctx.fill();

          // Circular profile photo with gold ring
          const photoCX = 150, photoCY = 190, photoR = 95;
          cctx.save();
          cctx.beginPath();
          cctx.arc(photoCX, photoCY, photoR + 6, 0, Math.PI * 2);
          const ringGrad = cctx.createLinearGradient(photoCX - photoR, photoCY - photoR, photoCX + photoR, photoCY + photoR);
          ringGrad.addColorStop(0, '#e0b84f');
          ringGrad.addColorStop(1, '#ff6b9d');
          cctx.fillStyle = ringGrad;
          cctx.fill();
          cctx.restore();

          cctx.save();
          cctx.beginPath();
          cctx.arc(photoCX, photoCY, photoR, 0, Math.PI * 2);
          cctx.closePath();
          cctx.clip();
          if (photoImg) {
            const size = Math.min(photoImg.width, photoImg.height);
            const sx = (photoImg.width - size) / 2;
            const sy = (photoImg.height - size) / 2;
            cctx.drawImage(photoImg, sx, sy, size, size, photoCX - photoR, photoCY - photoR, photoR * 2, photoR * 2);
          } else {
            cctx.fillStyle = '#2a2140';
            cctx.fillRect(photoCX - photoR, photoCY - photoR, photoR * 2, photoR * 2);
            cctx.fillStyle = '#e0b84f';
            cctx.font = 'bold 60px sans-serif';
            cctx.textAlign = 'center';
            cctx.fillText(cName.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase(), photoCX, photoCY + 20);
            cctx.textAlign = 'left';
          }
          cctx.restore();

          // Name & title beside photo
          cctx.fillStyle = '#e0b84f';
          cctx.font = 'bold 34px sans-serif';
          cctx.fillText(cName, 290, 130, 680);

          cctx.fillStyle = '#f5e6c8';
          cctx.font = '19px sans-serif';
          cctx.fillText(cTitle, 290, 165, 680);

          cctx.fillStyle = 'rgba(255,255,255,0.55)';
          cctx.font = '15px sans-serif';
          cctx.fillText(ZI.tagline, 290, 195, 680);

          // Divider line under photo/name row
          cctx.strokeStyle = 'rgba(224, 184, 79,0.25)';
          cctx.lineWidth = 1;
          cctx.beginPath();
          cctx.moveTo(50, 310);
          cctx.lineTo(cw - 50, 310);
          cctx.stroke();

          // Contact column (left)
          cctx.fillStyle = '#e0b84f';
          cctx.font = 'bold 15px sans-serif';
          cctx.fillText('CONTACT', 50, 345);

          cctx.fillStyle = '#eef2f8';
          cctx.font = '17px sans-serif';
          const contactLines = Array.from(document.querySelectorAll('.contact-pills .pill')).map(pillTxt).slice(0, 3);
          contactLines.push('WhatsApp: ' + window.zarWaPhone(''));
          contactLines.push('Facebook: ' + window.zarLink('facebook', '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''));
          contactLines.splice(4);
          contactLines.forEach((line, i) => {
            cctx.fillStyle = '#e0b84f';
            cctx.beginPath();
            cctx.arc(56, 378 + i * 32 - 5, 3, 0, Math.PI * 2);
            cctx.fill();
            cctx.fillStyle = '#eef2f8';
            cctx.fillText(line, 72, 382 + i * 32, 400);
          });

          // Banking column (right)
          cctx.fillStyle = '#e0b84f';
          cctx.font = 'bold 15px sans-serif';
          cctx.fillText('BANK & MOBILE BANKING', 520, 345);

          cctx.fillStyle = '#eef2f8';
          cctx.font = '17px sans-serif';
          const bankLines = Array.from(document.querySelectorAll('.bank-card, .mobile-bank-pills span')).map(pillTxt).filter(Boolean).slice(0, 4);
          bankLines.forEach((line, i) => {
            cctx.fillStyle = '#e0b84f';
            cctx.beginPath();
            cctx.arc(526, 378 + i * 32 - 5, 3, 0, Math.PI * 2);
            cctx.fill();
            cctx.fillStyle = '#eef2f8';
            cctx.fillText(line, 542, 382 + i * 32, 400);
          });

          // Footer strip
          cctx.strokeStyle = 'rgba(224, 184, 79,0.25)';
          cctx.lineWidth = 1;
          cctx.beginPath();
          cctx.moveTo(50, ch - 70);
          cctx.lineTo(cw - 50, ch - 70);
          cctx.stroke();

          cctx.fillStyle = 'rgba(224, 184, 79,0.7)';
          cctx.font = '14px sans-serif';
          cctx.fillText('Digital Business Card', 50, ch - 42);

          cctx.fillStyle = 'rgba(255,255,255,0.4)';
          cctx.font = '13px sans-serif';
          cctx.textAlign = 'right';
          cctx.fillText(ZI.location, cw - 50, ch - 42);
          cctx.textAlign = 'left';

          const link = document.createElement('a');
          link.download = cName.replace(/[^A-Za-z0-9]+/g, '_') + '_Card.png';
          link.href = cardCanvas.toDataURL('image/png');
          link.click();
        };

        const profileEl = document.querySelector('.profile-img');
        const photoSrc = profileEl ? profileEl.getAttribute('src') : null;
        if (photoSrc) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => drawCardContents(img);
          img.onerror = () => drawCardContents(null);
          img.src = photoSrc;
        } else {
          drawCardContents(null);
        }
      });
    }

    // FEATURE I (auto time-of-day theme) removed: default is always light, dark only on click

    // FEATURE J: Quick Section Navigation — dynamically built (does not alter the original markup),
    // tags key sections at runtime, then renders a sticky jump-to pill bar with active-section highlighting.
    (function setupQuickNav() {
      const findSectionByLabel = (labelEn) => {
        const titleSpan = Array.from(document.querySelectorAll('.section-title span[data-en]'))
          .find(span => span.getAttribute('data-en') === labelEn);
        return titleSpan ? titleSpan.closest('section') : null;
      };

      const navMap = [
        { id: 'aboutSection', icon: 'fa-user-tag', en: 'About', bn: 'পরিচিতি', existing: true },
        { label: 'Personal Information', id: 'navPersonalInfo', icon: 'fa-user-circle', en: 'Info', bn: 'তথ্য' },
        { label: 'Educational Qualification', id: 'navEducation', icon: 'fa-graduation-cap', en: 'Education', bn: 'শিক্ষা' },
        { label: 'Skills & Expertise', id: 'navSkills', icon: 'fa-cogs', en: 'Skills', bn: 'দক্ষতা' },
        { id: 'contactSection', icon: 'fa-address-card', en: 'Contact', bn: 'যোগাযোগ', existing: true }
      ];

      const pillsHtml = [];
      navMap.forEach(item => {
        let sectionEl;
        if (item.existing) {
          sectionEl = document.getElementById(item.id);
        } else {
          sectionEl = findSectionByLabel(item.label);
          if (sectionEl && !sectionEl.id) sectionEl.id = item.id;
        }
        if (sectionEl) {
          pillsHtml.push(`<button data-nav-target="${item.id}"><i class="fas ${item.icon}"></i><span data-en="${item.en}" data-bn="${item.bn}">${item.en}</span></button>`);
        }
      });

      if (!pillsHtml.length) return;

      const navBar = document.createElement('div');
      navBar.className = 'quick-nav-bar';
      navBar.id = 'quickNavPills';
      navBar.innerHTML = pillsHtml.join('');

      const extraBar = document.querySelector('.extra-features-bar');
      if (extraBar && extraBar.parentNode) {
        extraBar.parentNode.insertBefore(navBar, extraBar.nextSibling);
      }

      const navLinks = Array.from(navBar.querySelectorAll('[data-nav-target]'));
      navLinks.forEach(link => {
        link.addEventListener('click', () => {
          const target = document.getElementById(link.getAttribute('data-nav-target'));
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });

      const sectionEls = navLinks
        .map(link => document.getElementById(link.getAttribute('data-nav-target')))
        .filter(Boolean);

      if ('IntersectionObserver' in window && sectionEls.length) {
        const observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              const activeLink = navBar.querySelector(`[data-nav-target="${entry.target.id}"]`);
              navLinks.forEach(l => l.classList.remove('active-nav'));
              if (activeLink) activeLink.classList.add('active-nav');
            }
          });
        }, { rootMargin: '-40% 0px -50% 0px', threshold: 0 });

        sectionEls.forEach(sec => observer.observe(sec));
      }
    })();

    // FEATURE E: Keyboard Shortcuts for Lightbox (Esc to close, Arrow keys to navigate)
    document.addEventListener('keydown', (e) => {
      const lightboxModal = document.getElementById('lightboxModal');
      if (!lightboxModal || !lightboxModal.classList.contains('active')) return;

      if (e.key === 'Escape') {
        document.getElementById('lightboxClose')?.click();
      } else if (e.key === 'ArrowRight') {
        document.getElementById('nextSlideBtn')?.click();
      } else if (e.key === 'ArrowLeft') {
        document.getElementById('prevSlideBtn')?.click();
      } else if (e.key === ' ') {
        e.preventDefault();
        document.getElementById('playPauseBtn')?.click();
      }
    });

    // FEATURE F: Last Updated Strip (appended after the existing footer)
    const biodataContainer = document.getElementById('biodataContainer');
    if (biodataContainer) {
      const strip = document.createElement('div');
      strip.className = 'last-updated-strip';
      const now = new Date();
      const formatted = now.toLocaleDateString(currentLang === 'bn' ? 'bn-BD' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      strip.innerText = tr('lastVisit') + formatted;
      biodataContainer.appendChild(strip);
      window.addEventListener('zarlang', () => {
        strip.innerText = tr('lastVisit') + now.toLocaleDateString(currentLang === 'bn' ? 'bn-BD' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      });
    }
  });
