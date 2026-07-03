# AI-Powered Payment Tracker 💳🤖

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110.0-009688.svg?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-14.0.0-black.svg?style=flat&logo=next.js&logoColor=white)](https://nextjs.org)
[![Docker](https://img.shields.io/badge/Docker-enabled-blue.svg?style=flat&logo=docker&logoColor=white)](https://www.docker.com)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-supported-blue.svg?style=flat&logo=kubernetes&logoColor=white)](https://kubernetes.io)

A production-ready, beautiful, and intelligent full-stack payment tracker application. Add, manage, and analyze your financial transactions using a modern dashboard. Utilize natural language queries powered by **Anthropic Claude API** with custom MCP (Model Context Protocol) styled tool calling to fetch total expenses, analyze top spending categories, and generate financial reports dynamically.

---

## 📸 Screenshots Placeholder

*(Dashboard coming soon - beautiful dark mode dashboard with Recharts visualizations, interactive transactions table, and real-time AI assistant panel).*

---

## ✨ Features

- 💸 **Payment Management**: Add, edit, list, and delete transactions with fields for category, amount, currency, date, and description.
- 💬 **AI Copilot**: Ask natural language questions like *"What was our total AWS spend last month?"* or *"Summarize the top expense categories this quarter"*.
- 🔧 **MCP-style Tool Calling**: Claude determines which FastAPI endpoints to call (e.g. `get_total_expenses`, `get_top_categories`), executes them, and synthesizes the final response.
- 📊 **Visual Analytics**: Interactive Recharts dashboards showing spending trends, area charts, and breakdown by categories.
- 📄 **Reports & Alerts**: Export data instantly to PDF or CSV and trigger alerts for budgeting.
- 🐳 **Dockerized**: Entire stack runs with a single command via Docker Compose.
- ☸️ **Kubernetes Ready**: Manifests for production deployments (Deployment, Service, Ingress, ConfigMaps, Secrets).

---

## 🏗️ Architecture Overview

The system consists of three main services:
1. **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS + Recharts.
2. **Backend**: FastAPI (Python 3.11) + SQLAlchemy ORM + Pydantic.
3. **Database**: PostgreSQL for persistent data.

For AI analysis, the backend leverages the Anthropic Claude API to match text inputs to specific database query functions via tool definition schema.

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- [Docker](https://www.docker.com/products/docker-desktop/) and Docker Compose installed.
- Anthropic API Key (from [Anthropic Console](https://console.anthropic.com/)).

### Running with Docker Compose
1. Clone the repository and navigate to the directory:
   ```bash
   git clone <your-repo-url>
   cd ai-payment-tracker
   ```
2. Copy the example environment files and configure them:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   Edit `backend/.env` and supply your `ANTHROPIC_API_KEY`.

3. Start the application:
   ```bash
   docker-compose up --build
   ```
4. Access the apps:
   - **Frontend Dashboard**: [http://localhost:3000](http://localhost:3000)
   - **FastAPI Backend (Swagger API Docs)**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

## ☸️ Kubernetes Deployment

Deploy to your Kubernetes cluster:

1. Create a secrets template from `k8s/secret.yaml` and set your base64-encoded `ANTHROPIC_API_KEY`.
2. Apply the manifests:
   ```bash
   kubectl apply -f k8s/configmap.yaml
   kubectl apply -f k8s/secret.yaml
   kubectl apply -f k8s/deployment.yaml
   kubectl apply -f k8s/service.yaml
   kubectl apply -f k8s/ingress.yaml
   ```

---

## 📂 Project Structure

For full setup guidelines, see [SETUP.md](docs/SETUP.md). For detailed design systems and database diagrams, see [ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
