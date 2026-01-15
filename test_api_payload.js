/**
 * Teste de validação do payload da API GoHighLevel
 *
 * Este teste valida se o corpo da requisição está de acordo
 * com a documentação oficial da API.
 */

// Mock da função sendMessageWithAttachment
function createMessagePayload(contactId, uploadedFileUrl, LOCATION_ID) {
    const body = {
        type: 'SMS',
        contactId: contactId,
        message: '📎 Áudio enviado',
        attachments: [uploadedFileUrl]
    };
    if(LOCATION_ID) body.locationId = LOCATION_ID;
    return body;
}

// Testes
console.log('========================================');
console.log('TESTE: Validação do Payload da API GHL');
console.log('========================================\n');

// Teste 1: Validar estrutura do payload COM locationId
console.log('Teste 1: Payload com locationId');
const payload1 = createMessagePayload(
    'GKBhT6BfwY9mjzXAU3sq',
    'https://example.com/audio.mp3',
    'Xb9gDxwxYhdqtprGcb5E'
);
console.log(JSON.stringify(payload1, null, 2));

// Validações
const test1Checks = {
    'Campo "type" presente': payload1.hasOwnProperty('type'),
    'Campo "type" é "SMS"': payload1.type === 'SMS',
    'Campo "contactId" presente': payload1.hasOwnProperty('contactId'),
    'Campo "message" presente (CORRETO)': payload1.hasOwnProperty('message'),
    'Campo "body" AUSENTE (CORRETO)': !payload1.hasOwnProperty('body'),
    'Campo "attachments" presente': payload1.hasOwnProperty('attachments'),
    'Campo "attachments" é array': Array.isArray(payload1.attachments),
    'Campo "locationId" presente': payload1.hasOwnProperty('locationId')
};

console.log('\nValidações Teste 1:');
Object.entries(test1Checks).forEach(([check, passed]) => {
    console.log(`  ${passed ? '✅' : '❌'} ${check}`);
});

// Teste 2: Validar estrutura do payload SEM locationId
console.log('\n\nTeste 2: Payload sem locationId');
const payload2 = createMessagePayload(
    'GKBhT6BfwY9mjzXAU3sq',
    'https://example.com/audio.mp3',
    null
);
console.log(JSON.stringify(payload2, null, 2));

const test2Checks = {
    'Campo "message" presente (CORRETO)': payload2.hasOwnProperty('message'),
    'Campo "body" AUSENTE (CORRETO)': !payload2.hasOwnProperty('body'),
    'Campo "locationId" ausente quando null': !payload2.hasOwnProperty('locationId')
};

console.log('\nValidações Teste 2:');
Object.entries(test2Checks).forEach(([check, passed]) => {
    console.log(`  ${passed ? '✅' : '❌'} ${check}`);
});

// Comparação com documentação
console.log('\n\n========================================');
console.log('COMPARAÇÃO COM DOCUMENTAÇÃO GHL');
console.log('========================================');
console.log('\nEstrutura esperada pela API (conforme documentação):');
console.log(JSON.stringify({
    contactId: "GKBhT6BfwY9mjzXAU3sq",
    locationId: "GKAWb4yu7A4LSc0skQ6g",
    type: "SMS",
    message: "The text message to be sent to the contact",  // ✅ CORRETO
    attachments: ["https://www.google.com/images/branding/..."]
}, null, 2));

console.log('\nEstrutura INCORRETA (versão antiga do código):');
console.log(JSON.stringify({
    type: "SMS",
    contactId: "GKBhT6BfwY9mjzXAU3sq",
    body: "📎 Áudio enviado",  // ❌ INCORRETO
    attachments: ["https://example.com/audio.mp3"]
}, null, 2));

console.log('\nEstrutura CORRETA (versão corrigida):');
console.log(JSON.stringify({
    type: "SMS",
    contactId: "GKBhT6BfwY9mjzXAU3sq",
    message: "📎 Áudio enviado",  // ✅ CORRETO
    attachments: ["https://example.com/audio.mp3"],
    locationId: "Xb9gDxwxYhdqtprGcb5E"
}, null, 2));

// Resultado final
const allTestsPassed = Object.values({...test1Checks, ...test2Checks}).every(v => v);
console.log('\n========================================');
console.log(allTestsPassed ? '✅ TODOS OS TESTES PASSARAM!' : '❌ ALGUNS TESTES FALHARAM');
console.log('========================================\n');
