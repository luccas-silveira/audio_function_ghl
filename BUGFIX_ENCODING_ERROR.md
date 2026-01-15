# BUGFIX: EncodingError - Unable to decode audio data

## 🐛 Problema Identificado

```
Erro durante processamento/envio: EncodingError: Unable to decode audio data
```

Este erro ocorria quando o `AudioContext.decodeAudioData()` tentava decodificar o áudio WebM capturado pelo `MediaRecorder`, mas o formato/codec não era compatível.

## 🔍 Causa Raiz

1. **Codec incompatível**: O `MediaRecorder` usava um codec WebM que o `AudioContext` não conseguia decodificar
2. **Falta de especificação**: Não especificávamos o `mimeType` ao criar o `MediaRecorder`, deixando o navegador escolher
3. **Diferentes navegadores/dispositivos**: Cada navegador pode usar codecs diferentes por padrão

## ✅ Correções Implementadas

### 1. Detecção de Codec Suportado

Adicionada função `getBestAudioCodec()` que:
- Testa lista de codecs em ordem de compatibilidade
- Retorna o primeiro codec suportado pelo navegador
- Lista de codecs testados (em ordem):
  1. `audio/webm;codecs=opus` (melhor compatibilidade)
  2. `audio/webm;codecs=pcm`
  3. `audio/webm` (genérico)
  4. `audio/ogg;codecs=opus`
  5. `audio/mp4`

```javascript
function getBestAudioCodec(){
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

    return undefined; // Deixa o navegador escolher
}
```

### 2. Especificação de MimeType no MediaRecorder

Agora especificamos explicitamente o mimeType:

```javascript
const mimeType = getBestAudioCodec();
const options = mimeType ? { mimeType } : {};
mediaRecorder = new MediaRecorder(stream, options);
```

### 3. Logs de Debug Detalhados

Adicionados logs em todas as etapas para facilitar debugging:

**Na gravação:**
- Codec selecionado
- MimeType do MediaRecorder
- Tamanho e tipo de cada chunk recebido
- Total de chunks ao finalizar

**Na conversão:**
- Tamanho e tipo do blob WebM
- Duração do áudio decodificado
- Número de canais e sample rate
- Tamanho do MP3 final

**Em caso de erro:**
- Tipo do erro (name)
- Stack trace completo
- Detalhes do blob que falhou

### 4. Tratamento de Erro Aprimorado

```javascript
try {
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    // ... processamento
} catch(decodeError) {
    console.error('[Audio Converter] Erro ao decodificar áudio:', decodeError);
    console.error('[Audio Converter] Blob type:', webmBlob.type);
    console.error('[Audio Converter] Blob size:', webmBlob.size);
    throw new Error('Unable to decode audio data - formato incompatível');
} finally {
    audioCtx.close();
}
```

### 5. Mensagem de Erro Específica para o Usuário

```javascript
if(err.name === 'EncodingError' || err.message.toLowerCase().includes('unable to decode')){
    errorMessage = 'Formato de áudio incompatível. Tente gravar novamente.';
}
```

### 6. Verificação de Blob Vazio

```javascript
if(webmBlob.size === 0){
    throw new Error('Áudio vazio - grave novamente');
}
```

## 🧪 Como Testar

### Passo 1: Limpe o cache e recarregue

```
Ctrl+Shift+R (Windows/Linux)
Cmd+Shift+R (Mac)
```

### Passo 2: Abra o Console (F12)

Antes de testar, abra o DevTools para ver os logs.

### Passo 3: Grave um Áudio de Teste

Você deve ver logs como:

```
[Audio Recorder] Usando codec: audio/webm;codecs=opus
[Audio Recorder] MediaRecorder criado
[Audio Recorder] MimeType usado: audio/webm; codecs=opus
[Audio Recorder] Estado: inactive
[Audio Recorder] Chunk recebido: 2048 bytes, tipo: audio/webm
[Audio Recorder] Chunk recebido: 4096 bytes, tipo: audio/webm
...
[Audio Recorder] Processando gravação - chunks recebidos: 15
[Audio Recorder] WebM Blob criado - size: 45678 type: audio/webm
[Audio Converter] Iniciando conversão WebM → MP3
[Audio Converter] Tamanho do blob: 45678 bytes
[Audio Converter] Tipo do blob: audio/webm
[Audio Converter] ArrayBuffer size: 45678
[Audio Converter] AudioContext criado, sampleRate: 48000
[Audio Converter] Áudio decodificado - duration: 5.2 s
[Audio Converter] Channels: 1 SampleRate: 48000
[Audio Converter] Conversão concluída - MP3 chunks: 42
[Audio Converter] MP3 final size: 65432 bytes
[Audio Recorder] MP3 criado - size: 65432
```

### Passo 4: Se ainda ocorrer erro

Copie TODOS os logs do console e envie para análise. Os logs vão mostrar:
- Qual codec foi selecionado
- Tamanho e tipo dos dados em cada etapa
- Onde exatamente o erro ocorreu

## 🔧 Debugging

### Comando útil para testar codecs no console:

```javascript
// Ver quais codecs são suportados
const codecs = [
    'audio/webm;codecs=opus',
    'audio/webm;codecs=pcm',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4'
];

codecs.forEach(codec => {
    console.log(codec, '→', MediaRecorder.isTypeSupported(codec) ? '✅ Suportado' : '❌ Não suportado');
});
```

### Ver informações do MediaRecorder:

```javascript
// Após clicar para gravar
console.log('MimeType:', mediaRecorder.mimeType);
console.log('Estado:', mediaRecorder.state);
console.log('Stream ativo:', mediaRecorder.stream.active);
```

## 📊 Comparação Antes vs Depois

### ANTES:
```
❌ Erro silencioso "Unable to decode audio data"
❌ Sem logs para debugging
❌ Codec não especificado
❌ Sem tratamento específico do erro
❌ Usuário vê mensagem genérica
```

### DEPOIS:
```
✅ Codec especificado explicitamente (opus)
✅ Logs detalhados em cada etapa
✅ Tratamento específico do EncodingError
✅ Mensagem clara: "Formato de áudio incompatível"
✅ Verificação de blob vazio
✅ Fallback para múltiplos codecs
```

## 🎯 Resultado Esperado

- ✅ Erro deve ser eliminado na maioria dos casos
- ✅ Se ainda ocorrer, teremos logs detalhados
- ✅ Usuário verá mensagem específica
- ✅ Fácil debugging com informações completas

## 🔄 Próximos Passos se o Erro Persistir

Se mesmo com essas correções o erro continuar:

1. **Verificar biblioteca lamejs**
   - Confirmar que lamejs está carregado
   - `typeof lamejs !== 'undefined'`

2. **Testar conversão direta**
   - Enviar WebM sem converter (temporário para teste)
   - Ver se a API GHL aceita WebM

3. **Alternativa: Usar formato nativo**
   - Se o navegador suportar MP3 direto
   - Evitar conversão completamente

4. **Fornecer logs**
   - Todos os logs do console
   - Navegador e versão
   - Sistema operacional
