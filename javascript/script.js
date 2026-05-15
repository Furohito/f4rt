// ─── STATE ──────────────────────────────────────
let supabaseClient = null;
let sounds = [];
let currentSound = null;
let currentPage = 'library';
let isPlaying = false;
let isLooping = false;
const pendingUploads = [];

// ─── INIT ────────────────────────────────────────
// FIX: Hapus kurung kurawal dobel "}}" yang menyebabkan syntax error fatal
// FIX: Hapus event listener "btn-connect" yang tidak ada di HTML
// FIX: Hapus fungsi initApp() duplikat — cukup init() saja
function init() {
    try {
        // Cek apakah config sudah diisi
        if (!SUPABASE_URL || SUPABASE_URL.includes('GANTI_DENGAN') ||
            !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.includes('GANTI_DENGAN')) {
            showToast('Isi SUPABASE_URL dan SUPABASE_ANON_KEY di config.js dulu', 'error');
            return;
        }
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('✅ Supabase initialized');
        setupEventListeners();
        navigateTo('library');
        renderSounds();
        loadSounds();
        updateRateLimitInfo();
    } catch (e) {
        console.error('Init error:', e);
        showToast('Gagal konek ke Supabase: ' + e.message, 'error');
    }
}

document.addEventListener('DOMContentLoaded', init);

// ─── RATE LIMIT ──────────────────────────────────
function getUploadHistory() {
    return JSON.parse(localStorage.getItem('sonicbase_uploads') || '[]')
        .filter(t => Date.now() - t < RATE_LIMIT_WINDOW_MS);
}
function checkRateLimit() {
    const r = getUploadHistory();
    if (r.length >= RATE_LIMIT_MAX) {
        const m = Math.ceil((RATE_LIMIT_WINDOW_MS - (Date.now() - r[0])) / 60000);
        return { allowed: false, remaining: 0, resetIn: m };
    }
    return { allowed: true, remaining: RATE_LIMIT_MAX - r.length, resetIn: 0 };
}
function recordUpload() {
    const h = getUploadHistory();
    h.push(Date.now());
    localStorage.setItem('sonicbase_uploads', JSON.stringify(h));
}
function updateRateLimitInfo() {
    const info = checkRateLimit();
    const el = document.getElementById('rate-limit-info');
    if (!el) return info;
    info.allowed
        ? (el.textContent = `Remaining: ${info.remaining} upload${info.remaining !== 1 ? 's' : ''} this hour`, el.classList.remove('text-error'))
        : (el.textContent = `Limit reached. Wait ${info.resetIn} min`, el.classList.add('text-error'));
    return info;
}

// ─── DOM REFERENCES ───────────────────────────────
const $ = id => document.getElementById(id);
const audioPlayer = $('audio-player');
const soundList = $('sound-list');
const emptyState = $('empty-state');
const soundCountText = $('sound-count-text');
const repositoryList = $('repository-list');
const sidebarCount = $('sidebar-count');
const favoritesList = $('favorites-list');
const favoritesEmpty = $('favorites-empty');
const searchInput = $('search-input');
const searchInputMobile = $('search-input-mobile');
const playerTitle = $('player-title');
const playerCategory = $('player-category');
const playerCurrentTime = $('player-current-time');
const playerTotalTime = $('player-total-time');
const progressBar = $('progress-bar');
const progressThumb = $('progress-thumb');
const progressContainer = $('progress-container');
const btnPlay = $('btn-play');
const btnPrev = $('btn-prev');
const btnNext = $('btn-next');

const detailTitle = $('detail-title');
const detailDescriptionText = $('detail-description-text');
const detailDescription = $('detail-description');
const detailBreadcrumb = $('detail-breadcrumb');
const detailTags = $('detail-tags');
const detailWaveform = $('detail-waveform');
const detailDuration = $('detail-duration');
const btnToggleFavorite = $('btn-toggle-favorite');
const btnPlayDetail = $('btn-play-detail');
const detailBack = $('detail-back');
const dropZone = $('drop-zone');
const fileInput = $('file-input');
const btnBrowse = $('btn-browse');
const pendingPanel = $('pending-uploads');
const pendingListEl = $('pending-list');
const soundTitleInput = $('sound-title');
const soundDescriptionInput = $('sound-description');
const soundTagsInput = $('sound-tags');
const btnSaveSound = $('btn-save-sound');

// ─── NAVIGATION ──────────────────────────────────
function navigateTo(page) {
    currentPage = page;
    document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden'));
    const target = $(`page-${page}`);
    if (target) target.classList.remove('hidden');
    document.querySelectorAll('aside nav a').forEach(el => {
        el.classList.remove('text-primary', 'bg-primary/10', 'border-r-2', 'border-primary');
        el.classList.add('text-on-surface-variant');
    });
    const nav = $(`nav-${page}`);
    if (nav) {
        nav.classList.add('text-primary', 'bg-primary/10', 'border-r-2', 'border-primary');
        nav.classList.remove('text-on-surface-variant');
    }
    if (page === 'favorites') renderFavorites();
    if (page === 'add') updateRateLimitInfo();
}

function toggleSidebar() {
    const sb = $('sidebar');
    const ov = $('sidebar-overlay');
    const open = !sb.classList.contains('-translate-x-full');
    sb.classList.toggle('-translate-x-full', open);
    ov.classList.toggle('hidden', open);
}

// ─── EVENT LISTENERS ────────────────────────────
// FIX: Ganti navLibrary/navFavorites (variabel tidak terdefinisi)
//      menjadi $('nav-library') / $('nav-favorites') yang benar
function setupEventListeners() {
    try {
        $('menu-toggle').addEventListener('click', toggleSidebar);
        $('sidebar-close').addEventListener('click', toggleSidebar);

        // FIX: Gunakan $('nav-library') bukan navLibrary (undefined)
        $('nav-library').addEventListener('click', e => {
            e.preventDefault();
            navigateTo('library');
            if (window.innerWidth < 1024) toggleSidebar();
        });
        // FIX: Gunakan $('nav-favorites') bukan navFavorites (undefined)
        $('nav-favorites').addEventListener('click', e => {
            e.preventDefault();
            navigateTo('favorites');
            if (window.innerWidth < 1024) toggleSidebar();
        });

        detailBack.addEventListener('click', e => { e.preventDefault(); navigateTo('library'); });
        searchInput.addEventListener('input', () => {
            if (searchInputMobile) searchInputMobile.value = searchInput.value;
            renderSounds();
        });
        if (searchInputMobile) searchInputMobile.addEventListener('input', () => {
            searchInput.value = searchInputMobile.value;
            renderSounds();
        });
        document.addEventListener('keydown', e => {
            if (e.code === 'Space' && e.target === document.body) {
                e.preventDefault();
                togglePlay();
            }
        });
        btnPlay.addEventListener('click', togglePlay);
        btnPrev.addEventListener('click', playPrev);
        btnNext.addEventListener('click', playNext);
        audioPlayer.addEventListener('timeupdate', updateProgress);
        audioPlayer.addEventListener('loadedmetadata', () => {
            playerTotalTime.textContent = formatTime(audioPlayer.duration);
        });
        $('btn-loop').addEventListener('click', toggleLoop);
        audioPlayer.addEventListener('ended', () => {
            isPlaying = false;
            updatePlayButton();
            if (isLooping) {
                audioPlayer.currentTime = 0;
                audioPlayer.play();
                isPlaying = true;
                updatePlayButton();
            } else {
                playNext();
            }
        });
        let seeking = false;
        function seekFromEvent(e) {
            if (!audioPlayer.duration) return;
            const rect = progressContainer.getBoundingClientRect();
            const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
            const pct = Math.max(0, Math.min(1, x / rect.width));
            audioPlayer.currentTime = pct * audioPlayer.duration;
        }
        progressContainer.addEventListener('mousedown', e => { e.preventDefault(); seeking = true; seekFromEvent(e); });
        document.addEventListener('mousemove', e => { if (seeking) seekFromEvent(e); });
        document.addEventListener('mouseup', () => { seeking = false; });
        progressContainer.addEventListener('touchstart', e => { seeking = true; seekFromEvent(e); }, { passive: true });
        document.addEventListener('touchmove', e => { if (seeking) seekFromEvent(e); }, { passive: true });
        document.addEventListener('touchend', () => { seeking = false; });
        btnBrowse.addEventListener('click', () => fileInput.click());
        dropZone.addEventListener('click', e => { if (e.target !== btnBrowse) fileInput.click(); });
        dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('border-primary'); });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-primary'));
        dropZone.addEventListener('drop', e => {
            e.preventDefault();
            dropZone.classList.remove('border-primary');
            handleFiles(e.dataTransfer.files);
        });
        fileInput.addEventListener('change', e => { handleFiles(e.target.files); fileInput.value = ''; });
        btnSaveSound.addEventListener('click', saveSound);
        $('btn-upload').addEventListener('click', () => {
            navigateTo('add');
            if (window.innerWidth < 1024) toggleSidebar();
        });
        $('header-upload').addEventListener('click', () => navigateTo('add'));
        const mu = $('header-upload-mobile');
        if (mu) mu.addEventListener('click', () => navigateTo('add'));
        btnToggleFavorite.addEventListener('click', toggleDetailFavorite);
        btnPlayDetail.addEventListener('click', () => { if (currentSound) playSound(currentSound); });
        $('btn-delete-detail').addEventListener('click', () => { if (currentSound) deleteSound(currentSound.id); });
        $('btn-download-detail').addEventListener('click', downloadSound);
    } catch (e) {
        console.error('Event setup error:', e);
    }
}

// ─── FILE UPLOAD ─────────────────────────────────
function handleFiles(files) {
    const rl = checkRateLimit();
    if (!rl.allowed) { showToast(`Rate limit reached. Tunggu ${rl.resetIn} menit.`, 'warning'); return; }
    const af = Array.from(files).filter(f => f.type.startsWith('audio/'));
    if (!af.length) { showToast('Hanya file audio yang diizinkan (MP3, WAV, OGG, dll.)', 'warning'); return; }
    const tu = af.slice(0, rl.remaining);
    if (af.length > rl.remaining) showToast(`Hanya ${rl.remaining} upload lagi tersisa.`, 'warning');
    for (const f of tu) pendingUploads.push({ id: Date.now() + Math.random(), file: f, status: 'waiting', progress: 0, url: null });
    if (!soundTitleInput.value && tu.length) soundTitleInput.value = tu[0].name.replace(/\.[^/.]+$/, '');
    renderPendingUploads();
    updateSaveButton();
    processNextUpload();
}

function renderPendingUploads() {
    if (!pendingUploads.length) { pendingPanel.classList.add('hidden'); return; }
    pendingPanel.classList.remove('hidden');
    pendingListEl.innerHTML = pendingUploads.map((u, i) => `
        <div class="bg-white/5 border border-white/10 p-3 lg:p-4 flex flex-col gap-2">
            <div class="flex justify-between items-start">
                <div class="min-w-0 flex-1">
                    <p class="font-body-sm font-semibold truncate text-sm">${u.file.name}</p>
                    <p class="font-meta-data text-[10px] text-on-surface-variant uppercase mt-0.5">${formatFileSize(u.file.size)}</p>
                </div>
                ${u.status === 'waiting' || u.status === 'error'
                    ? `<span class="material-symbols-outlined text-on-surface-variant cursor-pointer hover:text-error text-lg" onclick="pendingUploads.splice(${i},1);renderPendingUploads();updateSaveButton();">cancel</span>`
                    : ''}
            </div>
            <div class="w-full bg-white/10 h-1 rounded-full overflow-hidden">
                <div class="h-full rounded-full transition-all duration-300 ${u.status === 'error' ? 'bg-error' : 'bg-primary'}" style="width:${u.progress}%"></div>
            </div>
            <div class="flex justify-between font-meta-data text-[10px]">
                <span class="${u.status === 'error' ? 'text-error' : 'text-primary'}">${u.status === 'waiting' ? 'WAITING...' : u.status === 'uploading' ? 'UPLOADING...' : u.status === 'done' ? 'DONE ✓' : 'FAILED ✗'}</span>
                <span class="text-on-surface-variant">${u.progress}%</span>
            </div>
        </div>
    `).join('');
}

async function processNextUpload() {
    if (!supabaseClient) { showToast('Supabase belum terkoneksi. Cek config.js.', 'error'); return; }
    const next = pendingUploads.find(u => u.status === 'waiting');
    if (!next) return;
    next.status = 'uploading';
    renderPendingUploads();
    try {
        const fn = `${Date.now()}_${next.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error } = await supabaseClient.storage
            .from(SUPABASE_STORAGE_BUCKET)
            .upload(fn, next.file, { cacheControl: '3600', upsert: false });
        if (error) throw error;
        const { data: urlData } = supabaseClient.storage
            .from(SUPABASE_STORAGE_BUCKET)
            .getPublicUrl(fn);
        next.progress = 100;
        next.status = 'done';
        next.url = urlData.publicUrl;
        next.fileName = fn;
        recordUpload();
        updateRateLimitInfo();
        renderPendingUploads();
        updateSaveButton();
        processNextUpload();
    } catch (e) {
        next.status = 'error';
        next.progress = 0;
        renderPendingUploads();
        updateSaveButton();
        console.error('Upload error:', e);
        showToast('Upload gagal: ' + (e.message || 'Unknown error'), 'error');
        console.log('Pastikan: 1. Bucket "sounds" sudah dibuat 2. Policy storage sudah diset 3. Koneksi internet aktif');
    }
}

function updateSaveButton() {
    const hasUploaded = pendingUploads.some(u => u.status === 'done');
    const hasPending = pendingUploads.some(u => u.status === 'waiting' || u.status === 'uploading');
    btnSaveSound.disabled = !hasUploaded || hasPending;
    btnSaveSound.style.opacity = btnSaveSound.disabled ? '0.5' : '1';
    btnSaveSound.style.cursor = btnSaveSound.disabled ? 'not-allowed' : 'pointer';
}

// ─── CRUD ─────────────────────────────────────────
async function loadSounds() {
    if (!supabaseClient) return;
    try {
        const { data, error } = await supabaseClient
            .from('sounds')
            .select('*')
            .order('created_at', { ascending: false });
        if (error) {
            console.error('Load sounds error:', error);
            if (error.message.includes('does not exist')) {
                showToast('Table "sounds" belum ada! Jalankan SQL dari README Langkah 4.', 'error');
            }
            return;
        }
        sounds = data || [];
        renderSounds();
        renderRepositoryList();
    } catch (e) { console.error(e); }
}

async function saveSound() {
    const title = soundTitleInput.value.trim();
    const desc = soundDescriptionInput.value.trim();
    const tags = soundTagsInput.value.trim();
    const uploaded = pendingUploads.filter(u => u.status === 'done' && u.url);
    if (!uploaded.length) { showToast('Tidak ada file yang berhasil diupload', 'warning'); return; }
    if (!title) { showToast('Isi judul sound dulu', 'warning'); soundTitleInput.focus(); return; }
    for (const item of uploaded) {
        const st = uploaded.length > 1 ? `${title} - ${item.file.name.replace(/\.[^/.]+$/, '')}` : title;
        const { error } = await supabaseClient.from('sounds').insert([{
            title: st,
            audio_url: item.url,
            description: desc,
            tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
            is_favorite: false
        }]);
        if (error) {
            showToast('Gagal simpan: ' + error.message, 'error');
            console.error(error);
            return;
        }
    }
    soundTitleInput.value = '';
    soundDescriptionInput.value = '';
    soundTagsInput.value = '';
    pendingUploads.length = 0;
    renderPendingUploads();
    updateSaveButton();
    showToast('Tersimpan!', 'success');
    loadSounds();
    navigateTo('library');
}

async function deleteSound(id) {
    const ok = await showConfirm('Hapus sound ini? Tindakan ini tidak bisa dibatalkan.');
    if (!ok) return;
    try {
        await supabaseClient.from('sounds').delete().eq('id', id);
        if (currentSound && currentSound.id === id) {
            currentSound = null;
            audioPlayer.pause();
            audioPlayer.src = '';
            isPlaying = false;
            updatePlayButton();
            if (playerTitle) { playerTitle.textContent = 'No track'; updateMarquee(); }
            if (playerCategory) playerCategory.textContent = '---';
        }
        loadSounds();
        showToast('Sound berhasil dihapus', 'success');
        navigateTo('library');
    } catch (e) { console.error(e); }
}

async function toggleFavorite(id) {
    const s = sounds.find(x => x.id === id);
    if (!s || !supabaseClient) return;
    try {
        await supabaseClient.from('sounds').update({ is_favorite: !s.is_favorite }).eq('id', id);
        loadSounds();
    } catch (e) { console.error(e); }
}

// ─── RENDER ───────────────────────────────────────
function renderSounds() {
    const term = searchInput ? searchInput.value.toLowerCase() : '';
    const filtered = term ? sounds.filter(s =>
        s.title.toLowerCase().includes(term) ||
        (s.description || '').toLowerCase().includes(term) ||
        (s.tags || []).some(t => t.toLowerCase().includes(term))
    ) : sounds;

    if (soundCountText) soundCountText.textContent = `${sounds.length} sound${sounds.length !== 1 ? 's' : ''} in library`;

    if (!filtered.length) {
        if (soundList) soundList.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }
    if (emptyState) emptyState.classList.add('hidden');
    if (!soundList) return;

    soundList.innerHTML = filtered.map(s => `
        <div class="group flex items-center gap-3 lg:gap-4 p-3 bg-surface-container border border-transparent hover:border-white/10 hover:bg-white/5 rounded-lg transition-all cursor-pointer" onclick="playSoundById(${s.id})">
            <button class="w-9 h-9 lg:w-10 lg:h-10 flex-shrink-0 flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors play-btn" data-id="${s.id}">
                <span class="material-symbols-outlined text-xl">play_arrow</span>
            </button>
            <div class="flex-1 min-w-0">
                <p class="font-body-sm font-bold text-on-surface truncate text-sm lg:text-base">${s.title}</p>
                <p class="font-meta-data text-meta-data text-on-surface-variant truncate hidden sm:block">${s.description || 'No description'}</p>
            </div>
            <div class="flex items-center gap-2 lg:gap-4">
                <button class="material-symbols-outlined ${s.is_favorite ? 'text-secondary' : 'text-on-surface-variant'} hover:text-secondary transition-all text-xl fav-btn" data-id="${s.id}" style="font-variation-settings:'FILL' ${s.is_favorite ? 1 : 0}">favorite</button>
                <button class="material-symbols-outlined text-on-surface-variant hover:text-primary transition-all text-xl" onclick="event.stopPropagation();showDetail(${s.id})">more_vert</button>
            </div>
        </div>
    `).join('');

    soundList.querySelectorAll('.play-btn').forEach(b => b.addEventListener('click', e => {
        e.stopPropagation();
        const s = sounds.find(x => x.id === parseInt(b.dataset.id));
        if (s) playSound(s);
    }));
    soundList.querySelectorAll('.fav-btn').forEach(b => b.addEventListener('click', e => {
        e.stopPropagation();
        toggleFavorite(parseInt(b.dataset.id));
    }));
}

function renderRepositoryList() {
    if (sidebarCount) sidebarCount.textContent = sounds.length;
    if (!repositoryList) return;
    repositoryList.innerHTML = sounds.length
        ? sounds.slice(0, 10).map(s => `
            <div class="bg-white/5 border border-white/10 p-3 flex flex-col gap-2">
                <div class="flex justify-between items-start">
                    <p class="font-body-sm font-semibold truncate text-sm">${s.title}</p>
                    <span class="material-symbols-outlined text-on-surface-variant cursor-pointer hover:text-primary text-lg" onclick="event.stopPropagation();showDetail(${s.id})">open_in_new</span>
                </div>
                <div class="flex justify-between font-meta-data text-[10px] text-on-surface-variant">
                    <span class="text-primary">STORAGE</span>
                    <button class="text-primary/70 hover:text-primary hover:underline" onclick="showDetail(${s.id})">VIEW</button>
                </div>
            </div>
        `).join('')
        : '<p class="text-on-surface-variant/50 text-sm text-center py-8">No sounds</p>';
}

function renderFavorites() {
    const fav = sounds.filter(s => s.is_favorite);
    if (!fav.length) {
        if (favoritesList) favoritesList.innerHTML = '';
        if (favoritesEmpty) favoritesEmpty.classList.remove('hidden');
        return;
    }
    if (favoritesEmpty) favoritesEmpty.classList.add('hidden');
    if (!favoritesList) return;
    favoritesList.innerHTML = fav.map(s => `
        <div class="group flex items-center gap-3 p-3 bg-surface-container border border-transparent hover:border-white/10 hover:bg-white/5 rounded-lg transition-all cursor-pointer" onclick="playSoundById(${s.id})">
            <button class="w-9 h-9 flex-shrink-0 flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors play-btn" data-id="${s.id}">
                <span class="material-symbols-outlined text-xl" style="font-variation-settings:'FILL' 1">play_arrow</span>
            </button>
            <div class="flex-1 min-w-0">
                <p class="font-body-sm font-bold text-on-surface truncate">${s.title}</p>
                <p class="font-meta-data text-meta-data text-on-surface-variant truncate">${s.description || 'No description'}</p>
            </div>
            <button class="material-symbols-outlined text-on-surface-variant hover:text-primary transition-all text-xl" onclick="event.stopPropagation();showDetail(${s.id})">more_vert</button>
            <button class="material-symbols-outlined text-error transition-all text-xl fav-btn" data-id="${s.id}">heart_minus</button>
        </div>
    `).join('');
    favoritesList.querySelectorAll('.play-btn').forEach(b => b.addEventListener('click', e => {
        e.stopPropagation();
        const s = sounds.find(x => x.id === parseInt(b.dataset.id));
        if (s) playSound(s);
    }));
    favoritesList.querySelectorAll('.fav-btn').forEach(b => b.addEventListener('click', e => {
        e.stopPropagation();
        toggleFavorite(parseInt(b.dataset.id));
    }));
}

function showDetail(id) {
    const s = sounds.find(x => x.id === id);
    if (!s) return;
    currentSound = s;
    if (detailTitle) detailTitle.textContent = s.title;
    if (detailDescriptionText) detailDescriptionText.textContent = s.description || '';
    if (detailDescription) detailDescription.textContent = s.description || 'No description provided.';
    if (detailBreadcrumb) detailBreadcrumb.textContent = s.title.toUpperCase();
    if (detailDuration) detailDuration.textContent = s.duration || '0:00';
    if (detailTags) detailTags.innerHTML = s.tags && s.tags.length
        ? s.tags.map(t => `<span class="px-3 py-1 bg-surface-container-highest font-meta-data text-meta-data text-on-surface-variant border border-white/5 text-xs">${t.toUpperCase()}</span>`).join('')
        : '<span class="font-meta-data text-meta-data text-on-surface-variant/50 text-xs">No tags</span>';
    if (detailWaveform) detailWaveform.innerHTML = Array(30).fill(0).map(() =>
        `<div class="flex-1 bg-primary-container opacity-60" style="height:${Math.floor(Math.random() * 80) + 20}%"></div>`
    ).join('');
    const similar = sounds.filter(x => x.id !== s.id).slice(0, 3);
    const similarEl = $('similar-sounds');
    if (similarEl) similarEl.innerHTML = similar.length
        ? similar.map(x => `
            <div class="flex items-center gap-3 p-2 hover:bg-white/5 transition-colors cursor-pointer rounded" onclick="showDetail(${x.id})">
                <div class="w-9 h-9 bg-surface-container-highest flex items-center justify-center rounded flex-shrink-0">
                    <span class="material-symbols-outlined text-on-surface-variant text-lg">music_note</span>
                </div>
                <div class="min-w-0"><p class="font-label-caps text-label-caps text-on-surface truncate text-xs">${x.title}</p></div>
            </div>
        `).join('')
        : '<p class="font-meta-data text-meta-data text-on-surface-variant/50 text-xs">No similar sounds</p>';
    if (btnToggleFavorite) {
        const icon = btnToggleFavorite.querySelector('.material-symbols-outlined');
        if (icon) {
            if (s.is_favorite) {
                icon.style.fontVariationSettings = "'FILL' 1";
                icon.classList.add('text-secondary');
                icon.classList.remove('text-on-surface-variant');
            } else {
                icon.style.fontVariationSettings = "'FILL' 0";
                icon.classList.remove('text-secondary');
                icon.classList.add('text-on-surface-variant');
            }
        }
    }
    navigateTo('detail');
}

function toggleDetailFavorite() {
    if (!currentSound) return;
    const newState = !currentSound.is_favorite;
    toggleFavorite(currentSound.id);
    if (!btnToggleFavorite) return;
    const icon = btnToggleFavorite.querySelector('.material-symbols-outlined');
    if (!icon) return;
    if (newState) {
        icon.style.fontVariationSettings = "'FILL' 1";
        icon.classList.add('text-secondary');
        icon.classList.remove('text-on-surface-variant');
    } else {
        icon.style.fontVariationSettings = "'FILL' 0";
        icon.classList.remove('text-secondary');
        icon.classList.add('text-on-surface-variant');
    }
}

// ─── PLAYER ───────────────────────────────────────
function playSound(s) {
    if (!s.audio_url) { showToast('URL audio tidak tersedia', 'error'); return; }
    currentSound = s;
    audioPlayer.src = s.audio_url;
    audioPlayer.play();
    isPlaying = true;
    if (playerTitle) { playerTitle.textContent = s.title; updateMarquee(); }
    if (playerCategory) playerCategory.textContent = s.description || '---';
    updatePlayButton();
}
function togglePlay() {
    if (!currentSound) return;
    isPlaying ? audioPlayer.pause() : audioPlayer.play();
    isPlaying = !isPlaying;
    updatePlayButton();
}
function updatePlayButton() {
    if (!btnPlay) return;
    const icon = btnPlay.querySelector('.material-symbols-outlined');
    if (!icon) return;
    icon.textContent = isPlaying ? 'pause' : 'play_arrow';
    icon.style.fontVariationSettings = isPlaying ? "'FILL' 1" : "'FILL' 0";
}
function playPrev() {
    if (!currentSound || !sounds.length) return;
    const i = sounds.findIndex(s => s.id === currentSound.id);
    playSound(sounds[i > 0 ? i - 1 : sounds.length - 1]);
}
function playNext() {
    if (!currentSound || !sounds.length) return;
    const i = sounds.findIndex(s => s.id === currentSound.id);
    playSound(sounds[i < sounds.length - 1 ? i + 1 : 0]);
}
function updateProgress() {
    if (!audioPlayer.duration) return;
    const pct = (audioPlayer.currentTime / audioPlayer.duration) * 100;
    if (progressBar) progressBar.style.width = `${pct}%`;
    if (progressThumb) progressThumb.style.left = `${pct}%`;
    if (playerCurrentTime) playerCurrentTime.textContent = formatTime(audioPlayer.currentTime);
}
function playSoundById(id) {
    const s = sounds.find(x => x.id === id);
    if (s) playSound(s);
}
function toggleLoop() {
    isLooping = !isLooping;
    audioPlayer.loop = isLooping;
    const btn = $('btn-loop');
    if (!btn) return;
    if (isLooping) {
        btn.style.fontVariationSettings = "'FILL' 1";
        btn.classList.add('text-primary');
        btn.classList.remove('text-on-surface-variant');
    } else {
        btn.style.fontVariationSettings = "'FILL' 0";
        btn.classList.remove('text-primary');
        btn.classList.add('text-on-surface-variant');
    }
}
function updateMarquee() {
    const wrap = playerTitle?.parentElement;
    const clone = $('player-title-clone');
    if (!wrap || !clone || !playerTitle) return;
    clone.textContent = playerTitle.textContent;
    requestAnimationFrame(() => {
        if (playerTitle.scrollWidth > wrap.clientWidth) {
            wrap.classList.add('active');
            playerTitle.classList.add('marquee-content');
            clone.classList.add('marquee-content');
        } else {
            wrap.classList.remove('active');
            playerTitle.classList.remove('marquee-content');
            clone.classList.remove('marquee-content');
        }
    });
}

async function downloadSound() {
    if (!currentSound || !currentSound.audio_url) return;
    try {
        showToast('Mengunduh...', 'info');
        const resp = await fetch(currentSound.audio_url);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = currentSound.title.replace(/[^a-zA-Z0-9_-]/g, '_') + '.mp3';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Download selesai', 'success');
    } catch (e) {
        showToast('Gagal download: ' + e.message, 'error');
    }
}

// ─── TOAST ────────────────────────────────────────
function showToast(message, type = 'info') {
    const el = $('toast');
    const msg = $('toast-message');
    const icon = $('toast-icon');
    if (!el || !msg) return;
    msg.textContent = message;
    const icons = { info: 'info', success: 'check_circle', error: 'error', warning: 'warning' };
    const colors = { info: 'text-primary', success: 'text-secondary', error: 'text-error', warning: 'text-[#ffb4ab]' };
    icon.textContent = icons[type] || 'info';
    icon.className = `material-symbols-outlined text-lg flex-shrink-0 ${colors[type] || colors.info}`;
    el.classList.remove('opacity-0', 'translate-y-[-12px]', 'pointer-events-none');
    el.classList.add('opacity-100', 'translate-y-0', 'pointer-events-auto');
    clearTimeout(el._t);
    el._t = setTimeout(() => {
        el.classList.remove('opacity-100', 'translate-y-0', 'pointer-events-auto');
        el.classList.add('opacity-0', 'translate-y-[-12px]', 'pointer-events-none');
    }, 4000);
}

// ─── CONFIRM ──────────────────────────────────────
function showConfirm(message) {
    return new Promise(resolve => {
        const overlay = $('confirm-overlay');
        const msgEl = $('confirm-message');
        const okBtn = $('confirm-ok');
        const cancelBtn = $('confirm-cancel');
        if (!overlay || !msgEl) { resolve(false); return; }
        msgEl.textContent = message;
        overlay.classList.remove('hidden');
        requestAnimationFrame(() => overlay.classList.remove('opacity-0'));
        overlay.classList.add('opacity-100');
        function cleanup(result) {
            overlay.classList.remove('opacity-100');
            overlay.classList.add('opacity-0');
            setTimeout(() => overlay.classList.add('hidden'), 200);
            resolve(result);
        }
        okBtn.onclick = () => cleanup(true);
        cancelBtn.onclick = () => cleanup(false);
        overlay.onclick = () => cleanup(false);
    });
}

// ─── HELPERS ─────────────────────────────────────
function formatTime(s) {
    if (isNaN(s)) return '0:00';
    return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
}
function formatFileSize(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
}