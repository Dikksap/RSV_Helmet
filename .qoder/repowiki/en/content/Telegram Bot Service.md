# Telegram Bot Service

<cite>
**Referenced Files in This Document**
- [bot.ts](file://telegram_bot/src/bot.ts)
- [chat.handler.ts](file://telegram_bot/src/handlers/chat.handler.ts)
- [barang.handler.ts](file://telegram_bot/src/handlers/barang.handler.ts)
- [model.handler.ts](file://telegram_bot/src/handlers/model.handler.ts)
- [api.service.ts](file://telegram_bot/src/services/api.service.ts)
- [openrouter.service.ts](file://telegram_bot/src/services/openrouter.service.ts)
- [package.json](file://telegram_bot/package.json)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Deployment and Configuration](#deployment-and-configuration)
10. [Extending the Bot](#extending-the-bot)
11. [Conclusion](#conclusion)

## Introduction
This document describes the Telegram bot service that provides chat-driven queries and operational commands for production data, inventory status, and operational metrics. The bot is implemented in Node.js using Telegraf and integrates with:
- A main backend API for retrieving production and inventory data.
- OpenRouter for AI-powered conversational responses, including tool-based data retrieval.

The bot supports commands such as `/start`, `/help`, `/barang`, `/model`, and `/clear`, and allows users to ask natural-language questions about today’s FINISHGOOD production, item counts, and other operational topics. It also formats large tabular results as downloadable CSV files when appropriate.

## Project Structure
The Telegram bot lives under `telegram_bot/`. Its runtime entry point initializes the Telegraf bot, registers command handlers, and starts listening for messages. Handlers are split by feature:
- Chat conversation handling and AI integration.
- Production data query handler.
- Model selection handler for OpenRouter models.
- Backend API client.
- OpenRouter client with tool execution.

```mermaid
graph TB
subgraph "Telegram Bot"
BOT["bot.ts"]
CHAT["handlers/chat.handler.ts"]
BARANG["handlers/barang.handler.ts"]
MODEL["handlers/model.handler.ts"]
end
subgraph "Services"
API["services/api.service.ts"]
OR["services/openrouter.service.ts"]
end
subgraph "External Systems"
TG["Telegram Bot API"]
BACKEND["Main Backend API"]
OPENROUTER["OpenRouter API"]
end
BOT --> CHAT
BOT --> BARANG
BOT --> MODEL
CHAT --> OR
BARANG --> API
OR --> API
OR --> OPENROUTER
BOT --> TG
API --> BACKEND
```

**Diagram sources**
- [bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)
- [chat.handler.ts:1-198](file://telegram_bot/src/handlers/chat.handler.ts#L1-L198)
- [barang.handler.ts:1-38](file://telegram_bot/src/handlers/barang.handler.ts#L1-L38)
- [model.handler.ts:1-52](file://telegram_bot/src/handlers/model.handler.ts#L1-L52)
- [api.service.ts:1-66](file://telegram_bot/src/services/api.service.ts#L1-L66)
- [openrouter.service.ts:1-219](file://telegram_bot/src/services/openrouter.service.ts#L1-L219)

**Section sources**
- [bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)
- [package.json:1-24](file://telegram_bot/package.json#L1-L24)

## Core Components
- Bot entrypoint: Initializes Telegraf, validates configuration, registers commands, and handles errors.
- Chat handler: Manages conversation history, model selection per chat, formatting, and fallbacks for rate limits or credits issues.
- Barang handler: Provides a quick summary of today’s FINISHGOOD production via the backend API.
- Model handler: Lists available free models from OpenRouter and lets users switch models interactively.
- API service: Calls the main backend API endpoints for barang data and today’s FINISHGOOD items.
- OpenRouter service: Handles AI chat completions, tool calls (function calling), retries, and returns optional Excel-ready data.

**Section sources**
- [bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)
- [chat.handler.ts:1-198](file://telegram_bot/src/handlers/chat.handler.ts#L1-L198)
- [barang.handler.ts:1-38](file://telegram_bot/src/handlers/barang.handler.ts#L1-L38)
- [model.handler.ts:1-52](file://telegram_bot/src/handlers/model.handler.ts#L1-L52)
- [api.service.ts:1-66](file://telegram_bot/src/services/api.service.ts#L1-L66)
- [openrouter.service.ts:1-219](file://telegram_bot/src/services/openrouter.service.ts#L1-L219)

## Architecture Overview
The bot uses a layered architecture:
- Presentation layer: Telegraf bot and message handlers.
- Business logic layer: Command handlers and conversation state management.
- Integration layer: Backend API client and OpenRouter client.
- External systems: Telegram Bot API, main backend API, and OpenRouter API.

```mermaid
sequenceDiagram
participant User as "User"
participant TG as "Telegram Bot API"
participant Bot as "bot.ts"
participant Handler as "chat.handler.ts"
participant OR as "openrouter.service.ts"
participant API as "api.service.ts"
participant BE as "Backend API"
User->>TG : Send message
TG->>Bot : Update text
Bot->>Handler : chatHandler(ctx)
Handler->>OR : chatWithOpenRouter(messages, model)
OR->>API : getFinishgoodHariIni() or getBarang()
API->>BE : HTTP request
BE-->>API : JSON response
API-->>OR : Data
OR-->>Handler : { content, reasoning_details, excelData }
Handler->>TG : Reply formatted text
Handler->>TG : Optional CSV file if table detected
```

**Diagram sources**
- [bot.ts:16-47](file://telegram_bot/src/bot.ts#L16-L47)
- [chat.handler.ts:114-197](file://telegram_bot/src/handlers/chat.handler.ts#L114-L197)
- [openrouter.service.ts:126-218](file://telegram_bot/src/services/openrouter.service.ts#L126-L218)
- [api.service.ts:21-65](file://telegram_bot/src/services/api.service.ts#L21-L65)

## Detailed Component Analysis

### Bot Entry Point
Responsibilities:
- Load environment variables and validate required tokens.
- Create Telegraf instance and register commands: `/start`, `/help`, `/barang`, `/model`, `/clear`.
- Register inline callback for model selection.
- Listen for general text messages and route them to the chat handler.
- Global error catching and startup logging.

Key behaviors:
- If `TELEGRAM_BOT_TOKEN` is missing, the process throws an error at startup.
- `/clear` clears in-memory chat history for a chat.
- Inline keyboard callbacks update the selected model per chat.

**Section sources**
- [bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)

### Chat Handler
Responsibilities:
- Maintain per-chat conversation history and selected model.
- Format responses for Telegram HTML mode and strip unsupported table markdown.
- Detect large tabular outputs and send CSV attachments.
- Handle OpenRouter errors: insufficient credits (402), rate limiting (429), and generic failures.
- Auto-fallback to alternative free models on 429.

Important details:
- System prompt instructs the AI to use tools for stock/production queries and avoid generating tables.
- History is limited to a maximum number of messages; older turns are trimmed.
- CSV export writes a temporary file and sends it via Telegraf’s document API.
- Fallback model selection avoids Google models when possible during 429 recovery.

```mermaid
flowchart TD
Start(["Receive user text"]) --> Validate["Validate chatId and text"]
Validate --> BuildMessages["Build system + history + user message"]
BuildMessages --> CallAI["Call OpenRouter chatWithOpenRouter"]
CallAI --> Success{"Response OK?"}
Success --> |Yes| UpdateHistory["Append user/assistant messages<br/>Trim history"]
UpdateHistory --> SendText["Send formatted HTML reply"]
SendText --> CheckExcel{"Has excelData?"}
CheckExcel --> |Yes| SendCSV["Write CSV and send attachment"]
CheckExcel --> |No| End(["Done"])
Success --> |No| HandleError{"Status code"}
HandleError --> |402| CreditsMsg["Reply credits unavailable message"]
HandleError --> |429| FallbackModel["Try alternate free model<br/>Retry once"]
HandleError --> |Other| GenericError["Reply generic error"]
CreditsMsg --> End
FallbackModel --> Retry["Retry with new model"]
Retry --> SendText
GenericError --> End
```

**Diagram sources**
- [chat.handler.ts:114-197](file://telegram_bot/src/handlers/chat.handler.ts#L114-L197)

**Section sources**
- [chat.handler.ts:1-198](file://telegram_bot/src/handlers/chat.handler.ts#L1-L198)

### Barang Handler
Responsibilities:
- Provide a concise summary of today’s FINISHGOOD production.
- Format date/time in local timezone and display total count.
- Handle API errors gracefully with a user-friendly message.

Behavior:
- Calls the backend API endpoint for today’s FINISHGOOD items.
- Returns a human-readable summary including date, time, and total quantity.

**Section sources**
- [barang.handler.ts:1-38](file://telegram_bot/src/handlers/barang.handler.ts#L1-L38)
- [api.service.ts:21-65](file://telegram_bot/src/services/api.service.ts#L21-L65)

### Model Handler
Responsibilities:
- List available free models from OpenRouter.
- Allow direct model switching via `/model <name>`.
- Provide an inline keyboard to select a model interactively.
- Persist selected model per chat session.

Behavior:
- Fetches free models with caching.
- Validates requested model names against the list.
- Updates inline keyboard after successful change.

**Section sources**
- [model.handler.ts:1-52](file://telegram_bot/src/handlers/model.handler.ts#L1-L52)
- [openrouter.service.ts:38-54](file://telegram_bot/src/services/openrouter.service.ts#L38-L54)

### API Service
Responsibilities:
- Construct base URL and call backend endpoints.
- Retrieve general barang data and today’s FINISHGOOD production.
- Implement fallback logic for date-based queries when the “hari-ini” endpoint fails.

Key points:
- Normalizes base URL to ensure consistent `/api` routing.
- For today’s FINISHGOOD, falls back to a date-filtered query if needed.
- Throws descriptive errors for non-OK responses.

**Section sources**
- [api.service.ts:1-66](file://telegram_bot/src/services/api.service.ts#L1-L66)

### OpenRouter Service
Responsibilities:
- Manage OpenRouter API key and endpoints.
- Cache free models and provide fallback list.
- Implement function-calling tools for backend data retrieval.
- Handle retries, rate-limiting, and tool loop termination.
- Return structured responses including optional Excel-ready data.

Tool definitions:
- `get_barang_hari_ini`: Retrieves today’s FINISHGOOD production.
- `get_barang`: Retrieves general barang data with optional filters.

Flow highlights:
- Tool calls are executed and appended as tool messages until the model returns final content.
- On 429, the service retries with exponential-like delays based on headers.
- If tool loop exhausts without final content, it returns a fallback summary and last tool data.

```mermaid
sequenceDiagram
participant Handler as "chat.handler.ts"
participant OR as "openrouter.service.ts"
participant API as "api.service.ts"
participant BE as "Backend API"
Handler->>OR : chatWithOpenRouter(messages, model)
OR->>OR : Prepare request with tools
OR->>OR : Retry loop for 429
OR->>API : executeTool("get_barang_hari_ini" or "get_barang")
API->>BE : HTTP request
BE-->>API : JSON response
API-->>OR : Data
OR->>OR : Append tool result
OR-->>Handler : Final content + excelData
```

**Diagram sources**
- [openrouter.service.ts:99-218](file://telegram_bot/src/services/openrouter.service.ts#L99-L218)
- [api.service.ts:11-65](file://telegram_bot/src/services/api.service.ts#L11-L65)

**Section sources**
- [openrouter.service.ts:1-219](file://telegram_bot/src/services/openrouter.service.ts#L1-L219)

## Dependency Analysis
Internal dependencies:
- `bot.ts` depends on all handlers.
- `chat.handler.ts` depends on `openrouter.service.ts`.
- `model.handler.ts` depends on `chat.handler.ts` and `openrouter.service.ts`.
- `barang.handler.ts` depends on `api.service.ts`.
- `openrouter.service.ts` depends on `api.service.ts`.

External dependencies:
- Telegraf for Telegram Bot API interactions.
- OpenRouter API for AI completions and model listing.
- Main backend API for production/inventory data.

```mermaid
graph LR
BOT["bot.ts"] --> CHAT["chat.handler.ts"]
BOT --> BARANG["barang.handler.ts"]
BOT --> MODEL["model.handler.ts"]
CHAT --> OR["openrouter.service.ts"]
MODEL --> OR
BARANG --> API["api.service.ts"]
OR --> API
```

**Diagram sources**
- [bot.ts:4-6](file://telegram_bot/src/bot.ts#L4-L6)
- [chat.handler.ts:4-4](file://telegram_bot/src/handlers/chat.handler.ts#L4-L4)
- [model.handler.ts:1-2](file://telegram_bot/src/handlers/model.handler.ts#L1-L2)
- [barang.handler.ts:1-1](file://telegram_bot/src/handlers/barang.handler.ts#L1-L1)
- [openrouter.service.ts:1-1](file://telegram_bot/src/services/openrouter.service.ts#L1-L1)

**Section sources**
- [bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)
- [chat.handler.ts:1-198](file://telegram_bot/src/handlers/chat.handler.ts#L1-L198)
- [model.handler.ts:1-52](file://telegram_bot/src/handlers/model.handler.ts#L1-L52)
- [barang.handler.ts:1-38](file://telegram_bot/src/handlers/barang.handler.ts#L1-L38)
- [api.service.ts:1-66](file://telegram_bot/src/services/api.service.ts#L1-L66)
- [openrouter.service.ts:1-219](file://telegram_bot/src/services/openrouter.service.ts#L1-L219)

## Performance Considerations
- Conversation history is kept in memory per chat and trimmed to a fixed size to prevent unbounded growth.
- Free model list is cached for one hour to reduce external API calls.
- OpenRouter requests include retry logic for 429 responses with backoff.
- Large tabular outputs are sent as CSV attachments instead of inline tables to improve Telegram rendering performance.
- Tool previews limit array sizes to keep payloads within reasonable bounds.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing bot token: Ensure `TELEGRAM_BOT_TOKEN` is set; otherwise, the bot throws an error at startup.
- Missing backend API URL: Ensure `API_URL` is set; otherwise, the API service throws an error.
- Missing OpenRouter key: Ensure `OPENROUTER_API_KEY` is set; otherwise, the OpenRouter service throws an error.
- Insufficient credits (402): The bot replies with instructions to top up credits on OpenRouter.
- Rate-limited (429): The bot attempts automatic fallback to another free model and retries once; if unsuccessful, it guides the user to try again later or switch models.
- Backend API errors: Non-OK responses throw descriptive errors; the chat handler surfaces a generic error message to the user.

Operational tips:
- Use `/clear` to reset conversation history if the AI becomes confused.
- Use `/model` to switch to a different free model if the current one is unstable.
- Monitor logs for OpenRouter 429 warnings and adjust model choices accordingly.

**Section sources**
- [bot.ts:8-12](file://telegram_bot/src/bot.ts#L8-L12)
- [api.service.ts:1-5](file://telegram_bot/src/services/api.service.ts#L1-L5)
- [openrouter.service.ts:3-7](file://telegram_bot/src/services/openrouter.service.ts#L3-L7)
- [chat.handler.ts:147-196](file://telegram_bot/src/handlers/chat.handler.ts#L147-L196)

## Deployment and Configuration
Environment variables:
- `TELEGRAM_BOT_TOKEN`: Required for Telegram Bot API access.
- `API_URL`: Base URL for the main backend API; the service normalizes it to include `/api`.
- `OPENROUTER_API_KEY`: Required for OpenRouter AI services.

Startup and scripts:
- Development script runs the TypeScript entrypoint with hot reload.
- The bot launches Telegraf and prints a startup log.

Runtime behavior:
- On startup, the bot validates required environment variables and throws if missing.
- Commands are registered immediately upon initialization.
- Errors are caught globally to prevent crashes and logged for debugging.

**Section sources**
- [package.json:5-8](file://telegram_bot/package.json#L5-L8)
- [bot.ts:8-12](file://telegram_bot/src/bot.ts#L8-L12)
- [bot.ts:49-52](file://telegram_bot/src/bot.ts#L49-L52)

## Extending the Bot
Adding new commands:
- Create a new handler file under `src/handlers/`.
- Export an async function that accepts a Telegraf context.
- Register the command in `bot.ts` using `bot.command(...)`.
- If the command requires interactive buttons, add an inline callback pattern similar to model selection.

Integrating additional services:
- Add a new service module under `src/services/` encapsulating external API calls.
- Expose typed functions for callers to use.
- Handle errors consistently and return structured responses.

Enhancing AI capabilities:
- Extend tool definitions in `openrouter.service.ts` to expose new backend endpoints.
- Update the system prompt in `chat.handler.ts` to guide the AI on when to use new tools.
- Ensure tool results are safely serialized and previewed to avoid oversized payloads.

Best practices:
- Keep handlers focused on presentation and orchestration.
- Keep service modules focused on integration and data transformation.
- Use environment variables for secrets and configuration.
- Log actionable errors and provide user-friendly messages.

**Section sources**
- [bot.ts:36-43](file://telegram_bot/src/bot.ts#L36-L43)
- [openrouter.service.ts:69-94](file://telegram_bot/src/services/openrouter.service.ts#L69-L94)
- [chat.handler.ts:6-8](file://telegram_bot/src/handlers/chat.handler.ts#L6-L8)

## Conclusion
The Telegram bot service provides a robust, chat-driven interface for querying production and inventory data, powered by a Node.js backend API and OpenRouter AI. It supports interactive model selection, resilient error handling, and intelligent formatting of large datasets. With clear extension points for new commands and integrations, the bot can evolve alongside business needs while maintaining reliability and usability.