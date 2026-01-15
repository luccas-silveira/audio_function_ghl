// VERSÃO COM FALLBACK - Tenta MP3, se falhar usa WebM mesmo (vai dar erro na API mas pelo menos tenta)

// Na função de conversão, adicionar try-catch com fallback:

async function convertWebMtoMP3WithFallback(webmBlob){
    console.log('[Audio Converter] Tentando conversão WebM → MP3');

    try {
        // Tentar conversão normal
        return await convertWebMtoMP3(webmBlob);
    } catch(conversionError) {
        console.error('[Audio Converter] Falha na conversão:', conversionError);
        console.warn('[Audio Converter] FALLBACK: Enviando WebM diretamente (pode falhar na API)');

        // Aviso ao usuário
        showToast('Conversão de áudio falhou. Tentando envio direto...', 'warning', 4000);

        // Retornar WebM mesmo (vai provavelmente falhar no upload, mas pelo menos tentamos)
        return webmBlob;
    }
}

// OU MELHOR: Converter para WAV simples (sem compressão MP3)

async function convertWebMtoWAV(webmBlob){
    console.log('[Audio Converter] Convertendo WebM → WAV (fallback)');

    const arrayBuffer = await webmBlob.arrayBuffer();
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    try {
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

        // Extrair dados PCM
        const numChannels = audioBuffer.numberOfChannels;
        const sampleRate = audioBuffer.sampleRate;
        const length = audioBuffer.length * numChannels * 2; // 16-bit = 2 bytes

        // Criar buffer WAV
        const buffer = new ArrayBuffer(44 + length);
        const view = new DataView(buffer);

        // Header WAV
        const writeString = (offset, string) => {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };

        writeString(0, 'RIFF');
        view.setUint32(4, 36 + length, true);
        writeString(8, 'WAVE');
        writeString(12, 'fmt ');
        view.setUint32(16, 16, true); // fmt chunk size
        view.setUint16(20, 1, true); // PCM
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * numChannels * 2, true); // byte rate
        view.setUint16(32, numChannels * 2, true); // block align
        view.setUint16(34, 16, true); // bits per sample
        writeString(36, 'data');
        view.setUint32(40, length, true);

        // Dados de áudio
        let offset = 44;
        for (let i = 0; i < audioBuffer.length; i++) {
            for (let channel = 0; channel < numChannels; channel++) {
                const sample = audioBuffer.getChannelData(channel)[i];
                const value = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
                view.setInt16(offset, value, true);
                offset += 2;
            }
        }

        audioCtx.close();
        return new Blob([buffer], { type: 'audio/wav' });

    } catch(error) {
        audioCtx.close();
        throw error;
    }
}

// Uso:
async function startRecordingFlow(btn, PIT_TOKEN){
    // ...
    try {
        const mp3Blob = await convertWebMtoMP3(webmBlob);
        // ...
    } catch(mp3Error) {
        console.warn('[Audio] MP3 conversion failed, trying WAV fallback');

        try {
            const wavBlob = await convertWebMtoWAV(webmBlob);
            showToast('Usando formato WAV (fallback)', 'info', 3000);
            // Continuar com WAV...
        } catch(wavError) {
            console.error('[Audio] All conversions failed');
            throw new Error('Não foi possível processar o áudio');
        }
    }
}
