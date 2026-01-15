(function(){
'use strict';

// evita múltipla injeção
if(window.__mugcarAudioRecorderInstalled) return;
window.__mugcarAudioRecorderInstalled = true;

// ---------- MULTI-SUBCONTA CONFIG ----------
const LOCATION_CONFIG = {
    'Xb9gDxwxYhdqtprGcb5E': { name:'ZOI', pitToken:'pit-16d5abcd-16da-4638-81d5-0044a75b6578' },
    'cgrcdDk6fuaoP5KQ7scA': { name:'TOPCAR', pitToken:'pit-4b17f875-56b3-4ac8-b39c-5f639d6ad1a4' },
    'EJoBWKAGbBtYNTMkbLXD': { name:'MUGCAR', pitToken:'pit-d99a1f2a-0b59-42ef-95b7-ec0ef2260940' },
    'Wc3wencAfbxKbynASybx': { name:'CONSOLATIO', pitToken:'pit-c00efa97-cda5-46f7-8f8f-bc3dc9c154b7' }
};

// ---------- CONFIG ----------
const XPATH_CONTAINER = '//*[@id="composer-textarea"]/div/div/div[4]';
const RECORD_BUTTON_ID = 'btn-audio-record';
const TIMER_ID = 'btn-audio-timer';
const TOAST_CONTAINER_ID = 'audio-toast-container';
const MAX_RECORDING_SECONDS = 300; // 5 minutos

// Estados do botão
const BUTTON_STATES = {
    IDLE: 'idle',
    RECORDING: 'recording',
    PROCESSING: 'processing',
    SUCCESS: 'success',
    ERROR: 'error'
};

// ---------- estado ----------
let mediaRecorder = null;
let audioChunks = [];
let recording = false;
let timerInterval = null;
let seconds = 0;
let currentButtonState = BUTTON_STATES.IDLE;

// ---------- helpers ----------
function formatTime(s){
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return mins > 0 ? `${mins}:${String(secs).padStart(2,'0')}` : String(secs);
}

// ---------- estilos ----------
const style = document.createElement('style');
style.innerHTML = `
/* Botão de áudio */
#${RECORD_BUTTON_ID} {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background-color: #155EEF;
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: pointer;
    border: none;
    position: relative;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    font-size: 12px;
    color: white;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

#${RECORD_BUTTON_ID}:hover {
    transform: scale(1.05);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

#${RECORD_BUTTON_ID}:active {
    transform: scale(0.98);
}

/* Estado: IDLE */
#${RECORD_BUTTON_ID}.idle {
    background-color: #155EEF;
}

/* Estado: RECORDING */
#${RECORD_BUTTON_ID}.recording {
    background-color: #DC2626;
    animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
    0%, 100% {
        transform: scale(1);
        box-shadow: 0 2px 8px rgba(220, 38, 38, 0.3);
    }
    50% {
        transform: scale(1.05);
        box-shadow: 0 4px 16px rgba(220, 38, 38, 0.5);
    }
}

/* Estado: PROCESSING */
#${RECORD_BUTTON_ID}.processing {
    background-color: #F59E0B;
    cursor: wait;
}

#${RECORD_BUTTON_ID}.processing svg {
    display: none;
}

#${RECORD_BUTTON_ID}.processing::after {
    content: '';
    position: absolute;
    width: 14px;
    height: 14px;
    border: 2px solid white;
    border-top-color: transparent;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}

@keyframes spin {
    to { transform: rotate(360deg); }
}

/* Estado: SUCCESS */
#${RECORD_BUTTON_ID}.success {
    background-color: #10B981;
}

#${RECORD_BUTTON_ID}.success svg {
    display: none;
}

#${RECORD_BUTTON_ID}.success::after {
    content: '✓';
    position: absolute;
    font-size: 16px;
    font-weight: bold;
    color: white;
    animation: scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes scaleIn {
    from {
        transform: scale(0);
        opacity: 0;
    }
    to {
        transform: scale(1);
        opacity: 1;
    }
}

/* Estado: ERROR */
#${RECORD_BUTTON_ID}.error {
    background-color: #DC2626;
    animation: shake 0.5s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}

@keyframes shake {
    0%, 100% { transform: translateX(0); }
    10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
    20%, 40%, 60%, 80% { transform: translateX(4px); }
}

/* Timer */
#${RECORD_BUTTON_ID} #${TIMER_ID} {
    position: absolute;
    font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', monospace;
    font-size: 10px;
    font-weight: 600;
    color: white;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    letter-spacing: 0.5px;
}

/* Sistema de Toast */
#${TOAST_CONTAINER_ID} {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 999999;
    display: flex;
    flex-direction: column;
    gap: 12px;
    pointer-events: none;
}

.audio-toast {
    background: white;
    color: #1F2937;
    padding: 12px 16px;
    border-radius: 8px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.05);
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 280px;
    max-width: 400px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.5;
    pointer-events: auto;
    animation: slideInRight 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes slideInRight {
    from {
        transform: translateX(400px);
        opacity: 0;
    }
    to {
        transform: translateX(0);
        opacity: 1;
    }
}

.audio-toast.removing {
    animation: slideOutRight 0.3s cubic-bezier(0.4, 0, 1, 1) forwards;
}

@keyframes slideOutRight {
    to {
        transform: translateX(400px);
        opacity: 0;
    }
}

.audio-toast-icon {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
}

.audio-toast-message {
    flex: 1;
    font-weight: 500;
}

.audio-toast.success {
    background: #ECFDF5;
    color: #065F46;
    border-left: 4px solid #10B981;
}

.audio-toast.error {
    background: #FEF2F2;
    color: #991B1B;
    border-left: 4px solid #DC2626;
}

.audio-toast.warning {
    background: #FFFBEB;
    color: #92400E;
    border-left: 4px solid #F59E0B;
}

.audio-toast.info {
    background: #EFF6FF;
    color: #1E40AF;
    border-left: 4px solid #3B82F6;
}

/* Acessibilidade - Screen readers */
.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border-width: 0;
}

/* ========== AUDIO PREVIEW MODAL ========== */

/* Modal Overlay - Fullscreen backdrop */
.audio-modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(0, 0, 0, 0.7);
    backdrop-filter: blur(4px);
    z-index: 999998;
    display: flex;
    justify-content: center;
    align-items: center;
    opacity: 0;
    animation: fadeIn 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

@keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
}

.audio-modal-overlay.closing {
    animation: fadeOut 0.3s cubic-bezier(0.4, 0, 1, 1) forwards;
}

@keyframes fadeOut {
    to { opacity: 0; }
}

/* Modal Container */
.audio-modal-container {
    background: white;
    border-radius: 16px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(0, 0, 0, 0.1);
    max-width: 480px;
    width: 90%;
    padding: 24px;
    transform: scale(0.9);
    opacity: 0;
    animation: scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes scaleUp {
    from {
        transform: scale(0.9);
        opacity: 0;
    }
    to {
        transform: scale(1);
        opacity: 1;
    }
}

.audio-modal-container.closing {
    animation: scaleDown 0.3s cubic-bezier(0.4, 0, 1, 1) forwards;
}

@keyframes scaleDown {
    to {
        transform: scale(0.9);
        opacity: 0;
    }
}

/* Modal Header */
.audio-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
}

.audio-modal-title {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 20px;
    font-weight: 600;
    color: #1F2937;
    margin: 0;
}

.audio-modal-close {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: transparent;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    color: #6B7280;
}

.audio-modal-close:hover {
    background: rgba(0, 0, 0, 0.05);
}

.audio-modal-close:active {
    background: rgba(0, 0, 0, 0.1);
}

/* Audio Player Container */
.audio-player-container {
    background: #F9FAFB;
    border-radius: 12px;
    padding: 24px;
    margin-bottom: 24px;
}

/* Play/Pause Button */
.audio-play-btn {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: #155EEF;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 20px;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: 0 4px 12px rgba(21, 94, 239, 0.3);
    position: relative;
}

.audio-play-btn:hover {
    transform: scale(1.05);
    box-shadow: 0 6px 16px rgba(21, 94, 239, 0.4);
}

.audio-play-btn:active {
    transform: scale(0.98);
}

.audio-play-btn.playing {
    background: #DC2626;
    box-shadow: 0 4px 12px rgba(220, 38, 38, 0.3);
}

.audio-play-btn svg {
    position: absolute;
    transition: opacity 0.2s;
}

/* Progress Container */
.audio-progress-container {
    width: 100%;
}

.audio-progress-bar {
    position: relative;
    width: 100%;
    height: 6px;
    background: #E5E7EB;
    border-radius: 3px;
    cursor: pointer;
    margin-bottom: 8px;
}

.audio-progress-fill {
    position: absolute;
    height: 100%;
    background: #155EEF;
    border-radius: 3px;
    transition: width 0.1s linear;
    pointer-events: none;
}

.audio-progress-handle {
    position: absolute;
    width: 14px;
    height: 14px;
    background: #155EEF;
    border-radius: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: none;
}

.audio-progress-bar:hover .audio-progress-handle {
    opacity: 1;
}

/* Time Display */
.audio-time-display {
    display: flex;
    justify-content: space-between;
    font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', monospace;
    font-size: 12px;
    color: #6B7280;
    margin-top: 4px;
}

/* Modal Actions */
.audio-modal-actions {
    display: flex;
    gap: 12px;
}

.audio-support-content {
    color: #374151;
    font-size: 14px;
    line-height: 1.5;
    margin-bottom: 20px;
}

.audio-support-content p {
    margin: 0;
}

.audio-support-warning {
    background: #FFFBEB;
    border: 1px solid #F59E0B;
    border-radius: 8px;
    color: #92400E;
    font-size: 13px;
    line-height: 1.4;
    margin-bottom: 12px;
    padding: 10px 12px;
}

.audio-support-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 20px;
}

.audio-support-label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: #374151;
}

.audio-support-input,
.audio-support-textarea {
    border: 1px solid #D1D5DB;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 14px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #111827;
    background: white;
    transition: border-color 0.2s, box-shadow 0.2s;
}

.audio-support-input:focus,
.audio-support-textarea:focus {
    outline: none;
    border-color: #155EEF;
    box-shadow: 0 0 0 3px rgba(21, 94, 239, 0.15);
}

.audio-support-textarea {
    min-height: 90px;
    resize: vertical;
}

.audio-btn {
    flex: 1;
    height: 44px;
    border-radius: 8px;
    border: none;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.audio-btn:disabled {
    cursor: not-allowed;
    opacity: 0.6;
    box-shadow: none;
}

.audio-btn svg {
    width: 20px;
    height: 20px;
}

.audio-btn-secondary {
    background: white;
    color: #374151;
    border: 1px solid #D1D5DB;
}

.audio-btn-secondary:hover {
    background: #F9FAFB;
    border-color: #9CA3AF;
}

.audio-btn-secondary:active {
    background: #F3F4F6;
}

.audio-btn-primary {
    background: #155EEF;
    color: white;
}

.audio-btn-primary:hover {
    background: #1250D8;
    box-shadow: 0 4px 12px rgba(21, 94, 239, 0.3);
}

.audio-btn-primary:active {
    transform: scale(0.98);
}

.audio-btn-primary.loading {
    background: #F59E0B;
    cursor: wait;
    position: relative;
}

.audio-btn-primary.loading::after {
    content: '';
    position: absolute;
    width: 16px;
    height: 16px;
    border: 2px solid white;
    border-top-color: transparent;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}

/* Mobile Responsive */
@media (max-width: 480px) {
    .audio-modal-container {
        width: 95%;
        padding: 20px;
    }

    .audio-modal-title {
        font-size: 18px;
    }

    .audio-btn {
        font-size: 14px;
    }
}
`;
document.head.appendChild(style);

// ---------- Sistema de Toast ----------
function createToastContainer(){
    if(document.getElementById(TOAST_CONTAINER_ID)) return;
    const container = document.createElement('div');
    container.id = TOAST_CONTAINER_ID;
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    document.body.appendChild(container);
}

function showToast(message, type = 'info', duration = 3000){
    createToastContainer();
    const container = document.getElementById(TOAST_CONTAINER_ID);
    if(!container) return;

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    const toast = document.createElement('div');
    toast.className = `audio-toast ${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    toast.innerHTML = `
        <div class="audio-toast-icon">${icons[type] || icons.info}</div>
        <div class="audio-toast-message">${message}</div>
    `;

    container.appendChild(toast);

    // Anunciar para screen readers
    const announcement = document.createElement('div');
    announcement.className = 'sr-only';
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-live', 'polite');
    announcement.textContent = message;
    document.body.appendChild(announcement);

    setTimeout(() => announcement.remove(), 1000);

    // Remover toast após duração
    setTimeout(() => {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// ---------- Gerenciamento de Estados do Botão ----------
function setButtonState(btn, state){
    if(!btn) return;

    // Remover todos os estados anteriores
    Object.values(BUTTON_STATES).forEach(s => btn.classList.remove(s));

    // Adicionar novo estado
    btn.classList.add(state);
    currentButtonState = state;

    // Atualizar aria-label para acessibilidade
    const ariaLabels = {
        [BUTTON_STATES.IDLE]: 'Gravar áudio',
        [BUTTON_STATES.RECORDING]: 'Parar gravação e enviar',
        [BUTTON_STATES.PROCESSING]: 'Processando áudio...',
        [BUTTON_STATES.SUCCESS]: 'Áudio enviado com sucesso',
        [BUTTON_STATES.ERROR]: 'Erro ao enviar áudio'
    };

    btn.setAttribute('aria-label', ariaLabels[state] || 'Gravar áudio');

    // Desabilitar botão durante processamento
    if(state === BUTTON_STATES.PROCESSING){
        btn.disabled = true;
        btn.style.cursor = 'wait';
    } else {
        btn.disabled = false;
        btn.style.cursor = 'pointer';
    }
}

// ---------- criar botão ----------
function createButtonElement(){
    const btn = document.createElement('button');
    btn.id = RECORD_BUTTON_ID;
    btn.type = 'button';
    btn.className = BUTTON_STATES.IDLE;
    btn.setAttribute('aria-label','Gravar áudio');
    btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="white" width="16" height="16">
            <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 14 0h-2z"></path>
        </svg>
        <div id="${TIMER_ID}">0</div>
    `;
    return btn;
}

// ---------- contagem e animação ----------
function startVisualRecording(btn){
    recording = true;
    seconds = 0;
    setButtonState(btn, BUTTON_STATES.RECORDING);

    const timerEl = btn.querySelector('#' + TIMER_ID);
    if(timerEl) timerEl.textContent = '0';

    timerInterval = setInterval(()=>{
        seconds++;
        if(timerEl) timerEl.textContent = formatTime(seconds);

        // Limite de 5 minutos
        if(seconds >= MAX_RECORDING_SECONDS){
            showToast('Tempo máximo de gravação atingido (5 minutos)', 'warning', 4000);
            if(mediaRecorder && mediaRecorder.state !== 'inactive'){
                mediaRecorder.stop();
            }
        }
    }, 1000);
}

function stopVisualRecording(btn){
    recording = false;
    clearInterval(timerInterval);
    setButtonState(btn, BUTTON_STATES.PROCESSING);

    const timerEl = btn.querySelector('#' + TIMER_ID);
    if(timerEl) timerEl.textContent = '0';
}

// ---------- extrair IDs ----------
function extractIdsFromPath(){
    const parts = window.location.pathname.split('/').filter(Boolean);
    const locationIdx = parts.indexOf('location');
    const LOCATION_ID = locationIdx >= 0 && parts.length > locationIdx + 1 ? parts[locationIdx + 1] : null;

    // Extrair conversationId (página de conversas)
    const convIdx = parts.lastIndexOf('conversations');
    const CONVERSATION_ID = convIdx >= 0 && parts.length > convIdx + 1 ? parts[convIdx + 1] : null;

    // Extrair contactId (página de contatos: /contacts/detail/{contactId})
    const contactsIdx = parts.indexOf('contacts');
    const detailIdx = contactsIdx >= 0 ? parts.indexOf('detail', contactsIdx) : -1;
    const CONTACT_ID = detailIdx >= 0 && parts.length > detailIdx + 1 ? parts[detailIdx + 1] : null;

    return { LOCATION_ID, CONVERSATION_ID, CONTACT_ID };
}

// ---------- buscar contactId ----------
async function fetchContactId(conversationId, PIT_TOKEN){
    try {
        const res = await fetch(`https://services.leadconnectorhq.com/conversations/${encodeURIComponent(conversationId)}/messages`, {
            method: 'GET',
            headers: { Authorization: `Bearer ${PIT_TOKEN}`, Version: '2021-07-28' }
        });
        if(!res.ok) return null;
        const data = await res.json();
        if(!data.messages || !data.messages.messages || data.messages.messages.length === 0) return null;
        for(const msg of data.messages.messages){
            if(msg && msg.contactId) return msg.contactId;
        }
        return null;
    } catch(err){ console.error('Erro ao buscar contactId:', err); return null; }
}

// ---------- converter WebM -> MP3 ----------
async function convertWebMtoMP3(webmBlob){
    console.log('[Audio Converter] Iniciando conversão WebM → MP3');
    console.log('[Audio Converter] Tamanho do blob:', webmBlob.size, 'bytes');
    console.log('[Audio Converter] Tipo do blob:', webmBlob.type);

    // Verificar se o blob tem conteúdo
    if(webmBlob.size === 0){
        throw new Error('Áudio vazio - grave novamente');
    }

    const arrayBuffer = await webmBlob.arrayBuffer();
    console.log('[Audio Converter] ArrayBuffer size:', arrayBuffer.byteLength);

    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    console.log('[Audio Converter] AudioContext criado, sampleRate:', audioCtx.sampleRate);

    try {
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        console.log('[Audio Converter] Áudio decodificado - duration:', audioBuffer.duration, 's');
        console.log('[Audio Converter] Channels:', audioBuffer.numberOfChannels, 'SampleRate:', audioBuffer.sampleRate);

        const mono = new Int16Array(audioBuffer.length);

    const numChannels = audioBuffer.numberOfChannels;
    for(let i=0;i<audioBuffer.length;i++){
        let sum=0;
        for(let ch=0;ch<numChannels;ch++) sum += audioBuffer.getChannelData(ch)[i] || 0;
        const avg=sum/numChannels;
        mono[i]=avg<0 ? Math.round(avg*0x8000) : Math.round(avg*0x7FFF);
    }
    const mp3encoder = new lamejs.Mp3Encoder(1,audioBuffer.sampleRate,128);
    const sampleBlockSize=1152;
    const mp3Data=[];
    for(let i=0;i<mono.length;i+=sampleBlockSize){
        const slice = mono.subarray(i,i+sampleBlockSize);
        const buf = mp3encoder.encodeBuffer(slice);
        if(buf.length>0) mp3Data.push(buf);
    }
    const flush = mp3encoder.flush();
    if(flush.length>0) mp3Data.push(flush);

        console.log('[Audio Converter] Conversão concluída - MP3 chunks:', mp3Data.length);

        const combined = mp3Data.reduce((acc,cur)=>{
            const tmp=new Uint8Array(acc.length+cur.length);
            tmp.set(acc,0);
            tmp.set(cur,acc.length);
            return tmp;
        }, new Uint8Array());

        console.log('[Audio Converter] MP3 final size:', combined.length, 'bytes');

        return new Blob([combined.buffer], { type:'audio/mpeg' });

    } catch(decodeError) {
        console.error('[Audio Converter] Erro ao decodificar áudio:', decodeError);
        console.error('[Audio Converter] Blob type:', webmBlob.type);
        console.error('[Audio Converter] Blob size:', webmBlob.size);
        throw new Error('Unable to decode audio data - formato incompatível');
    } finally {
        audioCtx.close();
    }
}

// ---------- AUDIO PREVIEW MODAL ----------

// Variables for modal state
let currentPreviewModal = null;
let currentAudioURL = null;
let currentAudioElement = null;
let previewResolve = null;
let previewTimeout = null;
let keyboardHandlers = [];

// Main preview function (Promise-based)
async function showAudioPreview(mp3Blob) {
    return new Promise((resolve) => {
        previewResolve = resolve;

        try {
            const { modal, audioElement, audioURL } = createAudioPreviewModal(mp3Blob);
            currentPreviewModal = modal;
            currentAudioElement = audioElement;
            currentAudioURL = audioURL;

            // Handle audio loading errors
            audioElement.addEventListener('error', (e) => {
                console.error('[Audio Preview] Erro ao carregar áudio:', e);
                showToast('Erro ao carregar áudio. Tente gravar novamente.', 'error', 4000);
                closePreviewModal(false);
            });

            // Initialize components
            initializeAudioPlayer(audioElement);
            initializeFocusTrap(modal);
            attachPreviewEventListeners();

            // Set auto-discard timeout (10 minutes)
            previewTimeout = setTimeout(() => {
                console.warn('[Audio Preview] Timeout - descartando automaticamente');
                showToast('Preview expirado. Áudio descartado.', 'warning', 4000);
                closePreviewModal(false);
            }, 600000);

        } catch (error) {
            console.error('[Audio Preview] Erro ao criar modal:', error);
            resolve(false);
        }
    });
}

// Create modal DOM structure
function createAudioPreviewModal(mp3Blob) {
    const modal = document.createElement('div');
    modal.id = 'audio-preview-modal';
    modal.className = 'audio-modal-overlay';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'audio-modal-title');

    modal.innerHTML = `
        <div class="audio-modal-container">
            <div class="audio-modal-header">
                <h2 id="audio-modal-title" class="audio-modal-title">Pré-visualização do áudio</h2>
                <button class="audio-modal-close" aria-label="Descartar gravação">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"/>
                    </svg>
                </button>
            </div>

            <div class="audio-player-container">
                <audio id="audio-preview-element" preload="metadata"></audio>

                <button id="audio-play-pause-btn" class="audio-play-btn" aria-label="Reproduzir áudio">
                    <svg class="play-icon" width="24" height="24" viewBox="0 0 24 24" fill="white">
                        <path d="M8 5v14l11-7z"/>
                    </svg>
                    <svg class="pause-icon" width="24" height="24" viewBox="0 0 24 24" fill="white" style="display:none;">
                        <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
                    </svg>
                </button>

                <div class="audio-progress-container">
                    <div class="audio-progress-bar">
                        <div class="audio-progress-fill" style="width: 0%;"></div>
                        <div class="audio-progress-handle" style="left: 0%;"></div>
                    </div>
                    <div class="audio-time-display">
                        <span class="audio-current-time">0:00</span>
                        <span class="audio-total-time">0:00</span>
                    </div>
                </div>
            </div>

            <div class="audio-modal-actions">
                <button class="audio-btn audio-btn-secondary" id="audio-rerecord-btn">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 14 0h-2z"/>
                    </svg>
                    Regravar
                </button>
                <button class="audio-btn audio-btn-primary" id="audio-send-btn">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                    </svg>
                    Enviar
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Set audio source
    const audioElement = document.getElementById('audio-preview-element');
    const audioURL = URL.createObjectURL(mp3Blob);
    audioElement.src = audioURL;

    return { modal, audioElement, audioURL };
}

// Initialize audio player controls
function initializeAudioPlayer(audioElement) {
    const playPauseBtn = document.getElementById('audio-play-pause-btn');
    const playIcon = playPauseBtn.querySelector('.play-icon');
    const pauseIcon = playPauseBtn.querySelector('.pause-icon');
    const progressBar = document.querySelector('.audio-progress-bar');
    const progressFill = document.querySelector('.audio-progress-fill');
    const progressHandle = document.querySelector('.audio-progress-handle');
    const currentTimeEl = document.querySelector('.audio-current-time');
    const totalTimeEl = document.querySelector('.audio-total-time');

    // Play/Pause toggle
    playPauseBtn.addEventListener('click', () => {
        if (audioElement.paused) {
            audioElement.play();
        } else {
            audioElement.pause();
        }
    });

    // Update UI when playing/paused
    audioElement.addEventListener('play', () => {
        playPauseBtn.classList.add('playing');
        playPauseBtn.setAttribute('aria-label', 'Pausar áudio');
        playIcon.style.display = 'none';
        pauseIcon.style.display = 'block';
    });

    audioElement.addEventListener('pause', () => {
        playPauseBtn.classList.remove('playing');
        playPauseBtn.setAttribute('aria-label', 'Reproduzir áudio');
        playIcon.style.display = 'block';
        pauseIcon.style.display = 'none';
    });

    // Update progress bar and time
    audioElement.addEventListener('timeupdate', () => {
        if (audioElement.duration) {
            const progress = (audioElement.currentTime / audioElement.duration) * 100;
            progressFill.style.width = `${progress}%`;
            progressHandle.style.left = `${progress}%`;
            currentTimeEl.textContent = formatTime(Math.floor(audioElement.currentTime));
        }
    });

    // Set total duration when loaded
    audioElement.addEventListener('loadedmetadata', () => {
        totalTimeEl.textContent = formatTime(Math.floor(audioElement.duration));
    });

    // Seek functionality
    progressBar.addEventListener('click', (e) => {
        const rect = progressBar.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const percentage = clickX / rect.width;
        audioElement.currentTime = percentage * audioElement.duration;
    });

    // Reset when ended
    audioElement.addEventListener('ended', () => {
        audioElement.currentTime = 0;
        playPauseBtn.classList.remove('playing');
        playIcon.style.display = 'block';
        pauseIcon.style.display = 'none';
    });

    // Keyboard shortcut: Space/K for play/pause
    const playPauseHandler = (e) => {
        if (!currentPreviewModal) return;
        if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
            e.preventDefault();
            if (audioElement.paused) {
                audioElement.play();
            } else {
                audioElement.pause();
            }
        }
    };
    document.addEventListener('keydown', playPauseHandler);
    keyboardHandlers.push({ type: 'keydown', handler: playPauseHandler });
}

// Attach event listeners for user actions
function attachPreviewEventListeners() {
    const modal = currentPreviewModal;
    const sendBtn = document.getElementById('audio-send-btn');
    const rerecordBtn = document.getElementById('audio-rerecord-btn');
    const closeBtn = modal.querySelector('.audio-modal-close');

    // Send button - resolve true (continue to upload)
    sendBtn.addEventListener('click', () => {
        // Add loading state
        sendBtn.disabled = true;
        sendBtn.classList.add('loading');
        sendBtn.innerHTML = '';

        setTimeout(() => {
            closePreviewModal(true);
        }, 300);
    });

    // Regravar button - resolve 'rerecord'
    rerecordBtn.addEventListener('click', () => {
        closePreviewModal('rerecord');
    });

    // Close/Discard button - resolve false
    closeBtn.addEventListener('click', () => {
        closePreviewModal(false);
    });

    // Click outside backdrop - discard
    const backdropHandler = (e) => {
        if (e.target === modal) {
            closePreviewModal(false);
        }
    };
    modal.addEventListener('click', backdropHandler);

    // ESC key - discard
    const escHandler = (e) => {
        if (e.key === 'Escape' && currentPreviewModal) {
            closePreviewModal(false);
        }
    };
    document.addEventListener('keydown', escHandler);
    keyboardHandlers.push({ type: 'keydown', handler: escHandler });

    // Enter key - send
    const enterHandler = (e) => {
        if (e.key === 'Enter' && currentPreviewModal) {
            // Prevent if focus is on close button
            if (document.activeElement === closeBtn) return;

            sendBtn.disabled = true;
            sendBtn.classList.add('loading');
            sendBtn.innerHTML = '';

            setTimeout(() => {
                closePreviewModal(true);
            }, 300);
        }
    };
    document.addEventListener('keydown', enterHandler);
    keyboardHandlers.push({ type: 'keydown', handler: enterHandler });
}

// Close modal with cleanup
function closePreviewModal(decision) {
    if (!currentPreviewModal) return;

    const modal = currentPreviewModal;
    const container = modal.querySelector('.audio-modal-container');

    // Pause audio
    if (currentAudioElement && !currentAudioElement.paused) {
        currentAudioElement.pause();
    }

    // Clear timeout
    if (previewTimeout) {
        clearTimeout(previewTimeout);
        previewTimeout = null;
    }

    // Remove keyboard event listeners
    keyboardHandlers.forEach(({ type, handler }) => {
        document.removeEventListener(type, handler);
    });
    keyboardHandlers = [];

    // Animate out
    modal.classList.add('closing');
    container.classList.add('closing');

    setTimeout(() => {
        // Cleanup
        if (currentAudioURL) {
            URL.revokeObjectURL(currentAudioURL);
            currentAudioURL = null;
        }
        if (modal && modal.parentNode) {
            modal.remove();
        }

        currentPreviewModal = null;
        currentAudioElement = null;

        // Resolve promise
        if (previewResolve) {
            previewResolve(decision);
            previewResolve = null;
        }
    }, 300); // Match animation duration
}

// Focus trap for accessibility
function initializeFocusTrap(modal) {
    const focusableElements = modal.querySelectorAll(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    // Focus first element (close button)
    if (firstElement) {
        setTimeout(() => firstElement.focus(), 100);
    }

    // Trap focus within modal
    const trapHandler = (e) => {
        if (!currentPreviewModal) return;

        if (e.key === 'Tab') {
            if (e.shiftKey) {
                // Shift + Tab
                if (document.activeElement === firstElement) {
                    e.preventDefault();
                    lastElement.focus();
                }
            } else {
                // Tab
                if (document.activeElement === lastElement) {
                    e.preventDefault();
                    firstElement.focus();
                }
            }
        }
    };
    document.addEventListener('keydown', trapHandler);
    keyboardHandlers.push({ type: 'keydown', handler: trapHandler });
}

// ---------- SUPPORT MODAL ----------
function showSupportModal() {
    if (document.getElementById('audio-support-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'audio-support-modal';
    modal.className = 'audio-modal-overlay';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'audio-support-title');

    modal.innerHTML = `
        <div class="audio-modal-container">
            <div class="audio-modal-header">
                <h2 id="audio-support-title" class="audio-modal-title">Acesso não configurado</h2>
                <button class="audio-modal-close" aria-label="Fechar aviso">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"/>
                    </svg>
                </button>
            </div>
            <div class="audio-support-content">
                <p>Este local não está configurado para envio de áudio. Entre em contato com a equipe de suporte para habilitar o recurso.</p>
            </div>
            <div class="audio-modal-actions">
                <button class="audio-btn audio-btn-primary" id="audio-support-ok-btn">Entendi</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const container = modal.querySelector('.audio-modal-container');
    const closeBtn = modal.querySelector('.audio-modal-close');
    const okBtn = modal.querySelector('#audio-support-ok-btn');
    const konamiSequence = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    const konamiSequenceNormalized = konamiSequence.map(normalizeKey);
    const konamiKeySet = new Set(konamiSequenceNormalized);
    let konamiIndex = 0;
    let isClosing = false;

    function closeModal(afterClose) {
        if (isClosing) return;
        isClosing = true;
        document.removeEventListener('keydown', escHandler);
        document.removeEventListener('keydown', konamiHandler);
        modal.classList.add('closing');
        container.classList.add('closing');
        setTimeout(() => {
            if (modal.parentNode) modal.remove();
            if (typeof afterClose === 'function') {
                afterClose();
            }
        }, 300);
    }

    function escHandler(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            closeModal();
        }
    }

    function normalizeKey(key) {
        if (key && key.length === 1) return key.toLowerCase();
        return key;
    }

    function konamiHandler(e) {
        const key = normalizeKey(e.key);
        if (!key) return;

        if (konamiKeySet.has(key)) {
            e.preventDefault();
            e.stopPropagation();
        }

        if (key === konamiSequenceNormalized[konamiIndex]) {
            konamiIndex += 1;
            if (konamiIndex === konamiSequenceNormalized.length) {
                konamiIndex = 0;
                closeModal(() => showSupportRequestModal());
            }
        } else {
            konamiIndex = key === konamiSequenceNormalized[0] ? 1 : 0;
        }
    }

    closeBtn.addEventListener('click', closeModal);
    okBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    document.addEventListener('keydown', escHandler);
    document.addEventListener('keydown', konamiHandler);

    setTimeout(() => closeBtn.focus(), 100);
}

function isSupportRequestConfigured() {
    return typeof window.__audioSupportRequestHandler === 'function' || !!window.__audioSupportRequestEndpoint;
}

function showSupportRequestModal() {
    if (document.getElementById('audio-support-request-modal')) return;

    const { LOCATION_ID } = extractIdsFromPath();
    const locationConfig = LOCATION_ID ? LOCATION_CONFIG[LOCATION_ID] : null;
    const supportRequestConfigured = isSupportRequestConfigured();
    const supportWarning = supportRequestConfigured
        ? ''
        : '<div class="audio-support-warning" role="status">Envio indisponível no momento. Contate a equipe de suporte para habilitar o recebimento.</div>';

    const modal = document.createElement('div');
    modal.id = 'audio-support-request-modal';
    modal.className = 'audio-modal-overlay';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'audio-support-request-title');

    modal.innerHTML = `
        <div class="audio-modal-container">
            <div class="audio-modal-header">
                <h2 id="audio-support-request-title" class="audio-modal-title">Solicitar habilitação</h2>
                <button class="audio-modal-close" aria-label="Fechar formulário">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"/>
                    </svg>
                </button>
            </div>
            ${supportWarning}
            <form id="audio-support-request-form" class="audio-support-form">
                <label class="audio-support-label">
                    Location ID
                    <input class="audio-support-input" type="text" name="locationId" value="${LOCATION_ID || ''}" placeholder="Ex: Xb9gDxwxYhdqtprGcb5E">
                </label>
                <label class="audio-support-label">
                    Unidade/Empresa
                    <input class="audio-support-input" type="text" name="accountName" value="${locationConfig ? locationConfig.name : ''}" placeholder="Ex: ZOI">
                </label>
                <label class="audio-support-label">
                    Nome
                    <input class="audio-support-input" type="text" name="contactName" autocomplete="name" required placeholder="Seu nome">
                </label>
                <label class="audio-support-label">
                    Email
                    <input class="audio-support-input" type="email" name="email" autocomplete="email" required placeholder="seu@email.com">
                </label>
                <label class="audio-support-label">
                    Telefone
                    <input class="audio-support-input" type="tel" name="phone" autocomplete="tel" placeholder="(00) 00000-0000">
                </label>
                <label class="audio-support-label">
                    Observações
                    <textarea class="audio-support-textarea" name="notes" placeholder="Informações adicionais"></textarea>
                </label>
                <div class="audio-modal-actions">
                    <button class="audio-btn audio-btn-secondary" type="button" id="audio-support-cancel-btn">Cancelar</button>
                    <button class="audio-btn audio-btn-primary" type="submit" id="audio-support-submit-btn">Enviar</button>
                </div>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    const container = modal.querySelector('.audio-modal-container');
    const closeBtn = modal.querySelector('.audio-modal-close');
    const cancelBtn = modal.querySelector('#audio-support-cancel-btn');
    const form = modal.querySelector('#audio-support-request-form');
    const submitBtn = modal.querySelector('#audio-support-submit-btn');
    const originalSubmitLabel = submitBtn.innerHTML;
    let isClosing = false;

    function closeModal() {
        if (isClosing) return;
        isClosing = true;
        document.removeEventListener('keydown', escHandler);
        modal.classList.add('closing');
        container.classList.add('closing');
        setTimeout(() => {
            if (modal.parentNode) modal.remove();
        }, 300);
    }

    async function handleSubmit(e) {
        e.preventDefault();

        if (!isSupportRequestConfigured()) {
            showToast('Envio indisponível. Contate a equipe de suporte.', 'error', 5000);
            return;
        }

        const formData = new FormData(form);
        const payload = {
            source: 'audio-widget',
            locationId: (formData.get('locationId') || '').toString().trim() || null,
            accountName: (formData.get('accountName') || '').toString().trim() || null,
            contactName: (formData.get('contactName') || '').toString().trim() || null,
            email: (formData.get('email') || '').toString().trim() || null,
            phone: (formData.get('phone') || '').toString().trim() || null,
            notes: (formData.get('notes') || '').toString().trim() || null,
            pageUrl: window.location.href,
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString()
        };

        submitBtn.disabled = true;
        submitBtn.classList.add('loading');
        submitBtn.innerHTML = '';

        try {
            await sendSupportRequest(payload);
            showToast('Solicitação enviada com sucesso.', 'success', 4000);
            closeModal();
        } catch (err) {
            console.error('[Support Request] Erro ao enviar solicitação:', err);
            showToast('Não foi possível enviar a solicitação. Contate o suporte.', 'error', 5000);
        } finally {
            submitBtn.disabled = false;
            submitBtn.classList.remove('loading');
            submitBtn.innerHTML = originalSubmitLabel;
        }
    }

    function escHandler(e) {
        if (e.key === 'Escape') {
            closeModal();
        }
    }

    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    form.addEventListener('submit', handleSubmit);
    document.addEventListener('keydown', escHandler);

    if (!supportRequestConfigured) {
        submitBtn.disabled = true;
        submitBtn.title = 'Envio indisponível no momento.';
    }

    const firstInput = form.querySelector('input, textarea, button');
    if (firstInput) {
        setTimeout(() => firstInput.focus(), 100);
    }
}

async function sendSupportRequest(payload) {
    if (typeof window.__audioSupportRequestHandler === 'function') {
        return await window.__audioSupportRequestHandler(payload);
    }

    const endpoint = window.__audioSupportRequestEndpoint;
    if (!endpoint) {
        throw new Error('Support request endpoint not configured');
    }

    const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        const txt = await res.text().catch(() => null);
        throw new Error('Falha ao enviar solicitação: ' + res.status + ' ' + (txt || ''));
    }

    return await res.json().catch(() => null);
}

// ---------- upload MP3 ----------
async function uploadMp3AndGetUrl(mp3Blob, PIT_TOKEN, LOCATION_ID, contactId, conversationId){
    const form=new FormData();
    form.append('uploadedFiles',mp3Blob,'audio.mp3');
    if(LOCATION_ID) form.append('locationId',LOCATION_ID);
    if(contactId) form.append('contactId',contactId);
    if(conversationId) form.append('conversationId',conversationId);
    const res = await fetch('https://services.leadconnectorhq.com/conversations/messages/upload',{
        method:'POST',
        headers:{ Authorization:`Bearer ${PIT_TOKEN}`, Version:'2021-07-28' },
        body: form
    });
    if(!res.ok){ const txt=await res.text().catch(()=>null); throw new Error('Upload falhou: '+res.status+' '+txt); }
    const data = await res.json();
    if(data && data.uploadedFiles){
        const keys = Object.keys(data.uploadedFiles);
        if(keys.length>0) return data.uploadedFiles[keys[0]];
    }
    throw new Error('Resposta do upload não contém URL do arquivo.');
}

// ---------- enviar mensagem ----------
async function sendMessageWithAttachment(contactId, uploadedFileUrl, PIT_TOKEN, LOCATION_ID){
    const body={
        type:'SMS',
        contactId:contactId,
        message:'📎 Áudio enviado',
        attachments:[uploadedFileUrl]
    };
    if(LOCATION_ID) body.locationId = LOCATION_ID;
    const res = await fetch('https://services.leadconnectorhq.com/conversations/messages',{
        method:'POST',
        headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${PIT_TOKEN}`, Version:'2021-07-28' },
        body: JSON.stringify(body)
    });
    if(!res.ok){ const txt=await res.text().catch(()=>null); throw new Error('Falha ao enviar mensagem: '+res.status+' '+txt); }
    return await res.json().catch(()=>null);
}

// ---------- detectar melhor codec ----------
function getBestAudioCodec(){
    // Lista de codecs em ordem de preferência (compatibilidade)
    const codecs = [
        'audio/webm;codecs=opus',
        'audio/webm;codecs=pcm',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4'
    ];

    for(const codec of codecs){
        if(MediaRecorder.isTypeSupported(codec)){
            console.log('[Audio Recorder] Usando codec:', codec);
            return codec;
        }
    }

    console.warn('[Audio Recorder] Nenhum codec preferencial suportado, usando padrão');
    return undefined; // Deixa o navegador escolher
}

// ---------- gravação e envio ----------
async function startRecordingFlow(btn,PIT_TOKEN){
    try{
        const stream = await navigator.mediaDevices.getUserMedia({audio:true});

        // Usar o melhor codec disponível
        const mimeType = getBestAudioCodec();
        const options = mimeType ? { mimeType } : {};
        mediaRecorder = new MediaRecorder(stream, options);

        console.log('[Audio Recorder] MediaRecorder criado');
        console.log('[Audio Recorder] MimeType usado:', mediaRecorder.mimeType);
        console.log('[Audio Recorder] Estado:', mediaRecorder.state);

        audioChunks = [];
        mediaRecorder.ondataavailable = e=>{
            if(e.data && e.data.size){
                console.log('[Audio Recorder] Chunk recebido:', e.data.size, 'bytes, tipo:', e.data.type);
                audioChunks.push(e.data);
            }
        }
        mediaRecorder.onstop = async ()=>{
            stopVisualRecording(btn);

            try{
                console.log('[Audio Recorder] Processando gravação - chunks recebidos:', audioChunks.length);

                // Conversão WebM -> MP3
                const webmBlob = new Blob(audioChunks,{type:'audio/webm'});
                console.log('[Audio Recorder] WebM Blob criado - size:', webmBlob.size, 'type:', webmBlob.type);

                const mp3Blob = await convertWebMtoMP3(webmBlob);
                console.log('[Audio Recorder] MP3 criado - size:', mp3Blob.size);

                // ⭐ PREVIEW MODAL - Aguardar decisão do usuário
                console.log('[Audio Recorder] Abrindo preview modal');
                const userDecision = await showAudioPreview(mp3Blob);
                console.log('[Audio Recorder] Decisão do usuário:', userDecision);

                // Caso 1: Usuário descartou o áudio
                if (userDecision === false) {
                    console.log('[Audio Recorder] Áudio descartado pelo usuário');
                    showToast('Gravação descartada', 'info', 3000);
                    setButtonState(btn, BUTTON_STATES.IDLE);
                    stream.getTracks().forEach(t => t.stop());
                    return;
                }

                // Caso 2: Usuário quer regravar
                if (userDecision === 'rerecord') {
                    console.log('[Audio Recorder] Usuário solicitou regravar');
                    showToast('Regravando...', 'info', 2000);
                    setButtonState(btn, BUTTON_STATES.IDLE);
                    stream.getTracks().forEach(t => t.stop());
                    // Aguardar 500ms antes de iniciar nova gravação
                    setTimeout(() => startRecordingFlow(btn, PIT_TOKEN), 500);
                    return;
                }

                // Caso 3: Usuário confirmou envio (userDecision === true)
                console.log('[Audio Recorder] Usuário confirmou envio - prosseguindo');

                const { LOCATION_ID, CONVERSATION_ID, CONTACT_ID } = extractIdsFromPath();

                // Determinar o contactId: usar da URL (página de contatos) ou buscar via conversationId (página de conversas)
                let contactId = CONTACT_ID;
                if(!contactId && CONVERSATION_ID){
                    contactId = await fetchContactId(CONVERSATION_ID, PIT_TOKEN);
                }

                // Se não conseguiu obter contactId de nenhuma forma, abortar
                if(!contactId){
                    console.error('Não foi possível obter contactId');
                    setButtonState(btn, BUTTON_STATES.ERROR);
                    showToast('Não foi possível identificar o contato', 'error', 4000);
                    setTimeout(() => setButtonState(btn, BUTTON_STATES.IDLE), 2000);
                    stream.getTracks().forEach(t=>t.stop());
                    return;
                }

                // Upload do arquivo
                const uploadedUrl = await uploadMp3AndGetUrl(mp3Blob, PIT_TOKEN, LOCATION_ID, contactId, CONVERSATION_ID);

                // Enviar mensagem
                await sendMessageWithAttachment(contactId, uploadedUrl, PIT_TOKEN, LOCATION_ID);

                // Sucesso!
                setButtonState(btn, BUTTON_STATES.SUCCESS);
                showToast('Áudio enviado com sucesso!', 'success', 3000);

                // Voltar ao estado idle após 2 segundos
                setTimeout(() => setButtonState(btn, BUTTON_STATES.IDLE), 2000);

            }catch(err){
                console.error('Erro durante processamento/envio:', err);
                console.error('Tipo do erro:', err.name);
                console.error('Stack:', err.stack);
                setButtonState(btn, BUTTON_STATES.ERROR);

                // Mensagens de erro específicas
                let errorMessage = 'Erro ao processar áudio. Tente novamente.';

                if(err.name === 'EncodingError' || (err.message && err.message.toLowerCase().includes('unable to decode'))){
                    errorMessage = 'Formato de áudio incompatível. Tente gravar novamente.';
                    console.error('[Audio Recorder] EncodingError - Codec incompatível ou áudio corrompido');
                } else if(err.message && err.message.includes('Upload falhou')){
                    errorMessage = 'Falha no upload. Verifique sua conexão.';
                } else if(err.message && err.message.includes('Falha ao enviar mensagem')){
                    errorMessage = 'Não foi possível enviar a mensagem.';
                } else if(err.message && err.message.includes('decode')){
                    errorMessage = 'Erro ao processar áudio. Tente gravar novamente.';
                }

                showToast(errorMessage, 'error', 5000);

                // Voltar ao estado idle após 3 segundos
                setTimeout(() => setButtonState(btn, BUTTON_STATES.IDLE), 3000);
            }
            finally{
                stream.getTracks().forEach(t=>t.stop());
            }
        };

        mediaRecorder.start();
        startVisualRecording(btn);

    }catch(err){
        console.error('Erro ao acessar microfone:', err);
        setButtonState(btn, BUTTON_STATES.ERROR);

        // Tratar erro de permissão especificamente
        if(err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'){
            showToast('Permita o acesso ao microfone para gravar áudio', 'error', 5000);
        } else if(err.name === 'NotFoundError'){
            showToast('Nenhum microfone encontrado no dispositivo', 'error', 5000);
        } else {
            showToast('Erro ao acessar microfone. Verifique as permissões.', 'error', 5000);
        }

        setTimeout(() => setButtonState(btn, BUTTON_STATES.IDLE), 3000);
    }
}

// ---------- inserir botão ----------
function insertButton(){
    const targetElement = document.evaluate(XPATH_CONTAINER,document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
    if(!targetElement) return;
    if(document.getElementById(RECORD_BUTTON_ID)) return;

    const btn = createButtonElement();
    targetElement.appendChild(btn);

    btn.addEventListener('click', ev=>{
        ev.preventDefault();
        ev.stopPropagation();

        // Não permitir cliques durante processamento
        if(currentButtonState === BUTTON_STATES.PROCESSING){
            return;
        }

        // Se estiver gravando, parar imediatamente (mesmo sem config)
        if(recording && mediaRecorder && mediaRecorder.state !== 'inactive'){
            mediaRecorder.stop();
            return;
        }

        const { LOCATION_ID } = extractIdsFromPath();
        const locationConfig = LOCATION_ID ? LOCATION_CONFIG[LOCATION_ID] : null;
        const PIT_TOKEN = locationConfig ? locationConfig.pitToken : null;

        if(!PIT_TOKEN){
            showSupportModal();
            return;
        }

        // Se estiver idle, iniciar gravação
        if(currentButtonState === BUTTON_STATES.IDLE || currentButtonState === BUTTON_STATES.ERROR || currentButtonState === BUTTON_STATES.SUCCESS){
            startRecordingFlow(btn, PIT_TOKEN);
        }
    });
}

// ---------- observar DOM ----------
const observer = new MutationObserver(()=>insertButton());
observer.observe(document.body,{childList:true,subtree:true});
insertButton();

})();
