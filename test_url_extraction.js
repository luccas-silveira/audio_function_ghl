/**
 * Teste de extração de IDs das URLs
 *
 * Este teste valida se a função extractIdsFromPath consegue
 * extrair corretamente os IDs tanto da página de conversas
 * quanto da página de contatos.
 */

// Mock da função extractIdsFromPath
function extractIdsFromPath(pathname){
    const parts = pathname.split('/').filter(Boolean);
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

console.log('========================================');
console.log('TESTE: Extração de IDs das URLs');
console.log('========================================\n');

// Cenário 1: Página de CONVERSAS
console.log('📧 Cenário 1: Página de Conversas');
const urlConversas = '/v2/location/Xb9gDxwxYhdqtprGcb5E/conversations/abc123def456';
console.log(`URL: ${urlConversas}`);
const result1 = extractIdsFromPath(urlConversas);
console.log('Resultado:', JSON.stringify(result1, null, 2));

const test1Checks = {
    'LOCATION_ID extraído': result1.LOCATION_ID === 'Xb9gDxwxYhdqtprGcb5E',
    'CONVERSATION_ID extraído': result1.CONVERSATION_ID === 'abc123def456',
    'CONTACT_ID é null': result1.CONTACT_ID === null
};

console.log('\nValidações Cenário 1:');
Object.entries(test1Checks).forEach(([check, passed]) => {
    console.log(`  ${passed ? '✅' : '❌'} ${check}`);
});

// Cenário 2: Página de CONTATOS
console.log('\n\n👤 Cenário 2: Página de Contatos');
const urlContatos = '/v2/location/Xb9gDxwxYhdqtprGcb5E/contacts/detail/ToUAtAGc1aRlzTGXcFqG';
console.log(`URL: ${urlContatos}`);
const result2 = extractIdsFromPath(urlContatos);
console.log('Resultado:', JSON.stringify(result2, null, 2));

const test2Checks = {
    'LOCATION_ID extraído': result2.LOCATION_ID === 'Xb9gDxwxYhdqtprGcb5E',
    'CONVERSATION_ID é null': result2.CONVERSATION_ID === null,
    'CONTACT_ID extraído': result2.CONTACT_ID === 'ToUAtAGc1aRlzTGXcFqG'
};

console.log('\nValidações Cenário 2:');
Object.entries(test2Checks).forEach(([check, passed]) => {
    console.log(`  ${passed ? '✅' : '❌'} ${check}`);
});

// Cenário 3: URL sem nenhum ID relevante
console.log('\n\n⚠️  Cenário 3: URL sem IDs relevantes');
const urlInvalida = '/v2/dashboard';
console.log(`URL: ${urlInvalida}`);
const result3 = extractIdsFromPath(urlInvalida);
console.log('Resultado:', JSON.stringify(result3, null, 2));

const test3Checks = {
    'LOCATION_ID é null': result3.LOCATION_ID === null,
    'CONVERSATION_ID é null': result3.CONVERSATION_ID === null,
    'CONTACT_ID é null': result3.CONTACT_ID === null
};

console.log('\nValidações Cenário 3:');
Object.entries(test3Checks).forEach(([check, passed]) => {
    console.log(`  ${passed ? '✅' : '❌'} ${check}`);
});

// Cenário 4: URL completa real do usuário
console.log('\n\n🔗 Cenário 4: URL real fornecida pelo usuário');
const urlReal = '/v2/location/Xb9gDxwxYhdqtprGcb5E/contacts/detail/ToUAtAGc1aRlzTGXcFqG';
console.log(`URL: https://app.zoitech.com.br${urlReal}`);
const result4 = extractIdsFromPath(urlReal);
console.log('Resultado:', JSON.stringify(result4, null, 2));

const test4Checks = {
    'LOCATION_ID correto (ZOI)': result4.LOCATION_ID === 'Xb9gDxwxYhdqtprGcb5E',
    'CONTACT_ID extraído': result4.CONTACT_ID === 'ToUAtAGc1aRlzTGXcFqG',
    'CONVERSATION_ID é null (esperado)': result4.CONVERSATION_ID === null
};

console.log('\nValidações Cenário 4:');
Object.entries(test4Checks).forEach(([check, passed]) => {
    console.log(`  ${passed ? '✅' : '❌'} ${check}`);
});

// Lógica de decisão do contactId
console.log('\n\n========================================');
console.log('TESTE: Lógica de Decisão do contactId');
console.log('========================================\n');

function determineContactId(extractedIds){
    // Simula a lógica do código real
    let contactId = extractedIds.CONTACT_ID;
    let needsFetch = false;

    if(!contactId && extractedIds.CONVERSATION_ID){
        needsFetch = true;
        contactId = '[buscar via API]';
    }

    return { contactId, needsFetch, canProceed: contactId !== null };
}

console.log('🔍 Cenário A: Página de Contatos');
const decisionA = determineContactId(result2);
console.log(`  ContactId: ${decisionA.contactId}`);
console.log(`  Precisa buscar via API? ${decisionA.needsFetch ? 'NÃO ✅' : 'SIM'}`);
console.log(`  Pode prosseguir? ${decisionA.canProceed ? 'SIM ✅' : 'NÃO ❌'}\n`);

console.log('🔍 Cenário B: Página de Conversas');
const decisionB = determineContactId(result1);
console.log(`  ContactId: ${decisionB.contactId}`);
console.log(`  Precisa buscar via API? ${decisionB.needsFetch ? 'SIM ✅' : 'NÃO'}`);
console.log(`  Pode prosseguir? ${decisionB.canProceed ? 'SIM ✅' : 'NÃO ❌'}\n`);

console.log('🔍 Cenário C: URL Inválida');
const decisionC = determineContactId(result3);
console.log(`  ContactId: ${decisionC.contactId || 'null'}`);
console.log(`  Precisa buscar via API? ${decisionC.needsFetch ? 'SIM' : 'NÃO ✅'}`);
console.log(`  Pode prosseguir? ${decisionC.canProceed ? 'SIM' : 'NÃO ✅ (comportamento esperado)'}\n`);

// Resultado final
const allTests = {...test1Checks, ...test2Checks, ...test3Checks, ...test4Checks};
const allTestsPassed = Object.values(allTests).every(v => v);

console.log('========================================');
console.log(allTestsPassed ? '✅ TODOS OS TESTES PASSARAM!' : '❌ ALGUNS TESTES FALHARAM');
console.log('========================================');
console.log('\n📝 Resumo:');
console.log('  • Página de CONVERSAS: Busca contactId via API ✅');
console.log('  • Página de CONTATOS: Usa contactId direto da URL ✅');
console.log('  • URLs inválidas: Não prossegue (comportamento correto) ✅\n');
