# Setup & Deployment Instructions

This guide provides step-by-step instructions to run the AI-Powered Payment Tracker locally for development, run unit tests, and deploy to a production-ready Kubernetes cluster.

---

## 💻 1. Local Development (Direct Host)

### Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Copy the environment template and configure:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set your `ANTHROPIC_API_KEY`.
5. Run the server:
   ```bash
   uvicorn main:app --reload
   ```
   The API Swagger docs will be active at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```
4. Start the next development server:
   ```bash
   npm run dev
   ```
   Access the dashboard at [http://localhost:3000](http://localhost:3000).

---

## 🐳 2. Local Development (Docker Compose)

The easiest way to run the entire stack (PostgreSQL database, FastAPI API, and Next.js frontend) is using Docker Compose.

1. Ensure Docker Desktop is running.
2. In the project root directory, copy the environment file:
   ```bash
   cp backend/.env.example backend/.env
   ```
   Edit `backend/.env` and input your `ANTHROPIC_API_KEY`.
3. Launch the environment:
   ```bash
   docker-compose up --build
   ```
4. Access:
   - Next.js UI: [http://localhost:3000](http://localhost:3000)
   - FastAPI REST API: [http://localhost:8000/docs](http://localhost:8000/docs)
   - Postgres Database: Port `5432` (User: `postgres`, Password: `postgrespassword`)

---

## 🧪 3. Running Unit Tests

Backend tests are implemented with `pytest` and run inside an isolated, transient SQLite database context.

1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Make sure virtual environment is active and dependencies are installed.
3. Run the testing suite:
   ```bash
   pytest -v
   ```

---

## ☸️ 4. Deploying to Kubernetes

To deploy the tracker stack into your Kubernetes cluster:

1. Base64 encode your secrets.
   - For `POSTGRES_PASSWORD` (e.g. `postgrespassword`):
     ```bash
     echo -n "postgrespassword" | base64
     # Output: cG9zdGdyZXNwYXNzd29yZA==
     ```
   - For `ANTHROPIC_API_KEY`:
     ```bash
     echo -n "sk-ant-..." | base64
     ```
2. Edit `k8s/secret.yaml` and paste the base64 output values under `data.POSTGRES_PASSWORD` and `data.ANTHROPIC_API_KEY`.
3. Deploy configurations, secrets, and services:
   ```bash
   kubectl apply -f k8s/configmap.yaml
   kubectl apply -f k8s/secret.yaml
   kubectl apply -f k8s/deployment.yaml
   kubectl apply -f k8s/service.yaml
   ```
4. Apply the ingress route:
   ```bash
   kubectl apply -f k8s/ingress.yaml
   ```
5. Map host ingress domain:
   Add the following line to your local hosts file (`/etc/hosts` on Linux/macOS, `C:\Windows\System32\drivers\etc\hosts` on Windows):
   ```
   127.0.0.1  payment-tracker.local
   ```
   Now, access `http://payment-tracker.local` in your browser.
