# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

This is a browser-injected audio recording widget for a CRM messaging interface. The script runs as an IIFE (Immediately Invoked Function Expression) that injects a microphone button into the composer textarea of a web-based conversation interface.

## Architecture

### Core Flow
1. **Button Injection**: Uses XPath selector to find the composer container and injects a circular microphone button
2. **Multi-Account Support**: Location-based configuration (LOCATION_CONFIG) determines which API token to use based on the URL path
3. **Recording Flow**: Click to start recording → WebM capture → MP3 conversion → API upload → send message
4. **DOM Observation**: MutationObserver continuously monitors for DOM changes to re-inject button when needed

### Supported Pages

The widget works on two types of pages:

**1. Conversations Page** (URL: `/location/{locationId}/conversations/{conversationId}`)
- Extracts `conversationId` from URL
- Fetches `contactId` via API call to `/conversations/{conversationId}/messages`
- Sends audio message to the contact in that conversation

**2. Contacts Detail Page** (URL: `/location/{locationId}/contacts/detail/{contactId}`)
- Extracts `contactId` directly from URL
- No need to fetch contactId via API
- Sends audio message directly to the contact

### Key Components

**State Management** (lines 22-26): Global variables track MediaRecorder, audio chunks, recording state, and timer.

**ID Extraction** (line 101): `extractIdsFromPath()` parses the URL to extract:
- `LOCATION_ID`: From `/location/{id}` segment
- `CONVERSATION_ID`: From `/conversations/{id}` segment (conversations page)
- `CONTACT_ID`: From `/contacts/detail/{id}` segment (contacts page)

The recording flow uses contactId from URL when available (contacts page), or fetches it via API using conversationId (conversations page).

**Audio Pipeline**:
- `startRecordingFlow()` (line 199): Initiates MediaRecorder with getUserMedia
- `convertWebMtoMP3()` (line 128): Uses lamejs library to convert WebM to MP3 format (decodes audio, converts to mono Int16Array, encodes to MP3)
- `uploadMp3AndGetUrl()` (line 161): Uploads to GHL API endpoint `/conversations/messages/upload`
- `sendMessageWithAttachment()` (line 182): Sends message via `/conversations/messages` with uploaded file URL

**API Integration**:
- Extracts `locationId` and `conversationId` from URL path (line 101)
- Fetches `contactId` from conversation messages endpoint (line 111)
- Uses location-specific bearer tokens from LOCATION_CONFIG

### Dependencies

- **lamejs**: MP3 encoding library (referenced at line 140 but loaded externally)
- **MediaRecorder API**: Native browser API for audio capture
- **AudioContext**: Web Audio API for decoding and processing audio data

## Multi-Account Configuration

The LOCATION_CONFIG object (lines 9-14) maps location IDs to:
- `name`: Organization identifier (ZOI, TOPCAR, MUGCAR, PIT)
- `pitToken`: Bearer token for GHL API authentication

When adding new locations, add entries to LOCATION_CONFIG with the location ID and corresponding PIT token.

## API Endpoints

All endpoints use base URL `https://services.leadconnectorhq.com`:
- GET `/conversations/{conversationId}/messages` - Fetch conversation messages to extract contactId
- POST `/conversations/messages/upload` - Upload audio file (returns file URL)
- POST `/conversations/messages` - Send message with attachment

All requests require:
- Header: `Authorization: Bearer {PIT_TOKEN}`
- Header: `Version: 2021-07-28`

### Send Message Payload Structure

The POST `/conversations/messages` endpoint expects the following body structure (as per GHL API documentation):

```json
{
  "type": "SMS",
  "contactId": "string (required)",
  "message": "string (required)",
  "attachments": ["array of URLs"],
  "locationId": "string (optional)"
}
```

**Important:** The field is `message`, not `body`. This aligns with the official GoHighLevel API specification.

## Deployment

This script is intended to be injected via browser extension or similar mechanism. It includes a guard against multiple injection (line 5-6) using `window.__mugcarAudioRecorderInstalled`.

## UI Behavior & States

### Button States

The button uses a state machine with visual feedback:

1. **IDLE** (Blue - #155EEF): Ready to record
   - Shows microphone icon
   - Hover effect with scale and shadow
   - ARIA label: "Gravar áudio"

2. **RECORDING** (Red - #DC2626): Currently recording
   - Pulsing animation (1.5s loop)
   - Timer displays elapsed time (mm:ss format after 60s)
   - ARIA label: "Parar gravação e enviar"
   - Automatically stops at 5 minutes with warning toast

3. **PROCESSING** (Yellow - #F59E0B): Converting/uploading/sending
   - Rotating spinner animation
   - Button disabled (cursor: wait)
   - ARIA label: "Processando áudio..."

4. **SUCCESS** (Green - #10B981): Message sent successfully
   - Checkmark icon with scale-in animation
   - Toast notification: "Áudio enviado com sucesso!"
   - Returns to IDLE after 2 seconds

5. **ERROR** (Red - #DC2626): Failed operation
   - Shake animation
   - Specific error toast message
   - Returns to IDLE after 3 seconds

### Toast Notification System

Modern notification system with:
- 4 types: success, error, warning, info
- Auto-dismissal (3-5 seconds depending on type)
- Slide-in/out animations (cubic-bezier easing)
- Screen reader support (aria-live)
- Color-coded with icons and left border accent
- Stackable (multiple toasts can appear)

### Recording Limits

- Maximum recording time: 5 minutes (300 seconds)
- Warning toast displayed when limit reached
- Automatic stop when limit exceeded
- Prevents oversized audio files

### Error Handling

All errors display user-friendly toast messages:
- Microphone permission denied
- No microphone found
- Upload failure
- Message send failure
- Audio processing errors
- Contact ID resolution errors

### Accessibility Features

- Dynamic ARIA labels for all button states
- Screen reader announcements for toasts
- Semantic HTML with proper roles
- Keyboard accessible
- Button disabled state during processing
- High contrast colors for visibility
