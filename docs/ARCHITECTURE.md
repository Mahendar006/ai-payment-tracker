# System Architecture Diagram & Technical Design

This document details the software architecture, database relations, and AI tool-calling sequence diagrams for the **AI-Powered Payment Tracker** application.

---

## 🏗️ Structural Overview

The application utilizes a standard three-tier service layout:

```mermaid
graph TD
    User([User Browser]) -->|HTTP / JS| Frontend[Next.js Frontend - Port 3000]
    Frontend -->|REST APIs| Backend[FastAPI Backend - Port 8000]
    Backend -->|SQLAlchemy ORM| Postgres[(PostgreSQL DB - Port 5432)]
    Backend -->|HTTPS JSON| Claude[Anthropic Claude API]
    
    subgraph Local Dev / K8s Pods
        Frontend
        Backend
        Postgres
    end
```

- **Frontend (Next.js 14)**: Handles rendering of components (Recharts dashboards, transaction grids, and the AI panel).
- **Backend (FastAPI)**: Coordinates endpoints, hosts database sessions, and manages API handshakes with Anthropic's server.
- **Database (PostgreSQL)**: Serves as the primary source of truth, persisting financial transactions and category definitions.

---

## 💾 Database Schema

The database model is kept simple and optimized for financial tracking:

```mermaid
erDiagram
    CATEGORIES {
        int id PK
        string name UK
        string description
    }
    TRANSACTIONS {
        int id PK
        int category_id FK
        float amount
        string currency
        date date
        string description
        string status
    }
    CATEGORIES ||--o{ TRANSACTIONS : "contains"
```

---

## 🤖 AI Tool-Calling Sequence Diagram

When a user asks a question, the backend coordinates a multi-step sequence to get live data before generating the text answer.

```mermaid
sequenceDiagram
    autonumber
    actor User as User Browser
    participant API as FastAPI Backend
    participant Claude as Claude 3.5 Sonnet
    participant DB as Postgres DB

    User->>API: POST /api/ai/query { "query": "total AWS spend?" }
    API->>Claude: Sends query + JSON Schemas for 5 tools
    Note over Claude: Decides "get_total_expenses(category='AWS')" is required
    Claude-->>API: Returns Tool Call JSON (get_total_expenses)
    
    API->>DB: Executes local SQL: sum(amount) where category like '%AWS%'
    DB-->>API: Returns: $1,221.60 USD
    
    API->>Claude: Feeds back Tool Result (tool_use_id + data)
    Note over Claude: Integrates DB fact into conversational context
    Claude-->>API: Returns final text: "Your total AWS spend is $1,221.60 USD..."
    
    API-->>User: Sends final text + tool call names list
```
